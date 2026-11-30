# Python Microservice (`packages/python-service`)

A decoupled **FastAPI** sidecar service integrated into the monorepo.

## Quick Start

From the repository root:

```bash
# 1. Create .venv and install dependencies (optional if Python packages are already installed globally)
npm run setup:python

# 2. Run the Python service standalone (http://127.0.0.1:5182)
npm run dev:python

# 3. Or run the full stack (server + client + python-service)
ENABLE_PYTHON_SERVICE=true npm run dev:orchestrator

# 4. Run Python unit tests
npm run test:python
```

## Extending This Service

1. **Add a router** in `app/routers/<feature>_router.py` with `APIRouter(prefix="/api/py/<feature>")`.
2. **Register it** in `app/main.py` via `application.include_router(...)`.
3. **Add dependencies** to `requirements.txt` and `pyproject.toml`.
4. **Access from the SvelteKit client**: Call `/api/py/<feature>/...` through the Express server proxy so authentication, CSRF, CORS, and single-origin guarantees remain intact.
