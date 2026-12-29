# MeetingIQ — AI Meeting Intelligence Agent

Upload a meeting recording and get instant AI-powered insights: speaker-labeled transcript, action items, decisions, and open questions.

## Tech Stack
- **Backend**: Python 3.11, FastAPI, WhisperX, LangGraph, Groq, PostgreSQL, Docker
- **Frontend**: React 18, TypeScript, Tailwind CSS, shadcn/ui, Framer Motion, SSE

## Features
- Speaker diarization with WhisperX
- LangGraph multi-agent intelligence extraction (parallel nodes)
- Real-time SSE streaming of results as they process
- One-click markdown export

## Run locally
```bash
cp backend/.env.example backend/.env
# Add your GROQ_API_KEY and HF_TOKEN to backend/.env
docker compose up --build
cd frontend && npm install && npm run dev
```

## Deployment
- **Backend (Railway)**: Root directory `backend`, Dockerfile detected automatically. Add a PostgreSQL database and set `DATABASE_URL`, `GROQ_API_KEY`, `HF_TOKEN`, `WHISPER_MODEL=base`, `FRONTEND_URL`. Start command: `alembic upgrade head && uvicorn main:app --host 0.0.0.0 --port $PORT`.
- **Frontend (Vercel)**: Root directory `frontend`. Set `VITE_API_URL` to your Railway backend URL.
