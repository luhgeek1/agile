# Разработка «Коплю — Трачу — Помогаю»

[К обзору проекта](../README.md) · [Frontend](../frontend/README.md) · [Backend](../backend/README.md) · [Деплой](../deploy/README.md)

Все команды начинаются в корне репозитория, если не указан другой каталог. В каждом блоке с `cd backend` используется новый терминал.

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

Сборка создаётся в `frontend/.next`. Запустите её через `npm run start` на порту 5173 или `npm run preview` на [4173](http://127.0.0.1:4173). API должен работать на порту 8017. Адрес прокси можно изменить при сборке через `API_ORIGIN`.

### Backend

По умолчанию каждый тест использует собственную временную SQLite.

```sh
cd backend
uv sync --frozen
uv run ruff check app migrations tests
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

Playwright создаёт отдельные демо-сессии. Сценарии охватывают операции и формы, перезагрузку, ошибки API, пустые состояния, игру, управление клавиатурой и ширины от 360 до 1440 пикселей. Axe проверяет доступность основных страниц и диалога. Для проверки на реальных устройствах нужен отдельный прогон.

Отчёт находится в `frontend/playwright-report/index.html`. По умолчанию скриншоты попадают в `artifacts/qa`. Задайте абсолютный путь в `PLAYWRIGHT_ARTIFACTS_DIR`, чтобы сохранить их отдельно.

## Миграции и зависимости

Перед запуском контейнера API Alembic применяет миграции. Состояние схемы можно проверить внутри работающего контейнера.

```sh
docker compose exec api alembic current
docker compose exec api alembic check
```

После изменения моделей выполните в `backend/` с настроенным `.env` следующую команду.

```sh
uv run alembic revision --autogenerate -m "Describe the change"
```

Просмотрите созданную миграцию и примените её через `uv run alembic upgrade head`. При изменении зависимостей Python обновите `uv.lock` и экспорт с хешами для контейнера в том же каталоге.

```sh
uv lock
uv export --frozen --no-dev --no-emit-project --output-file requirements.lock > /dev/null
```

Версии пакетов клиента фиксирует корневой `package-lock.json`. Устанавливайте зависимости из корня через `npm ci`.

## Данные демо

Сервер хранит SHA-256 случайного токена сессии. Браузер получает токен в cookie с `HttpOnly` и `SameSite=Strict` на 30 дней. Сессия определяет семью для каждого запроса. Для родительского кабинета сервер отдельно проверяет PIN.

В примере шесть операций, одно выполненное задание и цель «Мой первый велосипед» за 2 500 ₽. На старте в «Коплю» лежит 1 250 ₽, в «Трачу» 250 ₽, в «Помогаю» 200 ₽.

Суммы хранятся в целых копейках. Лимит одной операции или цели составляет 1 000 000 ₽, лимит отсека составляет 10 000 000 ₽. Блокировка семьи упорядочивает изменения и сброс. Условное списание и ограничения базы не дают остатку уйти в минус. Подробнее о транзакциях и происхождении архитектуры из RoboMera читайте в [описании backend](../backend/README.md).

[Демо на Vercel](https://kopilka-demo-rust.vercel.app/) и [серверная версия](https://kopilka.170.168.10.196.sslip.io/) используют один API, но браузер хранит разные сессии для этих доменов. Прогресс игры хранится локально. Перед пилотом с реальными семьями потребуется проработать авторизацию, согласия и удаление истёкших записей. Сейчас автоматической очистки таких записей нет.
