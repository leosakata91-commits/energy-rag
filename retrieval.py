"""Small-corpus hybrid retrieval. Query vectors and documents use the same vocabulary."""
from collections import Counter, defaultdict
from math import log, sqrt
import re

ALIASES = {
    'power': r'电价|电力价格|电力现货|electricity pric|power pric|spot price',
    'gas': r'气价|天然气|gas price|natural gas|燃气价格',
    'emissions': r'排放|碳强度|emission|co2',
    'green': r'可再生|绿电|清洁能源|新能源|renewable|风电|风力|wind',
    'battery': r'电池|储能|充电|放电|batter|storage',
    'solar': r'光伏|太阳能|solar',
}
EXPAND = {'power': '电价 electricity price', 'gas': '天然气 gas',
          'emissions': '排放强度 emissions', 'green': '可再生能源 renewable',
          'battery': '电池储能 battery', 'solar': '光伏 solar'}
STOP = set('the is at of in and for to with a how what why was australia nem aemo'.split())


def topics(q):
    return [key for key, pattern in ALIASES.items() if re.search(pattern, q, re.I)]


def tokens(s):
    for word in re.findall(r'[a-z]+|\d+(?:[.]\d+)?|[\u3400-\u9fff]+', s.lower()):
        if '\u3400' <= word[0] <= '\u9fff':
            for size in (2, 3):
                for pos in range(len(word) - size + 1):
                    yield word[pos:pos + size]
        elif word not in STOP:
            yield word


def norm(v):
    return sqrt(sum(x * x for x in v)) or 1.0


class Ranker:
    def __init__(self, rows):
        self.rows = rows
        self.documents = [f"{r['title']} {r['text']}" for r in rows]
        self.postings = defaultdict(list)
        self.lengths = []
        self.norms = []
        for i, doc in enumerate(self.documents):
            counts = Counter(tokens(doc))
            self.lengths.append(sum(counts.values()))
            for term, tf in counts.items():
                self.postings[term].append((i, tf))
        n = len(rows)
        self.avg = sum(self.lengths) / max(n, 1) or 1
        self.idf = {t: log(1 + (n - len(p) + .5) / (len(p) + .5))
                    for t, p in self.postings.items()}
        for doc in self.documents:
            self.norms.append(norm((1 + log(f)) * self.idf[t]
                                   for t, f in Counter(tokens(doc)).items()))
        self.vectors = None

    def rank(self, q, allowed, encoder=None):
        terms = set(tokens(q + ' ' + ' '.join(EXPAND[t] for t in topics(q))))
        qnorm = norm(self.idf[t] for t in terms if t in self.idf)
        bm, cosine = defaultdict(float), defaultdict(float)
        for t in sorted(terms & self.idf.keys()):
            for i, tf in self.postings[t]:
                if i not in allowed:
                    continue
                k = 1.2 * (.25 + .75 * self.lengths[i] / self.avg)
                bm[i] += self.idf[t] * 2.2 * tf / (tf + k)
                cosine[i] += (1 + log(tf)) * self.idf[t] ** 2 / self.norms[i] / qnorm
        high = max(bm.values(), default=1)
        scores = {i: .55 * bm[i] / high + .45 * cosine[i] for i in bm}
        if encoder:
            if self.vectors is None:
                self.vectors = encoder(self.documents)
            query = encoder([q])[0]
            for i in allowed:
                vector = self.vectors[i]
                sim = sum(x*y for x, y in zip(query, vector, strict=True))
                if sim >= .55 or i in scores:
                    scores[i] = .55 * scores.get(i, 0) + .45 * max(0, sim)
        return sorted(scores.items(), key=lambda p: (-p[1], -p[0]))
