# One way to run things. Run `make help`.
.PHONY: help install db dev-api dev-web import test lint build run

help:
	@echo "make install   install backend and frontend dependencies"
	@echo "make db        start the development Postgres (Docker)"
	@echo "make dev-api   API on :2000 (auto-reload); needs make db"
	@echo "make import    run one PBH import by hand"
	@echo "make dev-web   frontend dev server on :1996 (proxies /api to :2000)"
	@echo "make test      backend (needs Docker for Postgres) and frontend tests"
	@echo "make lint      ruff + theme check (no hardcoded colors or fonts in components)"
	@echo "make build     build the frontend into frontend/dist"
	@echo "make run       build, then serve everything from the API on :2000"

install:
	cd backend && uv sync
	cd frontend && npm install

db:
	docker compose up -d

dev-api:
	cd backend && uv run uvicorn pied_piper.main:app --reload --port 2000

dev-web:
	cd frontend && npm run dev

import:
	cd backend && uv run python -m pied_piper.import_now

test:
	cd backend && uv run pytest -q
	cd frontend && npm test

lint:
	cd backend && uv run ruff check . && uv run ruff format --check .
	cd frontend && npm run lint

build:
	cd frontend && npm run build

run: build
	cd backend && uv run uvicorn pied_piper.main:app --port 2000
