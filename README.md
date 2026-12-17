# DengMun (ដឹងមុន)

Khmer-first scam lookup. Search a phone number, bank account, link or handle; see approved community reports.

- `frontend/` Next.js 15 (App Router, TypeScript), Khmer + English, light/dark
- `backend/` FastAPI + SQLAlchemy + PostgreSQL + Alembic
- `infra/` PostgreSQL for local development

## First run

1. `cp .env.example .env`
2. Database: `docker compose -f infra/docker-compose.yml up -d`
3. Backend:
   ```
   cd backend
   python -m venv .venv
   .venv\Scripts\Activate.ps1        # Windows PowerShell   (macOS/Linux: source .venv/bin/activate)
   pip install -e ".[dev]"
   alembic revision --autogenerate -m "init"   # first time only: creates the migration from the models
   alembic upgrade head
   python scripts/create_admin.py you@example.com
   uvicorn app.main:app --reload
   ```
   Check http://localhost:8000/health and http://localhost:8000/docs
4. Frontend (new terminal):
   ```
   cd frontend
   npm install
   npm run dev
   ```
   Open http://localhost:3000 (Khmer by default). Moderator panel: http://localhost:3000/admin

Commit the generated file in `backend/alembic/versions/` to Git.

## Before public launch

- Set `ENV=production`, a long `SECRET_KEY`, `TURNSTILE_SECRET` and `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `CORS_ORIGINS` (your domain), `TRUST_PROXY=true` behind your proxy.
- Serve over HTTPS only (admin cookie is `Secure` in production).
- Fill in `NEXT_PUBLIC_POLICE_REPORT_URL`.
- Cambodian lawyer review of terms, wording and dispute process.

## Not built yet (per the analysis doc)

Share-card image (`/identifiers/{id}/card.png`, Launch phase), Telegram bot, browser extension, partner API.
# Dengmun
