"""Quarter-aware answering, with separate public and private indexes."""
import re
import sqlite3
from contextlib import closing
from decimal import Decimal

from ingest import LABELS, build
from model import FAILURES, Provider
from retrieval import Ranker, tokens, topics

UNITS = dict(power='澳元/MWh', gas='澳元/GJ', emissions='吨二氧化碳当量/MWh')
OUTSIDE = r'预测|预计|展望|明年|明天|下个月|未来|实时|今天|股价|股市|股票|零售|居民|电费账单|电动车|手机|核电|彩票|世界杯|WEM\b|西澳|中国|美国|欧洲|forecast|tomorrow'
COMPARE = r'比较|相比|多少差|相差|对比|变化|涨跌|趋势|compare|vs\b'
REFUSE = '现有资料不足以回答。可换一个季度或指标，或切换到已导入的本地新闻。'


def canonical(q):
    q = re.sub(r'第?([一二三四1234])季度',
               lambda m: 'Q' + m[1].translate(str.maketrans('一二三四', '1234')), q)
    q = re.sub(r'(?i)q([1-4])\s+(20\d\d)', r'\2Q\1', q)
    return re.sub(r'(20\d\d)\s*年?\s*[qQ]\s*([1-4])', r'\1Q\2', q)


def resolve_periods(q, available, previous=''):
    requested = list(dict.fromkeys(re.findall(r'20\d\dQ[1-4]', q)))
    if re.search(r'(?i)q[05-9]|q[1-4][0-9]|上半年|下半年|全年|年均|[0-9]月|(?:第五|第5)季度', q):
        return []
    years = re.findall(r'20\d\d(?!Q)', q)
    quarters = re.findall(r'(?i)(?<!\d)Q([1-4])', q)
    if years or quarters:
        for year in years:
            if not any(x.startswith(year) for x in available):
                return []
        if quarters and requested and not years:
            requested += [requested[-1][:4] + 'Q' + x for x in quarters]
        else:
            requested += [x for x in available if (not years or x[:4] in years)
                          and (not quarters or x[-1] in quarters)]
    if len(requested) == 2 and re.search(r'至|到|~|—', q):
        a, b = sorted(requested)
        if a not in available or b not in available:
            return []
        requested = [p for p in available if a <= p <= b]
    if not requested and not (years or quarters):
        if previous and re.search(r'那|呢|上季|同期|环比|同比|为什么|为何|原因|再看', q):
            requested = re.findall(r'20\d\dQ[1-4]', canonical(previous))[-1:]
        if not requested:
            requested = available[:] if re.search(COMPARE, q, re.I) else available[-1:]
    if len(requested) == 1:
        p = requested[0]
        if re.search('上季度|上个季度|上一季|环比', q):
            before = str(int(p[:4])-1) + 'Q4' if p[-1] == '1' else p[:5] + str(int(p[-1])-1)
            requested = [before, p] if '环比' in q else [before]
        elif re.search('去年同期|同比', q):
            requested.insert(0, str(int(p[:4])-1) + p[4:])
    return sorted(set(requested)) if set(requested) <= set(available) else []


class Library:
    def __init__(self, path):
        if not path.exists():
            build(path)
        with closing(sqlite3.connect(path)) as db:
            db.row_factory = sqlite3.Row
            rows = [dict(row) for row in db.execute('SELECT * FROM evidence ORDER BY id')]
        self.periods = sorted({r['period'] for r in rows if r['period']})
        self.index = {s: Ranker([r for r in rows if (r['tag'] == 'news') == (s == 'news')])
                      for s in ('public', 'news')}
        self.provider = Provider()

    def info(self):
        prices = {r['period']: r['value'] for r in self.index['public'].rows
                  if r['tag'] == 'power'}
        return dict(periods=self.periods, public=len(self.index['public'].rows),
                    news=len(self.index['news'].rows), llm=bool(self.provider.chat),
                    embeddings=bool(self.provider.embed),
                    local_news_model=self.provider.local_news and bool(self.provider.chat),
                    prices=[prices.get(p) for p in self.periods])

    def ask(self, question, previous='', scope='public', top_k=3):
        q = canonical(question.strip())
        public = scope == 'public'
        index = self.index[scope]
        warnings = []
        empty = dict(mode='insufficient', answer=REFUSE, sources=[], warnings=warnings)
        if not q or not index.rows:
            return empty
        allowed = set(range(len(index.rows)))
        tags = topics(q)
        if public:
            if re.search(OUTSIDE, q, re.I):
                return empty
            if not tags and previous and re.search(r'季度|Q[1-4]|呢|同比|环比|原因|为什么|为何|同期', q):
                tags = topics(previous)
            periods = resolve_periods(q, self.periods, previous)
            if not periods or not tags:
                return empty
            if 'power' in tags and re.search(r'为什么|原因|为何', q):
                tags = ['power']
            if len(periods) * len(tags) > 8:
                return dict(empty, answer='请缩小到一个指标或更少的季度。')
            if 'green' in tags and len(periods) > 1:
                warnings.append('各季供应、发电和储能口径可能不同。保留当期数值，不直接计算占比差。')
            allowed = {i for i, r in enumerate(index.rows) if r['period'] in periods}
            if not topics(q):
                q = ' '.join(periods) + ' ' + ' '.join(LABELS[t] for t in tags) + ' ' + q
            if 'solar' in tags:
                q += ' 光伏'
        elif not list(tokens(q)):
            return empty

        # News retrieval is local. Synthesis requires explicit loopback opt-in.
        encoder = self.provider.encode if public and self.provider.embed else None
        try:
            scores = index.rank(q, allowed, encoder)
        except FAILURES:
            warnings.append('向量服务不可用，已切换为本地检索。')
            scores = index.rank(q, allowed)
        candidates = [dict(index.rows[i], score=round(score, 4)) for i, score in scores]
        if public:
            sources = []
            for period in periods:
                for tag in tags:
                    matches = [r for r in candidates if r['period'] == period and
                               (r['tag'] == tag or (tag == 'solar' and '光伏' in r['text']))]
                    if not matches:
                        return empty
                    sources.append(matches[0])
            # Hide related but off-topic facts for narrowly specified questions.
            for term in ('风电', '光伏', '煤电', '晚高峰', '放电功率', '装机容量',
                         '电池寿命', '发电成本', '新南威尔士', '塔斯马尼亚', '昆士兰'):
                if term in question and not any(term in r['text'] for r in sources):
                    return empty
        else:
            seen, sources = set(), []
            for row in candidates:
                key = row['id'].rsplit('-', 1)[0]
                if key not in seen and row['score'] >= .24:
                    sources.append(row)
                    seen.add(key)
                if len(sources) >= top_k:
                    break
        if not sources:
            return empty

        mode = 'extractive'
        prefix = ''
        if public and len(periods) >= 2 and len(tags) == 1 and tags[0] in UNITS:
            tag = tags[0]
            delta = Decimal(str(sources[-1]['value'])) - Decimal(str(sources[0]['value']))
            prefix = (f'{periods[0]} → {periods[-1]}，{LABELS[tag]}变动 '
                      f'{delta.normalize():+f} {UNITS[tag]} [1][{len(sources)}]。\n')
            warnings.append('差额按两期报告展示值计算，可能与报告按未取整数据计算的变化略有不同。')
        answer = '\n'.join(f"{s['period'] or s['title']} · {s['text']} [{i}]"
                           for i, s in enumerate(sources, 1))
        if self.provider.chat and (public or self.provider.local_news):
            try:
                answer = self.provider.synthesize(q, sources)
                mode = 'generated'
            except FAILURES:
                warnings.append('模型无可核验输出，已回退到资料摘录。')
        return dict(mode=mode, answer=prefix + answer, sources=sources, warnings=warnings)
