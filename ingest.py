"""Build a local index from public quarterly observations and authorised news."""
import argparse
import csv
import hashlib
import json
import os
import re
import sqlite3
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
DEFAULT_DB = ROOT / 'local' / 'energy.db'
LABELS = dict(power='批发电价', gas='天然气价格', emissions='排放强度',
              green='可再生能源', battery='电池储能', solar='光伏', news='本地新闻')


def public_rows():
    for row in json.loads((ROOT / 'data/qed.json').read_text(encoding='utf8')):
        period, price, pp, why, gas, gp, co2, cp, green, extra, ep = row
        url = (f'https://www.aemo.com.au/-/media/files/major-publications/qed/'
               f'{period[:4]}/qed-q{period[-1]}-{period[:4]}.pdf')
        items = [
            ('power', pp, f'NEM 季度平均批发电价为 {price} 澳元/MWh。{why}', price),
            ('gas', gp, f'澳大利亚东海岸天然气季度平均批发气价为 {gas} 澳元/GJ。', float(gas)),
            ('emissions', cp, f'NEM 发电排放强度为 {co2} 吨二氧化碳当量/MWh。', float(co2)),
            ('green', cp, green, None),
            ('solar' if '分布式光伏' in extra else 'battery', ep, extra, None)
        ]
        for tag, page, content, value in items:
            yield (f'{period}-{tag}', period, tag, LABELS[tag], content,
                   f'{url}#page={page}', f'AEMO · QED {period} · p.{page}', value)


def chunks(text, limit=420, overlap=48):
    if not 0 <= overlap < limit:
        raise ValueError('invalid overlap')
    start = 0
    while start < len(text):
        end = min(len(text), start + limit)
        if end < len(text):
            cut = max(text.rfind(c, start + max(limit // 2, overlap), end)
                      for c in '。！？.\n')
            if cut >= 0:
                end = cut + 1
        yield text[start:end]
        if end == len(text):
            break
        start = end - overlap


def records(path):
    if path.suffix.lower() == '.csv':
        with path.open(encoding='utf-8-sig', newline='') as f:
            yield from csv.reader(f)
    elif path.suffix.lower() == '.xlsx':
        import defusedxml  # require safe XML handling for workbooks
        import openpyxl
        with closing(openpyxl.load_workbook(path, read_only=True, data_only=True,
                                            keep_links=False)) as book:
            yield from book.active.values
    else:
        raise ValueError('仅支持 UTF-8 CSV 和 XLSX')


def clean(value):
    return re.sub(r'\s+', ' ', str(value or '')).strip()


def news_rows(path, counts):
    rows = records(path)
    header = [clean(x).lower() for x in next(rows, ())]
    seen = set()

    def field(*aliases):
        return next((header.index(n) for n in aliases if n in header), None)

    title_i, body_i = field('标题', 'title', '新闻标题'), field('正文', 'body', 'content', '新闻正文')
    url_i = field('链接', '原始链接', 'url', 'link', '原文链接')
    if None in (title_i, body_i):
        raise ValueError('表格缺少标题或正文列，原索引保留')
    for row in rows:
        def get(i):
            return clean(row[i]) if i is not None and i < len(row) else ''
        title, body, link = get(title_i), get(body_i), get(url_i)
        if not title or len(body) < 20:
            counts['invalid'] += 1
            continue
        key = hashlib.sha256(body.casefold().encode()).hexdigest()
        if key in seen:
            counts['duplicate'] += 1
            continue
        seen.add(key)
        try:
            parsed = urlsplit(link)
            if parsed.scheme not in ('https', 'http') or not parsed.hostname or parsed.username:
                link = ''
        except ValueError:
            link = ''
        counts['articles'] += 1
        for i, part in enumerate(chunks(body), 1):
            yield (f'local-{key}-{i}', '', 'news', title[:180], part,
                   link, f'本地资料 · 片段 {i}', None)
    if not seen:
        raise ValueError('没有有效新闻，原索引保留')


def build(path=DEFAULT_DB, news=None):
    counts = dict(articles=0, invalid=0, duplicate=0)
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as db, db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('DROP TABLE IF EXISTS evidence')
        db.execute('''CREATE TABLE evidence(
            id TEXT PRIMARY KEY, period TEXT, tag TEXT, title TEXT,
            text TEXT, url TEXT, source TEXT, value REAL)''')
        insert = 'INSERT INTO evidence VALUES (?,?,?,?,?,?,?,?)'
        db.executemany(insert, public_rows())
        if news:
            db.executemany(insert, news_rows(news, counts))
        db.execute('CREATE INDEX topic ON evidence(tag,period)')
        counts['chunks'] = db.execute('SELECT COUNT(*) FROM evidence').fetchone()[0]
    return counts


def db_path():
    return Path(os.environ.get('ENERGY_DB', DEFAULT_DB))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description='重建索引，未指定文件时仅保留公开样例')
    cli.add_argument('--news', type=Path, help='自有数据文件，CSV 或 XLSX')
    print(build(db_path(), cli.parse_args().news))
