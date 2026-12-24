const el = id => document.getElementById(id);
const put = (id, value) => { el(id).textContent = value; };
const make = (tag, text) => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};
let previous = '', scope = 'public', version = 0, report = '', info;
function clear() {
  put('badge', '');
  put('warnings', '');
  el('actions').hidden = true;
  el('evidence').replaceChildren();
}
async function ask(question) {
  const q = question.trim();
  if (!q || q.length > 400) return;
  const turn = ++version;
  clear();
  put('question', q);
  put('answer', '正在检索资料…');
  el('send').disabled = true;
  try {
    const res = await fetch('/api/ask', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({question:q, previous, scope})
    });
    if (!res.ok) throw Error();
    const data = await res.json();
    if (turn !== version) return;
    put('badge', {generated:'模型生成 · 请核对', extractive:'资料摘录', insufficient:'证据不足'}[data.mode]);
    put('answer', data.answer);
    put('warnings', data.warnings.join(' '));
    if (!data.sources.length) return;
    const last = data.sources.at(-1);
    previous = last.period ? last.period + ' ' + last.title : q;
    el('q').value = '';
    el('actions').hidden = false;
    put('refs', '引用依据 · ' + data.sources.length + ' 条');
    const lines = ['# '+q, data.answer, ...data.warnings, '## 引用依据'];
    data.sources.forEach((r,i) => {
      const label = '['+(i+1)+'] '+r.source+' · '+r.title;
      const card = document.createElement('article');
      const link = make('a', label + (r.url?' ↗':''));
      if (/^https?:\/\//i.test(r.url)) {
        link.href = r.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      card.append(link);
      if (data.mode === 'generated') card.append(make('p', r.text));
      el('evidence').appendChild(card);
      lines.push(label, r.text, r.url);
    });
    report = lines.join('\n\n');
  } catch {
    if (turn === version) put('answer', '请求失败，请检查本地服务后重试。');
  } finally {
    if (turn === version) el('send').disabled = false;
  }
}
function selectScope(id) {
  version++;
  scope = id;
  previous = '';
  clear();
  const news = id === 'news';
  el('market').hidden = news;
  el('send').disabled = news && !info.news;
  el('q').value = '';
  el('q').disabled = el('send').disabled;
  for (const name of ['public','news']) el(name).setAttribute('aria-pressed', name === id);
  put('label', news ? '检索本地新闻' : '向季报提问');
  put('mode', news && info.local_news_model ? '本机模型' : news || (!info.llm && !info.embeddings) ? '本地检索' :
      [info.embeddings?'向量服务':'',info.llm?'模型问答':''].filter(Boolean).join(' + '));
  el('q').placeholder = news ? '输入新闻关键词或英文原词' : '例：2026 年第二季度批发电价为何下降？';
  put('counts',news ? info.news+' 条片段 · 本机检索' :
    info.periods.length+' 份季报 · '+info.public+' 条证据 · '+info.periods[0]+' – '+info.periods.at(-1));
  put('note',news && info.local_news_model ? '本机模型已启用。问题和命中片段将发送至本机模型端口。' : news ? '本地新闻只做关键词和文本相似度检索，不调用外部模型。' :
    '可查询电价、气价、排放强度、可再生能源与储能。未指定时间时默认使用最新收录季度。');
  put('question','检索结果');
  put('answer',news && !info.news ? '尚未导入新闻。请按 README 在本地导入表格并重启服务。' :
    '选择示例或输入问题。公开数据支持追问，如“那上季度呢？”');
  el('samples').replaceChildren();
  if (!news) {
    const samples = [['电价同比变化','2026Q2 批发电价同比变化如何？'],['晚高峰储能','2026Q3 电池在晚高峰的表现如何？'],
      ['天然气价格走势','2026年天然气价格趋势'],['可再生能源占比','2025Q4 可再生能源占比是多少？']];
    for (const [title,q] of samples) {
      const btn = make('button',title);
      btn.onclick = () => ask(q);
      el('samples').append(btn);
    }
  }
}
function start(data) {
  info = data;
  const prices = data.prices;
  put('price', prices.at(-1));
  put('change','环比 '+(100*(prices.at(-1)/prices.at(-2)-1)).toFixed(1)+'%');
  put('latest', data.periods.at(-1)+' · 季度均价');
  prices.forEach((value,i) => {
    const btn = make('button',value);
    const p = data.periods[i];
    btn.title = p + ' · ' + value + ' 澳元/MWh';
    btn.setAttribute('aria-label', btn.title);
    const bar = make('i','');
    bar.style.height = (104*value/Math.max(...prices))+'px';
    btn.append(bar,make('span',p.slice(2)));
    btn.onclick = () => ask(p+' 批发电价是多少？');
    el('chart').append(btn);
  });
  for (const name of ['public','news']) el(name).onclick = () => selectScope(name);
  selectScope('public');
  if (!data.llm && !data.embeddings) ask('2026Q2 批发电价同比变化如何？');
}
el('ask').onsubmit = e => { e.preventDefault(); ask(el('q').value); };
el('q').onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    if (!el('send').disabled) ask(el('q').value);
  }
};
el('download').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([report], {type:'text/markdown;charset=utf-8'}));
  a.download = 'energy-report.md';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),1000);
};
fetch('/api/info').then(r=>r.json()).then(start).catch(()=>put('mode','服务未连接'));
