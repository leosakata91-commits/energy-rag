'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const all = sel => Array.from(document.querySelectorAll(sel));
  const put = (id, text) => { $(id).textContent = text; };
  function node(tag, text, cls) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const behavior = () => reduced.matches ? 'instant' : 'smooth';
  function payload(question, previous, scope, top_k) {
    return {question: question.trim(), previous, scope, top_k};
  }
  function post(body, signal) {
    return fetch('/api/ask', {method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body), signal});
  }

  // The offline documentation shares the same request contract.
  if ($('tryApi')) {
    $('tryApi').onsubmit = async e => {
      e.preventDefault();
      const button = e.currentTarget.querySelector('button');
      button.disabled = true;
      try {
        const obj = JSON.parse($('payload').value);
        const {question, previous = '', scope = 'public', top_k = 3, ...extra} = obj;
        if (Object.keys(extra).length || typeof question !== 'string' || typeof previous !== 'string'
          || !['public','news'].includes(scope) || !Number.isInteger(top_k) || top_k < 1 || top_k > 5
          || !question.trim() || question.trim().length > 400 || previous.length > 400)
          throw Error('请核对字段、长度和取值范围。');
        put('response','请求中…');
        const r = await post(payload(question,previous,scope,top_k));
        put('response', r.status + '\n' + JSON.stringify(await r.json(), null, 2));
      } catch (err) { put('response',err.message); }
      finally { button.disabled = false; }
    };
    return;
  }

  // file: pages cannot read a sibling JSON file or a private SQLite database.
  // Snapshot generated only from ingest.public_rows() / data/qed.json.
  const standalone = location.protocol === 'file:';
  const archive = standalone ? [
    ["2024Q4", "power", 3, "NEM 季度平均批发电价为 88 澳元/MWh。新南威尔士州和昆士兰州分别为 143 和 127 澳元/MWh。州际输电受限，低价电力难以向北输送。", 88],
    ["2024Q4", "gas", 4, "澳大利亚东海岸天然气季度平均批发气价为 13.60 澳元/GJ。", 13.6],
    ["2024Q4", "emissions", 4, "NEM 发电排放强度为 0.57 吨二氧化碳当量/MWh。", 0.57],
    ["2024Q4", "green", 4, "可再生能源在 NEM 供应中占 46%，煤电占比首次低于一半。", null],
    ["2024Q4", "solar", 3, "分布式光伏平均出力为 4,054 MW，较上年同期增加 18%。", null],
    ["2025Q1", "power", 3, "NEM 季度平均批发电价为 83 澳元/MWh。塔斯马尼亚州价格同比上涨 67%，推高全市场均价。澳洲大陆市场均价则从 78 降到 76 澳元/MWh。", 83],
    ["2025Q1", "gas", 4, "澳大利亚东海岸天然气季度平均批发气价为 13.26 澳元/GJ。", 13.26],
    ["2025Q1", "emissions", 4, "NEM 发电排放强度为 0.59 吨二氧化碳当量/MWh。", 0.59],
    ["2025Q1", "green", 4, "可再生能源在 NEM 供应中占 43.0%，风电平均出力为 3,517 MW。", null],
    ["2025Q1", "battery", 4, "电池平均放电功率达到 98 MW。", null],
    ["2025Q2", "power", 4, "NEM 季度平均批发电价为 140 澳元/MWh。6 月低温推高采暖需求，弱风限制风电出力。6 月均价达 232 澳元/MWh，显著高于 4 月和 5 月。", 140],
    ["2025Q2", "gas", 4, "澳大利亚东海岸天然气季度平均批发气价为 12.36 澳元/GJ。", 12.36],
    ["2025Q2", "emissions", 3, "NEM 发电排放强度为 0.61 吨二氧化碳当量/MWh。", 0.61],
    ["2025Q2", "green", 3, "可再生能源在 NEM 供应中占 37.9%，风电和大型光伏平均出力分别为 3,492 和 1,662 MW。", null],
    ["2025Q2", "battery", 3, "电池平均放电功率为 162 MW，同比增加 119%。", null],
    ["2025Q3", "power", 4, "NEM 季度平均批发电价为 87 澳元/MWh。现货价超过 300 澳元/MWh 的高价时段对季度均价贡献为 6 澳元/MWh，去年同期为 31 澳元/MWh。", 87],
    ["2025Q3", "gas", 4, "澳大利亚东海岸天然气季度平均批发气价为 12.62 澳元/GJ。", 12.62],
    ["2025Q3", "emissions", 3, "NEM 发电排放强度为 0.57 吨二氧化碳当量/MWh。", 0.57],
    ["2025Q3", "green", 3, "本期报告给出的 NEM 可再生能源占比为 42.7%，风电平均出力为 4,676 MW。", null],
    ["2025Q3", "battery", 3, "电池平均放电功率为 215 MW，主要用于支持晚高峰用电。", null],
    ["2025Q4", "power", 4, "NEM 季度平均批发电价为 50 澳元/MWh。晚高峰风电和电池放电增加，减少了对燃气和水电的依赖，高价时段也随之减少。", 50],
    ["2025Q4", "gas", 4, "澳大利亚东海岸天然气季度平均批发气价为 12.68 澳元/GJ。", 12.68],
    ["2025Q4", "emissions", 3, "NEM 发电排放强度为 0.53 吨二氧化碳当量/MWh。", 0.53],
    ["2025Q4", "green", 3, "按本期含储能的统计口径，NEM 可再生能源季度供应占比首次过半，达到 51.0%。风电同比增长 29%。", null],
    ["2025Q4", "battery", 3, "电池平均放电功率达到 268 MW。自上年四季度末以来新增大型电池容量为 3,796 MW / 8,602 MWh。", null],
    ["2026Q1", "power", 4, "NEM 季度平均批发电价为 73 澳元/MWh。电池充放电在 32% 的调度时段决定价格。放电压低晚高峰价格，白天充电则推高日间价格。", 73],
    ["2026Q1", "gas", 4, "澳大利亚东海岸天然气季度平均批发气价为 10.61 澳元/GJ。", 10.61],
    ["2026Q1", "emissions", 3, "NEM 发电排放强度为 0.56 吨二氧化碳当量/MWh。", 0.56],
    ["2026Q1", "green", 3, "NEM 可再生能源发电占比为 46.5%。本期给出的去年同期比较值是 42.5%，与去年原报告的供应占比有差别。", null],
    ["2026Q1", "battery", 3, "电池平均放电功率为 359 MW。新增大型电池带动日间充电和晚高峰放电同步增长。", null],
    ["2026Q2", "power", 4, "NEM 季度平均批发电价为 74 澳元/MWh。可再生能源发电增加，晚高峰用电需求减少，电池在高峰时段放电增多，共同压低批发价格。", 74],
    ["2026Q2", "gas", 4, "澳大利亚东海岸天然气季度平均批发气价为 9.08 澳元/GJ。", 9.08],
    ["2026Q2", "emissions", 3, "NEM 发电排放强度为 0.57 吨二氧化碳当量/MWh。", 0.57],
    ["2026Q2", "green", 3, "NEM 可再生能源发电占比为 42.1%，本期列出的去年同期值为 37.1%。风电平均出力达到 4,198 MW。", null],
    ["2026Q2", "battery", 3, "电池充放电在 36% 的调度时段决定价格。晚高峰放电功率同比增加 1,066 MW。", null],
    ["2026Q3", "power", 4, "NEM 季度平均批发电价为 63 澳元/MWh。晚高峰需求回落，电池储能参与增加，价格波动减弱。报告给出的同比降幅为 27%。", 63],
    ["2026Q3", "gas", 4, "澳大利亚东海岸天然气季度平均批发气价为 10.77 澳元/GJ。", 10.77],
    ["2026Q3", "emissions", 3, "NEM 发电排放强度为 0.57 吨二氧化碳当量/MWh。", 0.57],
    ["2026Q3", "green", 3, "NEM 可再生能源发电占比达到 44.3%。本期列出的去年同期值为 41.8%。大型光伏平均出力为 2,211 MW。", null],
    ["2026Q3", "battery", 4, "电网侧电池日间平均每天充电 13.4 GWh，晚高峰平均每天放电 10.9 GWh。晚高峰电池供电占比为 8.0%，超过燃气发电的 5.1%。电池充放电在 48% 的调度时段决定价格。", null]
  ] : [];
  const labels = {power:'批发电价',gas:'天然气价格',green:'可再生能源',
    battery:'电池储能',solar:'光伏',emissions:'排放强度'};
  function archiveInfo() {
    const prices = archive.filter(r => r[1] === 'power');
    return {periods:prices.map(r => r[0]), prices:prices.map(r => r[4]),
      public:archive.length,news:0,llm:false,embeddings:false,local_news_model:false};
  }

  // Intentionally extractive: never infer a missing measurement or call a model.
  function readArchive({question,previous,scope}) {
    const empty = {mode:'insufficient',answer:'当前离线快照没有匹配的证据。',sources:[],warnings:[]};
    const q = question.toLowerCase().replace(/第?([一二三四1-4])季度/g,(_,v) =>
      'q'+('一二三四'.includes(v) ? '一二三四'.indexOf(v)+1 : v))
      .replace(/(^|[^0-9])q([1-4])\s+(20\d{2})/g,'$1$3q$2')
      .replace(/(20\d{2}q[1-4])\s+(?=20\d{2})/g,'$1和')
      .replace(/\s+/g,'').replace(/年q/g,'q');
    if (scope !== 'public' || /未来|预测|预计|实时|明天|明年|今天|下个月|展望|第[五5]季度|上半年|下半年|全年|年均|零售|居民|电费|手机|寿命|股价|中国|美国|西澳|欧洲|上海|核电|电动车|股票|股市|彩票|世界杯|tomorrow|wem\b|\d月|q[05-9]|q[1-4]\d|forecast/.test(q)) return empty;
    const patterns = {
      power:/电价|电力价格|electricityprice|powerprice/,
      gas:/天然气|气价|燃气价格|gasprice/,
      green:/可再生|风电|风力|绿电|renewable/,
      solar:/光伏|solar/, battery:/储能|电池|batter|storage/,
      emissions:/排放|碳强度|emission|co2/
    };
    const tagsFor = s => Object.keys(patterns).filter(k => patterns[k].test(s));
    let keys = tagsFor(q);
    const follow = /季度|那|呢|同比|环比|上季|同期|为何|为什么|原因|q[1-4]/.test(q);
    if (!keys.length && follow) keys = tagsFor(previous);
    if (!keys.length) return empty;
    const allPeriods = quarters();
    const requests = [...q.matchAll(/20\d\d(?:q[1-4])?|q[1-4]/g)].map(m=>m[0].toUpperCase());
    const selected = new Set();
    for (const name of requests) {
      const matches = allPeriods.filter(p => p.startsWith(name) || p.endsWith(name));
      if (!matches.length) return empty;
      matches.forEach(p => selected.add(p));
    }
    let seq = [...selected].sort();
    if (!seq.length) {
      const prior = follow && previous.match(/20\d\dQ[1-4]/)?.[0];
      seq = prior ? [prior] : /趋势|比较|对比|变化/.test(q) ? allPeriods : allPeriods.slice(-1);
    }
    if (seq.length === 2 && /至|到|~|—/.test(q))
      seq = allPeriods.filter(p => p>=seq[0] && p<=seq[1]);
    if (seq.length === 1 && /上季度|上个季度|上一季|同比|环比|去年同期/.test(q)) {
      const back = /同比|去年同期/.test(q) ? 4 : 1;
      const before = allPeriods[allPeriods.indexOf(seq[0])-back];
      if (!before) return empty;
      seq = /同比|环比/.test(q) ? [before,seq[0]] : [before];
    }
    if (seq.length*keys.length>8) return empty;
    const sources = [], warnings = [];
    for (const period of seq) for (const key of keys) {
      const row = archive.find(r => r[0] === period && (r[1] === key || (key==='solar' && r[3].includes('光伏'))));
      if (!row) return empty;
      const [,tag,page,text,value]=row, year=period.slice(0,4);
      if (sources.some(s => s.id===period+'-'+tag)) continue;
      const file='qed-q'+period.at(-1)+'-'+year+'.pdf#page='+page;
      sources.push({period,tag,id:period+'-'+tag,title:labels[tag],text,value,
        source:'AEMO · QED '+period+' · p.'+page,
        url:'https://www.aemo.com.au/-/media/files/major-publications/qed/'+year+'/'+file});
    }
    for (const word of ['风电','光伏','煤电','晚高峰','装机容量','发电成本','昆士兰','新南威尔士','塔斯马尼亚'])
      if (q.includes(word) && !sources.some(s=>s.text.includes(word))) return empty;
    let answer=sources.map((s,i)=>s.period+' · '+s.text+' ['+(i+1)+']').join('\n');
    const unit={power:'澳元/MWh',gas:'澳元/GJ',emissions:'吨二氧化碳当量/MWh'}[keys[0]];
    if (seq.length>1 && keys.includes('green')) warnings.push('各季供应、发电和储能口径可能不同。');
    if (seq.length>1 && keys.length===1 && unit) {
      const diff=Number((sources.at(-1).value-sources[0].value).toFixed(2));
      answer=seq[0]+' → '+seq.at(-1)+'，'+labels[keys[0]]+'变动 '+(diff>=0?'+':'')+diff+
        ' '+unit+' [1]['+sources.length+']。\n'+answer;
      warnings.push('差额按两期报告展示值计算。');
    }
    return {mode:'extractive',answer,sources,warnings};
  }

  let info = null, scope = 'public', previous = '', version = 0, controller, report = '';
  let busy = false, local = false, steps = 0;
  const isNews = () => scope === 'news';
  const enabled = () => !!info && (!isNews() || info.news > 0);
  const quarters = () => info?.periods || [];
  const range = () => quarters().length ? quarters()[0] + ' – ' + quarters().at(-1) : '—';
  const bars = () => all('#chart button');
  const samples = () => all('#samples button');
  const modes = {generated:'模型生成 · 数字已核验',
    extractive:standalone ? '离线快照 · 原文摘录' : '资料摘录 · 离线/回退',
    insufficient:'证据不足 · 已拒答'};
  function controls() {
    $('q').disabled = !enabled();
    $('send').disabled = !enabled() || busy || !$('q').value.trim();
    $('topK').disabled = !enabled();
    $('result').setAttribute('aria-busy', String(busy));
    put('count', $('q').value.length + '/400');
    put('send', busy ? '检索中' : '查询 ↗');
  }
  function remember(text) {
    previous = text.slice(0,400);
    $('context').hidden = !previous;
    $('follow').hidden = isNews();
    put('previous', previous ? '沿用上下文：' + previous : '');
  }
  function clear() {
    report = '';
    $('download').disabled = true;
    for (const id of ['badge','warnings','guide','again']) $(id).hidden = true;
    put('warnings','');
    put('refs','引用依据');
    $('evidence').replaceChildren(node('p','查询后在这里查看原文与出处。'));
    bars().forEach(b => b.classList.remove('hit'));
  }
  function select(next) {
    version++;
    controller?.abort();
    busy = false;
    scope = next;
    $('desk').dataset.scope = scope;
    const news = isNews();
    remember('');
    clear();
    $('q').value = '';
    for (const id of ['public','news']) $(id).setAttribute('aria-pressed',String(scope === id));
    $('local').hidden = $('limit').hidden = !news;
    $('samples').hidden = $('market').hidden = news;
    samples().forEach(b => b.disabled = !enabled());
    put('label', news ? '检索本地新闻' : '向季报提问');
    $('q').placeholder = news ? '输入标题关键词或新闻原词' : '例：2026Q2 批发电价为何下降？';
    put('question','检索结果');
    put('answer','选择季度或输入问题，核对原文与数据。');
    $('note').classList.remove('warn');
    $('issue').hidden = true;
    if (!info) {
      put('mode','服务未连接');
      put('note','');
      put('issue','请启动 FastAPI，再从 http://127.0.0.1:8000 打开页面。');
      $('issue').hidden = false;
    } else if (news) {
      put('mode', info.local_news_model ? '本机模型 · 本地检索' : '纯本地检索 · 数据不出本机');
      put('note',info.news + ' 条新闻片段 · ' + (info.local_news_model ?
        '问题和证据仅发送至本机回环模型。' : '不调用外部向量或对话服务。'));
      put('answer','输入新闻原词，查看按文章去重后的相关片段。');
      if (!info.news) {
        put('issue',standalone ? '离线快照只包含公开季报。本地新闻请按 README 导入表格并重启服务，从本机查询。' :
          '尚未收录新闻。请按 README 导入表格并重启服务。');
        $('issue').hidden = false;
        put('answer','当前没有可供检索的新闻。');
      }
    } else {
      const services = [info.embeddings && '向量检索', info.llm && '模型问答'].filter(Boolean);
      put('mode', services.length ? (local ? '本机模型' : '云端已接入') + ' · ' + services.join(' + ') : '本地离线 · 混合检索');
      put('note',info.llm ? '问题与命中证据将发往已配置模型，请勿输入敏感内容。' :
        info.embeddings ? '问题与公开资料将发往已配置的向量服务，请勿输入敏感内容。' :
        info.public + ' 条公开证据 · 未指定时间时默认查询最新收录季度。');
      if (standalone) {
        put('mode','离线快照 · 原文摘录');
        put('note','仅检索随页面保存的 '+info.public+' 条公开证据。连接本机服务可使用完整检索及新闻库。');
      }
      $('note').classList.toggle('warn', info.llm || info.embeddings);
    }
    controls();
  }

  function safeURL(input) {
    const raw = String(input ?? '').trim();
    const url = raw.match(/^\[[^\]]*\]\((https?:\/\/[^\s]+)\)$/i)?.[1] || raw;
    if (!/^https?:\/\//i.test(url) || /[\s<>\\]/.test(url)) return '';
    try {
      const parsed = new URL(url);
      if (parsed.username || parsed.password || !parsed.hostname) return '';
      return parsed.href;
    } catch { return ''; }
  }
  function highlight(n, direction) {
    let target;
    for (const el of all('.cite-chip,.source')) {
      const hit = n === Number(el.dataset.ref);
      el.classList.toggle('hit',hit);
      if (hit && !target && direction && el.matches(direction)) target = el;
    }
    target?.scrollIntoView({behavior:behavior(),block:'nearest'});
  }
  function refButton(n, reverse = false) {
    const b = node('button','[' + n + ']',reverse ? 'ref' : 'cite-chip');
    b.type = 'button';
    b.dataset.ref = n;
    b.setAttribute('aria-label',(reverse ? '返回回答中的引用 ' : '定位证据 ')+n);
    const follow = () => highlight(n,reverse ? '.cite-chip' : '.source');
    b.onclick = follow;
    b.onfocus = () => highlight(n,'');
    b.onpointerenter = e => { if (!reverse && e.pointerType === 'mouse') follow(); };
    return b;
  }
  function cited(parent, text, count) {
    let pos = 0;
    for (const match of text.matchAll(/\[(\d+)\]/g)) {
      const n = Number(match[1]);
      if (n < 1 || n > count) continue;
      parent.append(document.createTextNode(text.slice(pos,match.index)),refButton(n));
      pos = match.index + match[0].length;
    }
    parent.append(document.createTextNode(text.slice(pos)));
  }
  function evidence(s, n) {
    const card = node('article',null,'source');
    card.dataset.ref = n;
    card.onpointerenter = () => highlight(n,null);
    const meta = node('div',null,'row');
    meta.append(refButton(n,true),node('span', s.source || '本地资料'));
    if (Number.isFinite(s.score)) meta.append(node('span','得分 ' + s.score.toFixed(4)));
    card.append(meta,node('h4',s.title),node('p',s.text));
    const url = safeURL(s.url);
    if (url) {
      const a = node('a','打开原文 ↗');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      card.append(a);
    }
    return card;
  }
  function markdown(q, data, context) {
    // Quote untrusted strings as indented code, never executable Markdown.
    const quote = s => String(s ?? '').replace(/^/gm,'    ');
    const lines = ['# 能源观察','## 问题',quote(q),'资料范围 · ' + (isNews() ? '本地新闻' : '季度报告')];
    if (context) lines.push('## 上下文',quote(context));
    lines.push('## 回答 · '+modes[data.mode],quote(data.answer),'## 告警',quote(data.warnings.join('\n') || '无'),'## 引用依据');
    if (!data.sources.length) lines.push('无');
    data.sources.forEach((s,i) => {
      lines.push('### ['+(i+1)+']',quote([s.source,s.title,s.text].join('\n')));
      const url = safeURL(s.url);
      if (url) lines.push('<'+url+'>');
    });
    return lines.join('\n\n')+'\n';
  }
  function render(q, data, context) {
    const {answer, sources, warnings, mode} = data;
    if (!Object.hasOwn(modes,mode) || typeof answer !== 'string' ||
        !Array.isArray(sources) || !Array.isArray(warnings)) throw Error('response');
    put('badge',modes[mode]);
    $('badge').dataset.mode = mode;
    $('badge').hidden = $('again').hidden = false;
    $('warnings').hidden = !warnings.length;
    $('warnings').replaceChildren(...warnings.map(w => node('p',w)));
    const area = $('answer');
    area.replaceChildren();
    const [first,...rest] = answer.split('\n');
    if (first.includes('→') && first.includes('变动')) {
      const metric = node('div',null,'delta');
      cited(metric,first,sources.length);
      area.append(metric);
      cited(area,rest.join('\n'),sources.length);
    } else cited(area,answer,sources.length);
    put('refs','引用依据 · ' + sources.length);
    $('evidence').replaceChildren(...sources.map((s,i) => evidence(s,i+1)));
    bars().forEach(b => b.classList.toggle('hit',sources.some(s => s.period === b.dataset.period)));
    if (mode === 'insufficient') {
      $('guide').hidden = false;
      put('tip','已收录季报 ' + range() + '，可查询电价、天然气价格、排放强度、可再生能源与电池储能。' +
        (isNews() ? '新闻请尝试标题或正文中的原词。' : ''));
      put('swap',isNews() ? '切换到季度报告' : '切换到本地新闻');
    } else if (sources.length) {
      const last = sources.at(-1);
      remember(last.period ? last.period+' '+last.title : q);
    }
    report = markdown(q,data,context);
    $('download').disabled = false;
  }
  async function ask(raw, fromPlot = false) {
    const q = raw.trim();
    if (!enabled() || !q || q.length > 400) return;
    const k = isNews() ? Math.max(1,Math.min(5,parseInt($('topK').value,10) || 3)) : 3;
    const turn = ++version, context = previous;
    controller?.abort();
    const request = controller = new AbortController();
    const timer = setTimeout(() => request.abort(),90000);
    busy = true;
    clear();
    controls();
    put('question',q);
    put('answer','正在检索资料…');
    if (fromPlot && !standalone) $('result').scrollIntoView({behavior:behavior()});
    try {
      const body=payload(q,context,scope,k);
      let data;
      if (standalone) data=readArchive(body);
      else {
        const response = await post(body,request.signal);
        if (!response.ok) throw Error(String(response.status));
        data = await response.json();
      }
      if (turn !== version) return;
      render(q,data,context);
      const result = $('result');
      if (fromPlot || (result.getBoundingClientRect().top > innerHeight*.70 && scrollY >= desk.offsetTop - innerHeight*.3)) {
        result.scrollIntoView({behavior:behavior(),block:'start'});
      }
      if ($('q').value.trim() === q) $('q').value = '';
    } catch (err) {
      if (turn !== version) return;
      clear();
      put('answer',err.message === '422' ? '请求格式有误，请检查问题与返回篇数。' :
        '查询超时或服务暂不可用，请检查本地服务后重试。');
    } finally {
      clearTimeout(timer);
      if (turn === version) { busy = false; controls(); }
    }
  }

  function bind() {
    for (const id of ['public','news']) $(id).onclick = () => { if (id !== scope) select(id); };
    all('[data-enter]').forEach(a => a.onclick = () => select(a.dataset.enter));
    $('swap').onclick = () => { select(isNews() ? 'public' : 'news'); $('desk').scrollIntoView({behavior:behavior()}); };
    $('q').oninput = controls;
    $('q').onkeydown = e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        if (!e.repeat) ask(e.currentTarget.value);
      }
    };
    $('ask').onsubmit = e => { e.preventDefault(); ask($('q').value); };
    $('forget').onclick = () => {
      if (busy) { version++; controller.abort(); busy = false; put('answer','已取消查询。'); controls(); }
      remember('');
      $('q').focus();
    };
    all('.chips button').forEach(b => b.onclick = () => ask(b.textContent));
    $('download').onclick = () => {
      if (!report) return;
      const a = node('a');
      const url = URL.createObjectURL(new Blob([report],{type:'text/markdown;charset=utf-8'}));
      a.href = url;
      a.download = 'energy-report.md';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url),2000);
    };
    $('retry').onclick = connect;
  }
  // A pinned pair always reads left to right, even when selected in reverse.
  let pair=[], hover=-1;
  const pins=()=>all('#plot button');
  function measure(next) {
    pair=next.slice().sort((a,b)=>a-b);
    pins().forEach((b,i)=> b.setAttribute('aria-pressed',String(pair.includes(i))));
    $('resetPair').hidden=!pair.length;
    $('compare').hidden=pair.length!==2;
    const [i,j]=pair, p=quarters();
    if (!pair.length) put('measure','任选两根柱，比较季度均价');
    else if (pair.length===1) put('measure',p[i]+' · '+info.prices[i]+'　再选一个季度');
    else {
      const delta=Number((info.prices[j]-info.prices[i]).toFixed(2));
      $('measure').replaceChildren(p[i]+' → '+p[j]+'　',node('b',(delta>0?'+':'')+delta+' 澳元/MWh'));
    }
    wake();
  }
  function createPins() {
    plot.replaceChildren();
    quarters().forEach((period,i)=>{
      const b=node('button');
      b.setAttribute('aria-label',bars()[i].title+'，加入对照');
      b.disabled=!Number.isFinite(info.prices[i]);
      b.onclick=()=>measure(pair.includes(i) ? pair.filter(n=>n!==i) : pair.length===2 ? [i] : [...pair,i]);
      b.onpointerenter=e=>{if(e.pointerType==='mouse'){hover=i;wake();}};
      b.onpointerleave=b.onblur=()=>{hover=-1;wake();};
      b.onfocus=()=>{if (b.matches(':focus-visible')) {hover=i;wake();}};
      plot.append(b);
    });
    measure([]);
    $('resetPair').onclick=()=>{measure([]);pins()[0]?.focus();};
    $('compare').onclick=()=>{
      if (pair.length!==2) return;
      const [a,b]=pair.map(i=>quarters()[i]);
      select('public');
      ask(a+' 和 '+b+' 批发电价相差多少？',true);
    };
  }

  function populate() {
    const periods = quarters(), prices = info.prices;
    const max = Math.max(1,...prices.filter(Number.isFinite));
    put('total',periods.length);
    put('reports',periods.length);
    put('facts',info.public);
    put('range',range());
    put('latest',(periods.at(-1) || '最新季度') + ' 均价');
    put('price',prices.at(-1) ?? '—');
    const publicModel=info.llm || info.embeddings;
    put('runtime',publicModel && !local ? '云端已接入' : publicModel || info.local_news_model ? '本机模型' : '本地离线');
    $('chart').style.setProperty('--periods', Math.max(1,periods.length));
    $('chart').replaceChildren();
    const labels = [];
    periods.forEach((p,i) => {
      const price = prices[i], bar = node('i'), b = node('button',price ?? '—');
      b.dataset.period = p;
      b.title = p + ' · ' + (price ?? '—') + ' 澳元/MWh';
      b.setAttribute('aria-label',b.title);
      labels.push(b.title);
      bar.style.height = (price == null ? 0 : Math.max(2,54*price/max))+'px';
      b.append(bar,node('span',innerWidth <= 560 ? p.slice(2) : p));
      b.onclick = () => ask(p+' 批发电价是多少？');
      $('chart').append(b);
    });
    $('plot').setAttribute('aria-label',labels.join('，'));
    createPins();
  }
  async function connect() {
    $('retry').hidden = true;
    $('status').dataset.state = 'wait';
    put('status','连接中');
    const init = new AbortController();
    const timer = setTimeout(() => init.abort(),10000);
    try {
      if (standalone) {
        info=archiveInfo();
        $('docs').href='http://127.0.0.1:8000/docs';
        $('docs').title='需要启动本机 FastAPI 服务';
        populate();
        put('status','离线快照');
        $('status').dataset.state='offline';
        return;
      }
      const res = await fetch('/api/info',{cache:'no-store',signal:init.signal});
      if (!res.ok) throw Error();
      const data = await res.json();
      if (!Array.isArray(data.periods) || !data.periods.every(p => /^\d{4}Q[1-4]$/.test(p))
          || !Array.isArray(data.prices) || data.prices.length !== data.periods.length
          || !data.prices.every(p => p === null || Number.isFinite(p))
          || ![data.news,data.public].every(n => Number.isInteger(n) && n >= 0)
          || ![data.llm,data.embeddings,data.local_news_model].every(x => typeof x === 'boolean')) throw Error();
      info = data;
      const localHeader = res.headers.get('X-Model-Local');
      local = localHeader === null ? info.local_news_model : localHeader === '1';
      populate();
      put('status','已连接');
      $('status').dataset.state = 'ok';
    } catch {
      info = null;
      put('status','未连接');
      $('status').dataset.state = 'bad';
      $('retry').hidden = location.protocol === 'file:';
      $('plot').setAttribute('aria-label','服务未连接，无法加载季度电价');
      put('measure','未连接，季度对照暂不可用');
    } finally {
      clearTimeout(timer);
      select(scope);
      wake();
    }
  }

  // Camera and scroll geometry. Coordinates below are in CSS pixels.
  const canvas = $('scene'), ctx = canvas.getContext('2d');
  const story = $('story'), desk = $('desk'), layers = $('layers'), plot = $('plot');
  const notes = all('.notes article'), tabs = all('#steps button');
  const clamp = x => Math.max(0,Math.min(1,x));
  const lerp = (a,b,t) => a+(b-a)*t;
  const smooth = x => (x=clamp(x), x*x*(3-2*x));
  const {sin,cos,PI} = Math;
  let w,h,mobile,frame=0,last=0,camX=0,camY=0,mx=0,my=0,scroll=scrollY;
  let start,span,layerTop,deskTop,box,mesh,focus=0,focusTarget=0;
  let dirty=true, cache=null, cachedView='', pulses=[];
  function background(time, zoom, dim, moving) {
    const view = [zoom,dim,camX,camY].join('/');
    ctx.clearRect(0,0,w,h);
    if (cache && cachedView === view) {
      ctx.drawImage(cache,0,0,w,h);
    } else {
      framing(zoom,dim);
      pulses = [];
      terrain(zoom,(1-.96*zoom)*(1-.98*dim));
      cachedView='';
      if (!moving && zoom<1 && !reduced.matches && !paused && typeof OffscreenCanvas !== 'undefined'
          && canvas.width*canvas.height <= 9000000) {
        cache ??= new OffscreenCanvas(canvas.width,canvas.height);
        const buf=cache.getContext('2d');
        buf.clearRect(0,0,cache.width,cache.height);
        buf.drawImage(canvas,0,0);
        cachedView=view;
      }
    }
    if (zoom>=1) return;
    ctx.save();
    ctx.globalAlpha=(1-zoom)*.82;
    for (const {path,phase,speed,cable} of pulses) {
      const pos=((phase+time*speed)%1)*(path.length-1),i=Math.floor(pos);
      const a=path[i], b=path[i+1];
      const x=lerp(a[0],b[0],pos-i),y=lerp(a[1],b[1],pos-i);
      if (mobile && h>w ? y>h*.54 : x>w*.49) {
        dot([x,y],cable?5:3.3,'#FBBF2444');
        dot([x,y],cable?2.85:1.8,colors[3]);
        if (cable) dot([x,y],1.3,colors[4]);
      }
    }
    ctx.restore();
  }
  const colors = ['#0A7380','#4D656B','#122B30','#E07A16','#FBBF24','#F7F5EE'];
  let paused=false, activeChapter=-1, pulseClock=0;
  const header=document.querySelector('header');
  const chapterLinks=all('.chapters a,.jump');
  $('pause').onclick=()=>{
    paused=!paused;
    $('pause').setAttribute('aria-pressed',String(paused));
    $('pause').lastChild.nodeValue=paused?'继续动画':'暂停动画';
    $('pause').setAttribute('aria-label',paused?'继续场景动画':'暂停场景动画');
    wake();
  };
  function measurePlot() {
    const rect = plot.getBoundingClientRect();
    box = {x:rect.left,y:plot.offsetTop,w:rect.width,h:rect.height};
    wake();
  }
  function resize() {
    w = document.documentElement.clientWidth;
    h = innerHeight;
    mobile = w <= 850;
    const dpr = Math.min(devicePixelRatio || 1,2);
    canvas.width = Math.round(w*dpr);
    canvas.height = Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    start = story.offsetTop;
    span = Math.max(1,story.offsetHeight-story.firstElementChild.offsetHeight);
    layerTop = layers.offsetTop;
    deskTop = desk.offsetTop;
    measurePlot();
    bars().forEach(b => b.lastElementChild.textContent = w<=560 ? b.dataset.period.slice(2) : b.dataset.period);
    cache=null; cachedView='';
    mesh = grid();
    dirty = true;
    wake();
  }
  function updateSteps(y) {
    const t=clamp((y-start)/span);
    const mark=y+.41*h;
    const chapter=mark>=deskTop?3:mark>=layerTop?2:mark>=start?1:0;
    if (chapter!==activeChapter) {
      activeChapter=chapter;
      chapterLinks.forEach((a,i)=>i===chapter ? a.setAttribute('aria-current','location') : a.removeAttribute('aria-current'));
    }
    const fraction=clamp(y/Math.max(1,document.documentElement.scrollHeight-h)).toFixed(4);
    if (header.style.getPropertyValue('--read')!==fraction) header.style.setProperty('--read',fraction);
    const n=Math.min(2,Math.floor(t*3));
    if (dirty || steps !== n) {
      steps = n;
      notes.forEach((el,i) => {
        el.classList.toggle('active',i===n);
        tabs[i].setAttribute('aria-pressed',String(i===n));
      });
    }
    focusTarget = n;
    desk.classList.toggle('waiting', y+h<deskTop+50);
    const open=smooth((y-layerTop+h*.72)/(.76*h));
    const spread=(reduced.matches ? 12 : 4+open*36)+'px';
    if(layers.style.getPropertyValue('--spread')!==spread) layers.style.setProperty('--spread',spread);
    dirty=false;
    return t;
  }
  tabs.forEach((btn,i) => btn.onclick = () => {
    measure([]);
    scrollTo({top:start+span*((i+.5)/3),behavior:behavior()});
  });

  // Terrain is a schematic mesh; only the separate prisms encode prices.
  function elevation(x,z) {
    return .52*sin(x*1.14+z*.48) + .3*cos(z*1.32-x*.49) +
      .15*sin(x*2.65+z*.76) + .11*cos(x*3.23-z*2.28) +
      1.46*Math.exp(-((x-3.2)**2+(z-1)**2)/6);
  }
  function grid() {
    const rows=mobile?39:60, cols=mobile?46:100;
    return Array.from({length:rows+1},(_,j) =>
      Array.from({length:cols+1},(_,i) => {
        const x=(i/cols-.5)*34, z=14-20*j/rows;
        return [x,elevation(x,z),z];
      }));
  }
  function stroke(points,color,width=1) {
    ctx.beginPath();
    for (let i=0;i<points.length;i++) {
      const p=points[i];
      if (i) ctx.lineTo(p[0],p[1]); else ctx.moveTo(p[0],p[1]);
    }
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.stroke();
  }
  function polygon(points,fill,line) {
    ctx.beginPath();
    points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fillStyle=fill;
    ctx.fill();
    if (line) { ctx.strokeStyle=line; ctx.lineWidth=1; ctx.stroke(); }
  }
  function dot(p,r,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.arc(p[0],p[1],r,0,PI*2);
    ctx.fill();
  }
  // Registration marks fade behind the text. The sun is a graphic reference,
  // not an astronomical reading or a simulated live weather feed.
  function framing(zoom,dim) {
    ctx.save();
    ctx.globalAlpha=1-.65*dim;
    const pitch=mobile?46:72;
    const gridInk=ctx.createLinearGradient(0,0,w,0);
    gridInk.addColorStop(0,'#4D656B0B');
    gridInk.addColorStop(.48,'#4D656B0D');
    gridInk.addColorStop(1,'#4D656B19');
    ctx.beginPath();
    for(let x=w/2%pitch;x<w;x+=pitch){ctx.moveTo(x,0);ctx.lineTo(x,h);}
    for(let y=h/2%pitch;y<h;y+=pitch){ctx.moveTo(0,y);ctx.lineTo(w,y);}
    ctx.strokeStyle=gridInk;
    ctx.lineWidth=1;
    ctx.stroke();
    if (!mobile) {
      for (let y=112,i=0;y<h-64;y+=13,i++) {
        ctx.fillStyle=i%5?'#4D656B3B':'#4D656B85';
        ctx.fillRect(w-25,y,i%5?4:10,1);
      }
    }
    ctx.restore();
    if (zoom>=1) return;
    ctx.save();
    ctx.globalAlpha=1-zoom;
    const portrait=mobile && h>w;
    const sunX=w*(portrait ? .735 : .82)-camX*7, sunY=h*(portrait ? .624 : .326)-camY*6;
    const size=portrait ? Math.min(.143*w,.078*h) : Math.min(.091*w,.131*h);
    ctx.translate(sunX,sunY);
    const orbit=size*1.78;
    ctx.strokeStyle='#E07A1685';
    ctx.lineWidth=.8;
    ctx.beginPath();
    ctx.arc(0,0,orbit,-PI*1.04,PI*.22);
    ctx.stroke();
    for(let i=-36;i<=7;i++){
      const a=i*PI/36, r=orbit+(i%3===0?8:3);
      stroke([[cos(a)*orbit,sin(a)*orbit],[cos(a)*r,sin(a)*r]],'#E07A1685',.8);
    }
    ctx.setLineDash([4,5]);
    stroke([[-size*3.2,0],[size*3,0]],'#4D656B55',.8);
    stroke([[0,-orbit-24],[0,orbit+30]],'#4D656B55',.8);
    ctx.setLineDash([]);
    const sunlight=ctx.createLinearGradient(0,-size,0,size);
    sunlight.addColorStop(0,'#FBBF24D9');
    sunlight.addColorStop(.55,'#FBBF2499');
    sunlight.addColorStop(1,'#FBBF2408');
    ctx.beginPath();ctx.arc(0,0,size,0,2*PI);ctx.clip();
    ctx.fillStyle=sunlight;ctx.fillRect(-size,-size,2*size,2*size);
    ctx.fillStyle='#F7F5EEAC';
    for(let y=-size*.12;y<size;y+=4)ctx.fillRect(-size,y,size*2,1+1.5*y/size);
    ctx.restore();
  }

  function foothills(portrait) {
    const datum=h*(portrait ? .723 : .518);
    const magnitude=Math.min(w*.08,h*.09);
    for(let band=0;band<3;band++){
      const edge=[];
      for(let x=0;x<=w+4;x+=4) {
        const u=12*x/w+band*.86+camX*.012*band;
        const ridge=.42*sin(2.03*u)+.19*sin(5*u)+.068*sin(19.8*u)+.035*cos(47*u);
        edge.push([x,datum+(band*.43-ridge)*magnitude]);
      }
      polygon([...edge,[w,h],[0,h]],'#0A73800B');
      stroke(edge,'#0A738036',.7);
    }
  }
  function terrain(zoom,fade) {
    const portrait=mobile && h>w;
    const radius=12-zoom*1.8, yaw=camX*.042-zoom*.16;
    const pitch=.185+zoom*.19+camY*.014;
    const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch);
    const size=portrait ? Math.min(.54*h,w*1.14) : Math.min(.86*w,1.17*h);
    const scale=size*(1+.12*zoom);
    const midX=lerp(w*(portrait ? .60 : .728),w*.54,zoom);
    const midY=lerp(h*(portrait ? .825 : .729),h*.65,zoom);
    function project(x,y,z) {
      const dx=x-3, u=dx*cy+z*sy, v=z*cy-dx*sy;
      const depth=radius+v*cp-y*sp;
      return [midX+scale*u/depth,midY-scale*(y*cp+v*sp)/depth,depth];
    }
    ctx.save();
    ctx.globalAlpha=fade;
    foothills(portrait);
    const rows=mesh.map(row=>{
      const result=[];
      for(let i=0;i<row.length;i++) {
        const p=project(...row[i]);
        if (p[0]<0) { result[0]=p; result.offset=i; }
        else result.push(p);
        if (p[0]>w) break;
      }
      return result;
    });
    // Paint far strips before near ones so ridges occlude their back sides.
    for(let j=0;j<rows.length-1;j++) {
      const front=rows[j+1], back=rows[j];
      const a=j/rows.length;
      const strength=(.14+.37*a)*(.77+.23*sin(a*13)**2);
      polygon(back.concat(front.slice().reverse()),'#F7F5EE');
      stroke(front,'rgba(10,115,128,'+strength+')',j%5 ? .8 : 1.15);
      ctx.beginPath();
      for(let k=0;k<front.length;k++) {
        const q=back[k+(front.offset||0)-(back.offset||0)];
        if (!q) continue;
        ctx.moveTo(q[0],q[1]);ctx.lineTo(front[k][0],front[k][1]);
      }
      ctx.strokeStyle='rgba(77,101,107,'+(.10+.23*a)+')';
      ctx.lineWidth=.7;
      ctx.stroke();
      if(j%7===2) {
        for(let k=4;k<front.length;k+=9) dot(front[k],1.5,'#0A738095');
        if (front.length>1) pulses.push({path:front,phase:j*.3337,speed:.000044});
      }
    }
    // The four legs use separate projected joints. Draw the back braces
    // before the heavier front truss, including the cross-arm insulators.
    const pylons=[[-7.9,12,2.7],[-3.2,7.6,3.05],[-.38,4.1,3.1],[3,0,3.88],[10,-2.5,3.9]];
    const shapes=pylons.map(([x,z,height]) => {
      const y=elevation(x,z)-.12;
      const p=(a,b,c=0)=>project(x+(a*.968+c*.25)*height,y+b*height,z+(c*.968-a*.25)*height);
      return {x,y,z,height,p,depth:p(0,0)[2]};
    });
    const arms=[[.555,.238],[.73,.208],[.891,.172]];
    for(let i=1;i<shapes.length;i++) {
      const a=shapes[i-1],b=shapes[i];
      for(const [level,len] of [...arms,[1,0]]) for(const side of (len?[-1,1]:[1])) {
        const off=side*len, drop=len ? .053 : 0;
        const path=Array.from({length:35},(_,j)=>{
          const r=j/34, height=lerp(a.height,b.height,r);
          return project(lerp(a.x,b.x,r)+off*.968*height,
            lerp(a.y,b.y,r)+(level-drop)*height-(len?2.6:1.68)*r*(1-r),
            lerp(a.z,b.z,r)-off*.25*height);
        });
        stroke(path,i<3?'#4D656B80':'#122B3099',mobile ? .68 : .93);
        if (level===.73 && side===1 || level===.555 && side===-1)
          pulses.push({path,phase:i*.237+level*2,speed:.000082,cable:true});
      }
    }
    shapes.sort((a,b)=>b.depth-a.depth);
    for (const {p,x} of shapes) {
      const main=x===3, ink=main?'#122B30':'#4D656B', brace=main?'#0A7380':'#4D656BB0';
      const weight=main?(mobile?1.28:1.85):.93;
      const tiers=[[0,.126],[.125,.105],[.235,.082],[.345,.061],[.44,.042],[.555,.031],
        [.645,.038],[.73,.035],[.81,.033],[.891,.03],[.94,.022],[1,.003]];
      for(const side of [1,-1]) {
        for(let k=1;k<tiers.length;k++) {
          const [y0,b0]=tiers[k-1],[y1,b1]=tiers[k];
          const a=p(-b0,y0,side*b0),b=p(b0,y0,side*b0),c=p(-b1,y1,side*b1),d=p(b1,y1,side*b1);
          const front=side<0;
          stroke([a,c,d,b],front?ink:brace,front?weight:weight*.57);
          stroke([a,d],front?ink:brace,weight*.5);
          stroke([c,b],front?ink:brace,weight*.5);
          if(front) {
            stroke([c,p(-b1,y1,b1)],brace,.8);
            stroke([d,p(b1,y1,b1)],brace,.8);
            if(k===1) for(const [xx,yy] of [a,b]){
              ctx.fillStyle=ink;ctx.fillRect(xx-weight*3,yy,weight*6,weight*1.9);
            }
            if(main && k<5) {
              const m=p(0,(y0+y1)/2,-(b0+b1)/2);
              stroke([p(-b0*.56,y0,-b0),m,p(b0*.56,y0,-b0)],brace,.77);
            }
          }
        }
        for(const [y,len] of arms) {
          stroke([p(0,y+.072),p(side*len,y),p(0,y)],ink,weight);
          for(let i=1;i<5;i++){
            const n=i*.2;
            stroke([p(side*len*n,y),p(side*len*(n+.1),y+.072*(.9-n)),p(side*len*(n+.2),y)],ink,weight*.48);
          }
          stroke([p(side*len,y),p(side*len,y-.053)],ink,weight*.8);
          for (let i=1;i<=5;i++){
            const v=y-.008*i;
            stroke([p(side*len-.007,v),p(side*len+.007,v)],ink,.92);
          }
          dot(p(side*len,y-.053),main?2:1,colors[3]);
        }
      }
      if (main) {
        const [tx,ty]=p(0,1);
        const u=portrait?28:50;
        stroke([[tx,ty],[tx-u*.65,ty-u*.56],[tx-u*2.4,ty-u*.56]],'#4D656BB0',.85);
        dot([tx,ty],3,colors[3]);
        ctx.fillStyle=colors[1];
        ctx.textAlign='left';
        ctx.font=(portrait?9:11)+'px monospace';
        ctx.fillText('NEM / 01',tx-u*2.4,ty-u*.56-5);
      }
    }
    ctx.restore();
    ctx.save();
    const mask=portrait?ctx.createLinearGradient(0,h*.38,0,h*.60):ctx.createLinearGradient(w*.15,0,w*.65,0);
    mask.addColorStop(0,'#F7F5EEEB');
    mask.addColorStop(.5,'#F7F5EEDC');
    mask.addColorStop(1,'#F7F5EE00');
    ctx.globalAlpha=fade;
    ctx.fillStyle=mask;ctx.fillRect(0,0,w,h);
    const bottom=ctx.createLinearGradient(0,h*.78,0,h*.95);
    bottom.addColorStop(0,'#F7F5EE00');bottom.addColorStop(1,'#F7F5EEF2');
    ctx.fillStyle=bottom;ctx.fillRect(0,h*.78,w,h*.22);
    ctx.restore();
  }
  // Constrain the horizontal projection to the matching keyboard/touch
  // column. All prices use the same scale and rise from the zero plane.
  function prisms(t,alpha) {
    if (!info || !info.periods.length || box.h<40) return;
    const {x,y,w:width,h:height}=box, count=quarters().length;
    const unit=width/count, angle=.30+.09*t+.045*camX;
    const depth=width*5, pitch=.36+.08*t+.035*camY, skew=sin(angle);
    const mid=x+width/2, base=y+.83*height, dx=(1-focus)*unit*.045;
    const max=Math.max(1,...info.prices.filter(Number.isFinite));
    const fontSize=Math.max(9,Math.min(14,unit/4.2));
    const rise=Math.max(12,Math.min(.63*height,height*.82-fontSize*3.6-8));
    const rects=[];
    function project(a,b,c) {
      const u=a-c*skew, v=a*skew+c*cos(angle);
      const k=depth/(depth+v);
      return [mid+dx+u*k,base-(b+v*pitch)*k,k];
    }
    ctx.save();
    ctx.globalAlpha=alpha;
    for(let i=-2;i<=2;i++) stroke([project(-width*.48,0,i*unit*.36),project(width*.48,0,i*unit*.36)],'#0A738052',.8);
    for(let i=0;i<count;i++) {
      const price=info.prices[i], period=info.periods[i];
      const pos=(i-(count-1)/2)*unit*.978;
      const key=notes.findIndex(el=>el.dataset.period===period);
      const featured=key<0 ? 0 : clamp(1-Math.abs(key-focus));
      const glow=pair.length ? Number(pair.includes(i) || (pair.length<2 && hover===i)) : featured;
      const anim=reduced.matches || paused ? 1 : smooth((scroll-start+h*(.5-i*.025))/(h*.3));
      const high=(price ?? 0)/max*rise*anim;
      const r=Math.min(unit*.272,height*.092);
      const corners = level => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>project(pos+a*r,level,b*r));
      stroke([project(pos,0,-unit*.72),project(pos,0,unit*.72)],'#4D656B4D',.8);
      rects.push({period,price,glow,base:corners(0),top:corners(high),anchor:project(pos,high,0),i});
    }
    rects.sort((a,b)=>a.anchor[2]-b.anchor[2]);
    for(const {top,base:b,glow,price} of rects) {
      if (price===null) continue;
      const hot=glow>.5, edge=hot?colors[3]:'#0A7380AC';
      polygon(b,hot?'#FBBF242F':'#0A738010',edge);
      for (const j of [2,1,3,0]) {
        const k=(j+1)%4;
        const paint=hot?['#FBBF246B','#E07A1652','#FBBF241A','#E07A1620']:['#0A738024','#0A73803B','#0A73800A','#0A73800A'];
        polygon([b[j],b[k],top[k],top[j]],paint[j],edge);
      }
      polygon(top,'#0A7380BA',edge);
      if (glow>0) {
        ctx.globalAlpha=alpha*glow;
        polygon(top,colors[4],colors[3]);
        ctx.globalAlpha=alpha;
      }
    }
    ctx.textAlign='center';
    for(const {period,price,anchor:[cx,cy],glow,i} of rects) {
      const tx=x+(i+.5)*unit;
      const ty=Math.max(y+fontSize,cy-Math.min(unit*.25,height*.08)-fontSize*2.2);
      const active=glow>.5 || hover===i;
      stroke([[cx,cy],[tx,ty+fontSize+4]],active?colors[3]:colors[1],.75);
      ctx.fillStyle=active?colors[2]:colors[0];
      ctx.font='bold '+(fontSize+(active?7:3))+'px monospace';
      ctx.fillText(price ?? '—',tx,ty,unit*.96);
      ctx.font=fontSize+'px monospace';
      ctx.fillStyle=active?colors[2]:colors[1];
      ctx.fillText(period,tx,ty+fontSize+3,unit*.98);
    }
    ctx.restore();
  }
  function draw(time) {
    frame=0;
    if (document.hidden) return;
    const still=reduced.matches || paused;
    if (!still) pulseClock+=Math.min(60,time-last);
    const ease=still?1:1-Math.exp(-Math.min(60,time-last || 17)/95);
    last=time;
    const approach=(a,b,eps)=>Math.abs(a-b)<eps ? b : lerp(a,b,ease);
    scroll=approach(scroll,scrollY,.2);
    camX=approach(camX,still?0:mx,.001);
    camY=approach(camY,still?0:my,.001);
    const t=updateSteps(scroll);
    focus=lerp(focus,focusTarget,ease);
    const zoom=smooth((scroll-start+.76*h)/(.79*h));
    const out=smooth((scroll-start-span)/(.55*h));
    const dim=smooth((scroll-deskTop+.83*h)/(.65*h));
    const moving=scroll!==scrollY || camX!==mx || camY!==my;
    background(pulseClock,zoom,dim,moving);
    const opacity=zoom*(1-out);
    if (opacity>.005) {
      // Keep the plot registered with its touch targets during sticky entry and exit.
      ctx.save();
      ctx.translate(0,Math.max(0,start-scrollY)+Math.min(0,start+span-scrollY));
      prisms(t,opacity);
      ctx.restore();
    }
    const blur=dim>.12?'blur(3px)':'none';
    if(canvas.style.filter!==blur) canvas.style.filter=blur;
    if(!still && (zoom<1 || moving || Math.abs(focus-focusTarget)>.001)) wake();
  }
  function wake() {
    if (!frame && !document.hidden) frame=requestAnimationFrame(draw);
  }
  addEventListener('pointermove',e => {
    if(paused || reduced.matches || e.pointerType!=='mouse' || scrollY>=deskTop-h*.18) return;
    mx=2*e.clientX/w-1;
    my=2*e.clientY/h-1;
    wake();
  },{passive:true});
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(measurePlot).observe(plot);
  addEventListener('resize',resize);
  addEventListener('load',resize,{once:true});
  addEventListener('scroll',wake,{passive:true});
  reduced.addEventListener('change',resize);
  document.addEventListener('visibilitychange',() => {
    if(document.hidden) { cancelAnimationFrame(frame); frame=0; }
    else resize();
  });
  bind();
  resize();
  connect();
})();
