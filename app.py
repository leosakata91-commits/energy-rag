from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

from engine import Library
from ingest import ROOT, db_path


@asynccontextmanager
async def lifespan(app):
    app.state.library = Library(db_path())
    yield


app = FastAPI(title='能源观察 · Energy RAG', version='1.0', lifespan=lifespan)
app.mount('/static', StaticFiles(directory=ROOT / 'web'), name='static')


class Query(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    question: str = Field(min_length=1, max_length=400)
    previous: str = Field(default='', max_length=400)
    scope: Literal['public', 'news'] = 'public'
    top_k: int = Field(default=3, ge=1, le=5)


@app.get('/')
def home():
    return FileResponse(ROOT / 'web/index.html')


@app.get('/api/info')
def info(request: Request):
    return request.app.state.library.info()


@app.post('/api/ask')
def ask(query: Query, request: Request):
    return request.app.state.library.ask(**query.model_dump())


if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host='127.0.0.1', port=8000)
