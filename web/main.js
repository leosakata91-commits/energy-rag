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

  let info = null, scope = 'public', previous = '', version = 0, controller, report = '';
  let busy = false, local = false, steps = 0;
  const isNews = () => scope === 'news';
  const enabled = () => !!info && (!isNews() || info.news > 0);
  const quarters = () => info?.periods || [];
  const range = () => quarters().length ? quarters()[0] + ' – ' + quarters().at(-1) : '—';
  const bars = () => all('#chart button');
  const samples = () => all('#samples button');
  const modes = {generated:'模型生成 · 数字已核验', extractive:'资料摘录 · 离线/回退',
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
    for (const id of ['badge','warnings','guide']) $(id).hidden = true;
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
        put('issue','尚未收录新闻。请按 README 导入表格并重启服务。');
        $('issue').hidden = false;
        put('answer','当前没有可供检索的新闻。');
      }
    } else {
      const services = [info.embeddings && '向量检索', info.llm && '模型问答'].filter(Boolean);
      put('mode', services.length ? (local ? '本机模型' : '云端已接入') + ' · ' + services.join(' + ') : '本地离线 · 混合检索');
      put('note',info.llm ? '问题与命中证据将发往已配置模型，请勿输入敏感内容。' :
        info.embeddings ? '问题与公开资料将发往已配置的向量服务，请勿输入敏感内容。' :
        info.public + ' 条公开证据 · 未指定时间时默认查询最新收录季度。');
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
    $('badge').hidden = false;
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
  async function ask(raw) {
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
    try {
      const response = await post(payload(q,context,scope,k),request.signal);
      if (!response.ok) throw Error(String(response.status));
      const data = await response.json();
      if (turn !== version) return;
      render(q,data,context);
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
  function populate() {
    const periods = quarters(), prices = info.prices;
    const max = Math.max(1,...prices.filter(Number.isFinite));
    put('total',periods.length);
    put('reports',periods.length);
    put('facts',info.public);
    put('range',range());
    put('latest',(periods.at(-1) || '最新季度') + ' 均价');
    put('price',prices.at(-1) ?? '—');
    put('runtime', !info.llm && !info.embeddings ? '本地离线' : local ? '本机模型' : '云端已接入');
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
  }
  async function connect() {
    $('retry').hidden = true;
    $('status').dataset.state = 'wait';
    put('status','连接中');
    const init = new AbortController();
    const timer = setTimeout(() => init.abort(),10000);
    try {
      if (location.protocol === 'file:') throw Error('file');
      const res = await fetch('/api/info',{cache:'no-store',signal:init.signal});
      if (!res.ok) throw Error();
      const data = await res.json();
      if (!Array.isArray(data.periods) || !data.periods.every(p => /^\d{4}Q[1-4]$/.test(p))
          || !Array.isArray(data.prices) || data.prices.length !== data.periods.length
          || !data.prices.every(p => p === null || Number.isFinite(p))
          || ![data.news,data.public].every(n => Number.isInteger(n) && n >= 0)
          || ![data.llm,data.embeddings,data.local_news_model].every(x => typeof x === 'boolean')) throw Error();
      info = data;
      local = res.headers.get('X-Model-Local') === '1' || info.local_news_model;
      populate();
      put('status','已连接');
      $('status').dataset.state = 'ok';
    } catch {
      info = null;
      put('status','未连接');
      $('status').dataset.state = 'bad';
      $('retry').hidden = location.protocol === 'file:';
      $('plot').setAttribute('aria-label','服务未连接，无法加载季度电价');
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
    if (cache && cachedView === view) {
      ctx.drawImage(cache,0,0,w,h);
    } else {
      framing();
      pulses = [];
      terrain(zoom,(1-.90*zoom)*(1-.84*dim));
      cachedView='';
      if (!moving && zoom<1 && !reduced.matches && typeof OffscreenCanvas !== 'undefined'
          && canvas.width*canvas.height <= 9000000) {
        cache ??= new OffscreenCanvas(canvas.width,canvas.height);
        cache.getContext('2d').drawImage(canvas,0,0);
        cachedView=view;
      }
    }
    if (zoom>=1) return;
    ctx.save();
    ctx.globalAlpha=(1-zoom)*.82;
    for (const {path,phase,speed} of pulses) {
      const pos=((phase+time*speed)%1)*(path.length-1),i=Math.floor(pos);
      const a=path[i], b=path[i+1];
      const x=lerp(a[0],b[0],pos-i),y=lerp(a[1],b[1],pos-i);
      if (mobile && h>w ? y>h*.53 : x>w*.46) dot([x,y],2,'#9BF6EA');
    }
    ctx.restore();
  }
  const colors = ['#2DD4BF','#8FA09B','#E7ECEA'];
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
    box = plot.getBoundingClientRect();
    box = {x:box.left,y:plot.offsetTop,w:box.width,h:box.height};
    bars().forEach(b => b.lastElementChild.textContent = w<=560 ? b.dataset.period.slice(2) : b.dataset.period);
    cache=null; cachedView='';
    mesh = grid();
    dirty = true;
    wake();
  }
  function updateSteps(y) {
    const t=clamp((y-start)/span);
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
  tabs.forEach((btn,i) => btn.onclick = () =>
    scrollTo({top:start+span*((i+.5)/3),behavior:behavior()}));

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
  function framing() {
    ctx.fillStyle='#0B0F10';
    ctx.fillRect(0,0,w,h);
    const pitch=mobile?48:76;
    ctx.beginPath();
    for(let x=w/2%pitch;x<w;x+=pitch){ctx.moveTo(x,0);ctx.lineTo(x,h);}
    for(let y=h/2%pitch;y<h;y+=pitch){ctx.moveTo(0,y);ctx.lineTo(w,y);}
    ctx.strokeStyle='#8FA09B0C';
    ctx.lineWidth=1;
    ctx.stroke();
    if (!mobile) {
      for (let y=100,i=0;y<h-48;y+=13,i++) {
        ctx.fillStyle=i%5?'#8FA09B38':'#8FA09B85';
        ctx.fillRect(w-28,y,i%5?4:10,1);
      }
    }
  }
  function terrain(zoom,fade) {
    const portrait=mobile && h>w;
    const radius=12-zoom*1.8, yaw=camX*.042-zoom*.16;
    const pitch=.185+zoom*.19+camY*.014;
    const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch);
    const size=portrait ? Math.min(.54*h,w*1.14) : Math.min(.86*w,1.17*h);
    const scale=size*(1+.12*zoom);
    const midX=lerp(w*(portrait ? .61 : .755),w*.54,zoom);
    const midY=lerp(h*(portrait ? .794 : .69),h*.65,zoom);
    function project(x,y,z) {
      const dx=x-3, u=dx*cy+z*sy, v=z*cy-dx*sy;
      const depth=radius+v*cp-y*sp;
      return [midX+scale*u/depth,midY-scale*(y*cp+v*sp)/depth,depth];
    }
    ctx.save();
    ctx.globalAlpha=fade;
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
      const strength=(.15+.52*a)*(.77+.23*sin(a*13)**2);
      polygon(back.concat(front.slice().reverse()),'#0B1112');
      stroke(front,'rgba(67,192,174,'+strength+')',j%5 ? .8 : 1.15);
      ctx.beginPath();
      for(let k=0;k<front.length;k++) {
        const q=back[k+(front.offset||0)-(back.offset||0)];
        if (!q) continue;
        ctx.moveTo(q[0],q[1]);ctx.lineTo(front[k][0],front[k][1]);
      }
      ctx.strokeStyle='rgba(100,179,164,'+(.10+.23*a)+')';
      ctx.lineWidth=.7;
      ctx.stroke();
      if(j%7===2) {
        for(let k=4;k<front.length;k+=9) dot(front[k],1.5,'#83C9BDAD');
        if (front.length>1) pulses.push({path:front,phase:j*.3337,speed:.000044});
      }
    }
    // Four-post steel lattice towers with catenary-like spans.
    const pylons=[[-5,10,3.3],[-1.3,5.5,3.6],[3,0,3.74],[9.55,-2.9,4.05]];
    const shapes=pylons.map(([x,z,height]) => {
      const y=elevation(x,z)-.13;
      const p=(a,b,c=0)=>project(x+a*height,y+b*height,z+c*height);
      return {x,y,z,height,p,depth:p(0,0)[2]};
    });
    const arms=[[.57,.22],[.74,.18],[.9,.14]];
    for(let i=1;i<shapes.length;i++) {
      const a=shapes[i-1],b=shapes[i];
      for(const [level,len] of arms) for(const side of [-1,1]) {
        const at=r=>project(lerp(a.x+side*len*a.height,b.x+side*len*b.height,r),
          lerp(a.y+(level-.05)*a.height,b.y+(level-.05)*b.height,r)-2.3*r*(1-r),
          lerp(a.z,b.z,r));
        const path=Array.from({length:31},(_,j)=>at(j/30));
        stroke(path,'#6CA69E95',.78);
        if (side===1 && level===.74) pulses.push({path,phase:i*.35,speed:.00012});
      }
    }
    shapes.sort((a,b)=>b.depth-a.depth);
    for (const {p,x} of shapes) {
      const ink=x===3?'#92D5C9':'#5F958E';
      const tiers=[[0,.123],[.18,.095],[.38,.054],[.57,.031],[.74,.04],[.9,.033],[1,.004]];
      for(const side of [-1,1]) {
        for (let k=1;k<tiers.length;k++) {
          const [y0,b0]=tiers[k-1],[y1,b1]=tiers[k];
          const a=p(-b0,y0,side*b0),b=p(b0,y0,side*b0),c=p(-b1,y1,side*b1),d=p(b1,y1,side*b1);
          stroke([a,c,d,b],ink,x===3?1.25:.8);
          stroke([a,d],ink,.7);stroke([c,b],ink,.7);
          stroke([c,p(-b1,y1,-side*b1)],ink,.7);
        }
        for(const [y,len] of arms) {
          stroke([p(0,y+.062),p(side*len,y),p(0,y)],ink,1.15);
          stroke([p(side*len,y),p(side*len,y-.05)],ink,1);
          dot(p(side*len,y-.05),x===3?1.8:1,colors[0]);
        }
      }
      if (x===3) {
        const top=p(0,1);
        dot(top,2.6,colors[0]);
        stroke([[top[0]-8,top[1]-9],[top[0]-8,top[1]-15],[top[0]+8,top[1]-15],[top[0]+8,top[1]-9]],colors[0],.85);
      }
    }
    const mask=portrait?ctx.createLinearGradient(0,h*.32,0,h*.64):ctx.createLinearGradient(w*.12,0,w*.70,0);
    mask.addColorStop(0,'#0B0F10FA');mask.addColorStop(.47,'#0B0F10CA');mask.addColorStop(1,'#0B0F1000');
    ctx.fillStyle=mask;ctx.fillRect(0,0,w,h);
    ctx.restore();
  }
  function prisms(t,alpha) {
    if (!info || !info.periods.length || box.h<45) return;
    const {x,y,w:width,h:height}=box, count=quarters().length;
    const unit=width/count, angle=.17+.11*t+.025*camX;
    const depth=unit*12, pitch=.29+.1*t, skew=sin(angle);
    const mid=x+width/2, base=y+.82*height, dx=(1-focus)*unit*.075;
    const max=Math.max(1,...info.prices.filter(Number.isFinite));
    const fontSize=Math.max(9,Math.min(13,unit/4.2));
    const topPad=fontSize*3.5+14;
    const rise=Math.max(12,Math.min(.6*height,height*.82-topPad));
    const rects=[];
    function project(a,b,c) {
      const u=a*cos(angle)-c*skew, v=a*skew+c*cos(angle);
      const k=depth/(depth+v);
      return [mid+dx+u*k,base-(b+v*pitch)*k,k];
    }
    ctx.save();
    ctx.globalAlpha=alpha;
    for(let i=-2;i<=2;i++) stroke([project(-width*.47,0,i*unit*.38),project(width*.48,0,i*unit*.38)],'#68878258',.8);
    for(let i=0;i<count;i++) {
      const price=info.prices[i], period=info.periods[i];
      const pos=(i-(count-1)/2)*unit*.9;
      const key=notes.findIndex(el=>el.dataset.period===period);
      const glow=key<0?0:clamp(1-Math.abs(key-focus));
      const anim=reduced.matches ? 1 : smooth((t+.15-i*.009)/.25);
      const high=(price ?? 0)/max*rise*anim;
      const r=Math.min(unit*.25,height*.097);
      const corners = level => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>project(pos+a*r,level,b*r));
      rects.push({period,price,glow,base:corners(0),top:corners(high),anchor:project(pos,high,0),i});
    }
    rects.sort((a,b)=>a.anchor[2]-b.anchor[2]);
    for(const {top,base:b,glow,price} of rects) {
      if (price===null) continue;
      const ink='rgba(75,217,199,'+(.43+.52*glow)+')';
      polygon(b,'#0C1C1E',ink);
      for (const j of [2,1,3,0]) {
        const k=(j+1)%4;
        polygon([b[j],b[k],top[k],top[j]],'rgba(30,180,164,'+(.045+.12*glow+(j===0 ? .09 : 0))+')',ink);
      }
      polygon(top,glow>.5?'#7EEEDC':'#296C68',ink);
    }
    ctx.textAlign='center';
    for(const {period,price,anchor:[cx,cy],glow,i} of rects){
      const tx=x+(i+.5)*unit;
      const ty=Math.max(y+fontSize,cy-Math.min(unit*.25,height*.08)-fontSize*2);
      const active=glow>.5;
      stroke([[cx,cy],[tx,ty+fontSize+4]],active?colors[0]:'#64748B',.75);
      ctx.fillStyle=active?colors[0]:colors[2];
      ctx.font='bold '+(fontSize+3)+'px monospace';
      ctx.fillText(price ?? '—',tx,ty,unit*.96);
      ctx.font=fontSize+'px monospace';
      ctx.fillStyle=active?colors[0]:'#B0C6C1';
      ctx.fillText(period,tx,ty+fontSize+2,unit*.98);
    }
    ctx.restore();
  }
  function draw(time) {
    frame=0;
    if (document.hidden) return;
    const still=reduced.matches;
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
    background(still?0:time,zoom,dim,moving);
    const opacity=zoom*(1-out);
    if (opacity>.005) prisms(t,opacity);
    const blur=dim>.12?'blur(3px)':'none';
    if(canvas.style.filter!==blur) canvas.style.filter=blur;
    if(!still && (zoom<1 || moving || Math.abs(focus-focusTarget)>.001)) wake();
  }
  function wake() {
    if (!frame && !document.hidden) frame=requestAnimationFrame(draw);
  }
  addEventListener('pointermove',e => {
    if(reduced.matches || e.pointerType!=='mouse' || scrollY>=deskTop-h*.18) return;
    mx=2*e.clientX/w-1;
    my=2*e.clientY/h-1;
    wake();
  },{passive:true});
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
