# ZxZ-ai-search

AI search engine built with FastAPI, LangChain, Tavily Search, DeepSeek V4, and Vue 3.

## Features

- Perplexity-style search home and dense answer page
- Tavily web search through `langchain-tavily`
- DeepSeek V4 through an OpenAI-compatible LangChain chat model
- SSE streaming answer output with cited sources
- Full traditional search result list
- Local search history
- AI-generated related questions

## Quick Start

### Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

Set these values in `backend/.env`:

```env
DEEPSEEK_API_KEY=your_deepseek_key
TAVILY_API_KEY=your_tavily_key
```

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## API

- `GET /health`
- `GET /api/search/stream?query=...`

The stream emits named SSE events:

- `search`: complete Tavily result list
- `token`: answer token delta
- `related`: 3-5 related questions
- `done`: final answer, cited sources, related questions
- `error`: user-facing error message
