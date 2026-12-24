"""Offline regression set. No external models, customer data or service calls."""
import os
from tempfile import TemporaryDirectory
from pathlib import Path
from engine import Library

# question, expected evidence IDs. Empty means the sample does not support an answer.
CASES = [
    ('2026Q3 的电价为何走低？', '2026Q3-power'),
    ('Q1 2025 electricity price', '2025Q1-power'),
    ('2026年第二季度东海岸气价', '2026Q2-gas'),
    ('2025Q4 可再生能源的份额', '2025Q4-green'),
    ('2025Q1 电池放电功率', '2025Q1-battery'),
    ('2026 年第三季度光伏', '2026Q3-green'),
    ('2024Q4 分布式光伏平均出力', '2024Q4-solar'),
    ('2026Q3 的碳排放强度', '2026Q3-emissions'),
    ('2025Q2 风电平均出力', '2025Q2-green'),
    ('2026Q3 晚高峰电池供电占比', '2026Q3-battery'),
    ('2026Q1 电价环比', '2025Q4-power 2026Q1-power'),
    ('2026Q2 批发电价同比', '2025Q2-power 2026Q2-power'),
    ('2026Q1 和 2026Q3 天然气价格比较', '2026Q1-gas 2026Q3-gas'),
    ('2026Q1到2026Q3排放强度', '2026Q1-emissions 2026Q2-emissions 2026Q3-emissions'),
    ('2025Q3 与 2026Q3 的可再生能源', '2025Q3-green 2026Q3-green'),
    ('2026Q3电价和气价', '2026Q3-power 2026Q3-gas'),
    ('2027Q2 批发电价', ''), ('2026Q4 储能', ''), ('上海居民电价', ''),
    ('2026 年全年电价', ''), ('2023Q3 和 2025Q3 的电价', ''),
    ('明天的天然气价格预测', ''), ('悉尼天气', ''), ('2026Q1 手机电池寿命', '')
]


def run():
    os.environ.pop('ENERGY_BASE_URL', None)
    with TemporaryDirectory() as root:
        kb = Library(Path(root) / 'evaluation.db')
        totals = {'evidence':0, 'abstain':0}
        passed = totals.copy()
        for q, expected in CASES:
            group = 'evidence' if expected else 'abstain'
            totals[group] += 1
            result = kb.ask(q)
            actual = {s['id'] for s in result['sources']}
            if actual == set(expected.split()):
                passed[group] += 1
            else:
                print('MISS', q, expected, actual)
        for group, count in passed.items():
            print(f'{group}: {count}/{totals[group]}')
        return passed == totals


if __name__ == '__main__':
    raise SystemExit(not run())
