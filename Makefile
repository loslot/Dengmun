# Run from the dengmun folder. Activate backend/.venv first for the backend targets.
dev-db:
	docker compose -f infra/docker-compose.yml up -d

migrate:
	cd backend && alembic upgrade head

migration:
	cd backend && alembic revision --autogenerate -m "$(m)"

dev-api:
	cd backend && uvicorn app.main:app --reload

dev-web:
	cd frontend && npm run dev

test:
	cd backend && pytest -q
