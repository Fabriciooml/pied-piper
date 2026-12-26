# One image: FastAPI serves the API and the built frontend (ADR 0003).

# 1. Build the frontend.
FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2. Install the backend dependencies. git is needed for prometheus-component (installed from GitHub).
FROM python:3.13-slim AS deps
RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

# 3. Runtime image.
FROM python:3.13-slim
RUN useradd --create-home --uid 1000 app
WORKDIR /app
COPY --from=deps /app/backend/.venv /app/backend/.venv
COPY backend/pied_piper /app/backend/pied_piper
COPY backend/migrations /app/backend/migrations
COPY --from=web /web/dist /app/frontend/dist
ENV PATH="/app/backend/.venv/bin:$PATH"
USER app
WORKDIR /app/backend
EXPOSE 2000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:2000/api/health')"
CMD ["uvicorn", "pied_piper.main:app", "--host", "0.0.0.0", "--port", "2000"]
