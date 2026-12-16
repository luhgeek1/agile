# Разработка «Коплю — Трачу — Помогаю»

[Обзор](../README.md) · [Архитектура](architecture.md) · [Дизайн](design.md)

Выполняйте каждый блок команд из корня репозитория. Выберите один способ запуска, чтобы не занимать одинаковые порты.

## Docker Compose и PostgreSQL

Для запуска всего приложения нужен только Docker с Compose. Команда `make start` выполняет тот же запуск.

```sh
docker compose up -d --build --wait
```

| Сервис | Локальный адрес |
| --- | --- |
| Next.js | [http://127.0.0.1:5173](http://127.0.0.1:5173) |
| Проверка API | [http://127.0.0.1:8017/api/health](http://127.0.0.1:8017/api/health) |
| Swagger UI | [http://127.0.0.1:8017/api/docs](http://127.0.0.1:8017/api/docs) |
| Контракт OpenAPI | [http://127.0.0.1:8017/api/openapi.json](http://127.0.0.1:8017/api/openapi.json) |
| PostgreSQL | `127.0.0.1:54329`, база и пользователь `kopilka`, пароль `local-demo-only` |

Порты доступны только локально. Используйте один адрес в течение демонстрации. Браузер хранит разные cookie для `localhost` и `127.0.0.1`.

- `make stop` останавливает контейнеры, данные остаются в томе `kopilka_pgdata`. Для сброса своей копилки используйте настройки приложения.
- `make rebuild` заново собирает веб-приложение и API без кэша и сохраняет данные PostgreSQL.
- Для горячего обновления нужны Node.js 22.12+ и npm. Выполните `npm ci`, затем `make dev`. Make остановит контейнер `web`, запустит базу и API, затем откроет Next.js на порту 5173. После остановки Next.js команда `make start` вернёт фоновый режим.

## Запуск без Docker

Понадобятся Python 3.11+, [uv](https://docs.astral.sh/uv/) и Node.js 22.12+. В первом терминале запустите API с файловой SQLite. Перед первым запуском Alembic создаст схему.

```sh
cd backend
uv sync --frozen
DATABASE_URL=sqlite:///./kopilka.db uv run alembic upgrade head
DATABASE_URL=sqlite:///./kopilka.db uv run uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8017
```

Во втором терминале запустите клиент и откройте [приложение](http://127.0.0.1:5173).

```sh
npm ci
npm run dev
```

## Локальный API с PostgreSQL из Compose

Если контейнер `api` уже занимает порт 8017, сначала остановите его командой `docker compose stop api`. Для первой настройки скопируйте [пример переменных окружения](../backend/.env.example). Если файл `backend/.env` уже существует, проверьте в нём `DATABASE_URL` и `ALLOWED_ORIGINS`.

```sh
docker compose up -d db
test -f backend/.env || cp backend/.env.example backend/.env
cd backend
uv sync --frozen
uv run alembic upgrade head
uv run uvicorn app.main:create_app --factory --reload --host 127.0.0.1 --port 8017
```

## Сборка и адрес API

Команда `npm run build` создаёт сборку в `frontend/.next`. Запустите её через `npm run start` на порту 5173 или `npm run preview` на [4173](http://127.0.0.1:4173). Запускайте API отдельно.

| Где менять | Что учесть |
| --- | --- |
| [Прокси Next.js](../frontend/next.config.ts) | Запросы к `/api/*` идут на `http://127.0.0.1:8017`. Задайте серверную переменную `API_ORIGIN` до запуска `npm run dev` или `npm run build`. При смене адреса соберите приложение заново. |
| [Настройки API](../backend/app/core/config.py) | При смене порта клиента, например `npm run dev -- --port 5174`, добавьте `http://127.0.0.1:5174` в `ALLOWED_ORIGINS` в `backend/.env` и перезапустите локальный API. |
| [Образ клиента](../frontend/Dockerfile) | В Compose адрес API внутри сети задан аргументом сборки `API_ORIGIN=http://api:8000`. Режим `NEXT_STANDALONE=1` создаёт сервер в `frontend/.next/standalone/frontend/server.js`. В образ также копируются `public` и `.next/static`. |

## Проверки

Для общей проверки установите зависимости через `npm ci` и `(cd backend && uv sync --frozen)`, затем выполните `make check`. Команда запускает линтеры, проверку типов, модульные тесты, сборку клиента и pytest. Браузерные тесты запускаются отдельно.

### Веб-приложение

Команды из корня делегируются npm workspace `frontend`. В `npm test` входят Vitest и проверки границ между слоями.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm audit
```

### Backend

По умолчанию каждый тест использует собственную временную SQLite.

```sh
cd backend
uv sync --frozen
uv run ruff check app migrations tests
uv run ruff format --check app migrations tests
uv run pytest -q
```

Для проверки на PostgreSQL запустите сервис `db`. Тесты создают отдельные схемы со случайными именами и удаляют их после выполнения.

```sh
docker compose up -d db
cd backend
TEST_DATABASE_URL=postgresql+psycopg://kopilka:local-demo-only@127.0.0.1:54329/kopilka uv run pytest -q
```

### Браузерные сценарии

При работающих клиенте и API установите браузеры Playwright и запустите [сценарии](../frontend/e2e/).

```sh
npm exec --workspace frontend -- playwright install chromium firefox webkit
npm run test:e2e
```

Для проверки сборки на порту 4173 используйте `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 npm run test:e2e`.

Playwright создаёт отдельные демо-сессии. Сценарии охватывают операции и формы, перезагрузку, ошибки API, пустые состояния, игру и управление клавиатурой. Axe проверяет доступность основных страниц и диалога. Размеры окон и ручные проверки перечислены в [руководстве по дизайну](design.md#проверка-интерфейса).

Отчёт находится в `frontend/playwright-report/index.html`. Снимки каждого сценария лежат в его папке внутри `frontend/test-results`. Playwright очищает этот каталог перед следующим запуском. Чтобы сохранить снимки отдельно, укажите абсолютный путь в `PLAYWRIGHT_ARTIFACTS_DIR`.

## Миграции и зависимости

Перед запуском контейнера API Alembic применяет миграции. Состояние схемы можно проверить внутри работающего контейнера.

```sh
docker compose exec api alembic current
docker compose exec api alembic check
```

После изменения моделей создайте миграцию с настроенным `backend/.env`.

```sh
cd backend
uv run alembic revision --autogenerate -m "Describe the change"
```

Проверьте [созданную миграцию](../backend/migrations/) и примените её из `backend/` командой `uv run alembic upgrade head`. При изменении зависимостей Python обновите `uv.lock` и файл с хешами для контейнера.

```sh
cd backend
uv lock
uv export --frozen --no-dev --no-emit-project --output-file requirements.lock > /dev/null
```

Версии пакетов клиента фиксирует корневой `package-lock.json`. Из корня устанавливайте зависимости через `npm ci`, добавляйте новые через `npm install <пакет> --workspace frontend`.
