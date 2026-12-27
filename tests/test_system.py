import csv
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient
from openpyxl import Workbook

from app import app
from engine import Library
from ingest import build, chunks, public_rows
from model import Provider
from retrieval import Ranker


class System(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / 'test.db'
        env = patch.dict(os.environ, {'ENERGY_DB': str(self.path), 'ENERGY_BASE_URL': '',
                                      'ENERGY_API_KEY': '', 'ENERGY_CHAT_MODEL': '',
                                      'ENERGY_EMBED_MODEL': ''})
        env.start()
        self.addCleanup(env.stop)
        self.kb = Library(self.path)

    def test_integrity(self):
        rows = list(public_rows())
        self.assertEqual(len(set(r[0] for r in rows)), 40)
        self.assertEqual(len(set(r[5].split('#')[0] for r in rows)), 8)
        for row in rows:
            self.assertRegex(row[5], r'^https://www\.aemo\.com\.au/.+\.pdf#page=[34]$')
            self.assertIn(row[1], row[6])

    def test_parse(self):
        for q in ('2026年第三季度电价', '2026 Q3 电价', 'Q3 2026 electricity price'):
            self.assertIn('63 澳元/MWh', self.kb.ask(q)['answer'])

    def test_deltas(self):
        r = self.kb.ask('2026Q2批发电价同比')
        self.assertIn('-66 澳元/MWh', r['answer'])
        self.assertEqual([s['period'] for s in r['sources']], ['2025Q2', '2026Q2'])
        self.assertIn('-2.07', self.kb.ask('2026Q1 气价环比')['answer'])

    def test_range(self):
        r = self.kb.ask('2025Q4至2026Q3排放强度')
        self.assertEqual(len(r['sources']), 4)

    def test_caveat(self):
        r = self.kb.ask('2026Q3可再生能源同比')
        self.assertIn('口径', r['warnings'][0])
        self.assertNotIn('变动', r['answer'])

    def test_follow_up(self):
        r = self.kb.ask('那上季度呢？', '2026Q1 批发电价')
        self.assertEqual(r['sources'][0]['id'], '2025Q4-power')

    def test_abstention(self):
        for q in ('2030Q1电价', '2026Q4天然气价格', '2026Q3电池寿命',
                  '中国电价', '最新股价', '明天电价预测', '2026年全年均价', '2026Q5电价',
                  '2025Q1和2028Q1气价对比', '2024Q4电池储能'):
            with self.subTest(q=q):
                self.assertEqual(self.kb.ask(q)['sources'], [])

    def test_chunk_overlap(self):
        parts = list(chunks('abcde'*300, 80, 10))
        self.assertTrue(all(len(x) <= 80 for x in parts))
        self.assertTrue(all(a[-10:] == b[:10] for a,b in zip(parts,parts[1:])))

    def test_csv_and_privacy(self):
        path = self.path.with_suffix('.csv')
        with path.open('w', encoding='utf-8-sig', newline='') as f:
            writer = csv.writer(f)
            writer.writerow(['标题', '正文', '原始链接'])
            for _ in range(2):
                writer.writerow(['储能试验', '这是内部测试的电池放电记录。'*55, 'javascript:void(0)'])
            writer.writerow(['空白', '  ', ''])
            writer.writerow(['Grid', 'Electricity transmission interconnector study', 'https://example.org'])
        counts = build(self.path, path)
        self.assertEqual([counts[k] for k in ['articles','duplicate','invalid']], [2,1,1])
        lib = Library(self.path)
        lib.provider.chat = lib.provider.embed = 'mock'
        with patch.object(Provider, 'post', side_effect=AssertionError('private data sent')):
            sources = lib.ask('电池放电', scope='news')['sources']
            self.assertEqual(len(sources), 1)
            self.assertEqual(sources[0]['url'], '')
            self.assertEqual(lib.ask('transmission', scope='news')['sources'][0]['title'], 'Grid')
            self.assertFalse(lib.ask('天气预报', scope='news')['sources'])

    def test_xlsx_rollback(self):
        path = self.path.with_suffix('.xlsx')
        book = Workbook()
        book.active.append(['title','content','url'])
        book.active.append(['太阳能','示例电站正在对分布式光伏发电设备进行年度检修。',''])
        book.save(path)
        self.assertEqual(build(self.path, path)['articles'],1)
        book.active.delete_rows(1,2)
        book.save(path)
        with self.assertRaises(ValueError):
            build(self.path, path)
        self.assertEqual(Library(self.path).info()['news'],1)

    def test_hybrid(self):
        ranker = Ranker([{'title':'A','text':'storage'},{'title':'B','text':'gas'}])
        def encode(batch):
            return [[1.,0.] if x == 'A storage' else [0.,1.] for x in batch]
        self.assertEqual(ranker.rank('methane', {0,1}, encode)[0][0], 1)

    def test_embedding_order(self):
        payload = {'data':[{'index':1,'embedding':[0,2]}, {'index':0,'embedding':[3,0]}]}
        with patch.object(Provider,'post',return_value=payload):
            self.assertEqual(self.kb.provider.encode(['a','b']), [[1,0],[0,1]])

    def test_model_contract(self):
        self.kb.provider.chat = 'stub'
        for ref, fact, mode in [(1,'电价为 63 澳元/MWh','generated'),
                                (9,'错误引用','extractive'),(1,'电价为 999 澳元','extractive')]:
            text = json.dumps([dict(ref=ref, claim=fact)])
            with patch.object(Provider,'post',return_value={'choices':[{'message':{'content':text}}]}):
                r = self.kb.ask('2026Q3电价')
                self.assertEqual(r['mode'],mode)
                self.assertNotIn('999', r['answer'])

    def test_service_failure(self):
        self.kb.provider.chat = self.kb.provider.embed = 'stub'
        with patch.object(Provider,'post',side_effect=httpx.ReadTimeout('offline')):
            r = self.kb.ask('2025Q4电价')
            self.assertEqual(r['mode'],'extractive')
            self.assertEqual(len(r['warnings']),2)

    def test_api(self):
        with TestClient(app) as c:
            self.assertEqual(c.get('/').status_code,200)
            self.assertEqual(c.get('/api/info').json()['public'],40)
            for q in [{'question':' '}, {'question':'a'*401}, {'question':'q','top_k':10},
                      {'question':'q','scope':'other'}, {'question':'q','url':'bad'}]:
                self.assertEqual(c.post('/api/ask',json=q).status_code,422)
            response = c.post('/api/ask',json={'question':'2026Q3 排放强度'})
            self.assertEqual(response.json()['sources'][0]['value'],.57)

    def test_news_loopback_only(self):
        with patch.dict(os.environ, ENERGY_LOCAL_NEWS_MODEL='1', ENERGY_CHAT_MODEL='model'):
            for base in ('https://example.org/v1', 'https://127.0.0.1.test.org/v1',
                         'https://127.0.0.1@example.org/v1'):
                os.environ['ENERGY_BASE_URL'] = base
                self.assertFalse(Provider().local_news)
            os.environ['ENERGY_BASE_URL'] = 'http://127.0.0.1:11434/v1'
            self.assertTrue(Provider().local_news)
            path = self.path.with_suffix('.csv')
            path.write_text('title,body\n储能,模拟电站在日间充电并在傍晚向电网供电，参与电网调峰。', encoding='utf8')
            build(self.path, path)
            lib = Library(self.path)
            with patch.object(Provider, 'synthesize', return_value='电站在日间充电。 [1]') as model:
                self.assertEqual(lib.ask('日间充电',scope='news')['mode'], 'generated')
                model.assert_called_once()

    def test_console(self):
        with TestClient(app) as c:
            self.assertNotIn('cdn.', c.get('/docs').text)
            response = c.get('/api/info')
            self.assertEqual(response.headers['X-Model-Local'], '0')
            self.assertEqual(response.json()['prices'], [88, 83, 140, 87, 50, 73, 74, 63])
            payload = dict(question='为何变化？', previous='2025Q2 批发电价',
                           scope='public', top_k=3)
            answer = c.post('/api/ask', json=payload)
            self.assertEqual(answer.headers['Cache-Control'], 'no-store')
            self.assertEqual([r['id'] for r in answer.json()['sources']], ['2025Q2-power'])
            self.assertIn('低温', answer.json()['answer'])
            self.assertEqual(c.post('/api/ask', json=dict(payload, top_k=0)).status_code, 422)
            self.assertEqual(c.post('/api/ask', json=dict(payload, previous='a'*401)).status_code, 422)

    def test_price_alignment(self):
        rows = self.kb.index['public'].rows
        rows[:] = [r for r in reversed(rows) if r['id'] != '2025Q2-power']
        self.assertEqual(self.kb.info()['prices'], [88, 83, None, 87, 50, 73, 74, 63])

    def test_public_loopback_without_news_opt_in(self):
        with patch.dict(os.environ, ENERGY_BASE_URL='http://127.0.0.1:8001/v1',
                        ENERGY_CHAT_MODEL='demo', ENERGY_LOCAL_NEWS_MODEL='0'):
            with TestClient(app) as c:
                response = c.get('/api/info')
                self.assertEqual(response.headers['X-Model-Local'], '1')
                self.assertTrue(response.json()['llm'])
                self.assertFalse(response.json()['local_news_model'])
