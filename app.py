from contextlib import asynccontextmanager
from typing import Literal
from urllib.parse import urlsplit

from fastapi import FastAPI, Request, Response
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

from engine import Library
from ingest import ROOT, db_path


@asynccontextmanager
async def lifespan(app):
    app.state.library = Library(db_path())
    yield


app = FastAPI(title='能源观察 · Energy RAG', version='1.1', lifespan=lifespan,
              docs_url=None, redoc_url=None)
app.mount('/static', StaticFiles(directory=ROOT / 'web'), name='static')


class Query(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    question: str = Field(min_length=1, max_length=400)
    previous: str = Field(default='', max_length=400)
    scope: Literal['public', 'news'] = 'public'
    top_k: int = Field(default=3, ge=1, le=5)


@app.get('/')
def home():
    return FileResponse(ROOT / 'web/index.html', headers={'Cache-Control': 'no-cache'})


@app.get('/api/info')
def info(request: Request, response: Response):
    lib = request.app.state.library
    # Distinguish a loopback public service from an external model without
    # exposing its URL or treating public access as private model consent.
    host = urlsplit(lib.provider.base).hostname
    response.headers['X-Model-Local'] = '1' if host in ('127.0.0.1', '::1', 'localhost') else '0'
    response.headers['Cache-Control'] = 'no-store'
    return lib.info()


@app.post('/api/ask')
def ask(query: Query, request: Request, response: Response):
    response.headers['Cache-Control'] = 'no-store'
    return request.app.state.library.ask(**query.model_dump())


@app.get('/docs', include_in_schema=False, response_class=HTMLResponse)
def docs():
    """Offline API reference. No hosted Swagger UI assets or remote fonts."""
    return """<!doctype html>
<html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>能源观察 / API 文档</title><link rel="icon" href="data:,">
<link rel="stylesheet" href="/static/style.css">
<main class="wrap api">
<a href="/">← 能源观察</a>
<h1 style="font-size:36px">API 文档</h1>
<a href="/openapi.json">OpenAPI JSON ↗</a>
<h2>GET /api/info</h2>
<p>periods 和 prices 按季度对应，均价单位为澳元/MWh，缺失值为 null。
public 和 news 为证据条数。llm、embeddings、local_news_model 分别表示对话、向量、本机新闻模型是否已配置。</p>
<a href="/api/info" target="_blank" rel="noopener noreferrer">查看当前配置 ↗</a>
<h2>POST /api/ask</h2>
<p>application/json · question 必填，去除首尾空白后 1–400 字符。
previous 默认为空，最多 400 字符。scope 选 public（默认）或 news。
top_k 为 1–5 的整数，默认 3，仅供新闻使用。多余字段会返回 422。</p>
<p>200 返回 mode（generated / extractive / insufficient）、answer、sources、warnings。
引用编号从 1 开始，对应 sources 数组顺序。配置外部模型时公开查询可能发送给该服务，请勿填写敏感内容。</p>
<form id="tryApi"><label for="payload">请求示例</label>
<textarea id="payload" rows="6" spellcheck="false">{
  "question": "2026Q2 批发电价同比变化如何？",
  "previous": "",
  "scope": "public",
  "top_k": 3
}</textarea>
<button>发送请求 ↗</button></form>
<pre id="response" aria-live="polite">等待手动发送</pre>
</main><script src="/static/main.js"></script></html>"""


if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host='127.0.0.1', port=8000)
