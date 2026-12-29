# AGENTS.md

## Project
- Name: MeetingIQ
- Tech stack: Python 3.11, FastAPI, PostgreSQL 16, SQLAlchemy 2.0 (async) + asyncpg, Alembic, Docker Compose, python-dotenv

## Commands
- Start stack: `docker compose up --build`
- Run migrations: `docker compose exec backend alembic upgrade head`
- Create migration: `docker compose exec backend alembic revision --autogenerate -m "message"`
- Tests: none configured yet
- Lint/format: none configured yet

## Structure
- `backend/` — FastAPI server, SQLAlchemy models, Pydantic schemas, Alembic migrations, LangGraph agent stubs, WhisperX transcription stub
- `docker-compose.yml` — PostgreSQL 16 + FastAPI backend services

## Environment Requirements
- `DATABASE_URL` (asyncpg DSN)
- `OPENAI_API_KEY`
- `PORT` (default `8000`)
- Docker Desktop / Engine running for `docker compose up`
