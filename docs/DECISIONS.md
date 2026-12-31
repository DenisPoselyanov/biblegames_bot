# Bible Games — журнал архітектурних і продуктових рішень

> Актуальна специфікація: [BIBLE_GAMES_MASTER_SPECIFICATION.md](./BIBLE_GAMES_MASTER_SPECIFICATION.md).  
> Рішення нижче визначають напрям. Статус `accepted` не означає, що implementation уже завершено.

---

# ADR-000 — Одна канонічна специфікація і одна система фаз

**Дата:** 2026-08-02  
**Статус:** accepted  
**Implementation:** documentation branch `agent/unify-product-documentation`

## Контекст

У репозиторії одночасно існували:

- старий `implementation_plan.md` із Phase 1–13 `Completed`;
- `task.md` зі старою task board;
- новий `MASTER_ROADMAP.md` із новими Phase 0–13;
- окремий AI roadmap із підфазами `10.0–10.10`;
- частково застарілий README.

Це робило слово `Phase` неоднозначним і дозволяло AI-агенту випадково виконувати неактуальний план.

## Рішення

- `BIBLE_GAMES_MASTER_SPECIFICATION.md` є єдиним джерелом правди для продукту, архітектури, пріоритетів і фаз.
- Використовуються великі Phase 0–8 без окремої паралельної нумерації підфаз.
- Внутрішні workstreams, коміти та PR не створюють новий roadmap.
- Старі plans/tasks позначаються historical.
- Зміна phase order вимагає нового ADR.

## Наслідки

Позитивні:

- один порядок роботи;
- зрозумілі dependencies;
- security не губиться серед UI/AI задач;
- Codex отримує стабільний context.

Негативні:

- старі посилання на Phase numbers потребують переосмислення;
- historical documents більше не можна використовувати як active checklist.

## Rollback

Не рекомендується. Якщо документ стане занадто великим, domain annex можуть бути винесені окремо, але phase authority залишається в одному файлі.

---

# ADR-001 — Без повного monorepo rewrite на поточному етапі

**Дата:** 2026-08-01  
**Статус:** accepted

## Контекст

Раніше пропонувалася структура з окремими `apps/` і приблизно десятьма `packages/`. Для одного розробника це створює значний tooling overhead до того, як стабілізовані auth, data model і продукт.

## Рішення

- зберегти один репозиторій;
- вводити логічні domain boundaries усередині наявних `src/`, `server/`, `scripts/`;
- фізично виділяти окремий застосунок лише за наявності security/deployment причини;
- Protected Content Studio може стати окремим bundle/deployment у Phase 4;
- окремий reusable package створюється лише при реальному незалежному reuse/versioning.

## Наслідки

- менше конфігурації;
- простіші міграції;
- швидше виправлення фундаменту;
- необхідно контролювати imports і domain boundaries lint/architecture rules.

## Перегляд рішення

Новий ADR потрібен, якщо:

- з’являється окрема команда;
- потрібний незалежний deployment;
- package має декілька реальних consumers;
- current repo boundaries більше не контролюються tooling.

---

# ADR-002 — Production auth тільки fail-closed

**Дата:** 2026-08-02  
**Статус:** accepted, implementation in progress (Phase 1 WS1)

## Implementation progress (Phase 1 WS1, 2026-09-06)

- `server/config/env.ts` + `server/config/productionValidation.ts` — типізований config, production
  не стартує без `TELEGRAM_BOT_TOKEN`, при `AUTH_MODE=development`, при localhost-origin або
  `sql` без `DATABASE_URL`.
- `server/auth/telegramInitData.ts` — hardened verifier: єдиний `hash`, sorted data-check-string,
  `crypto.timingSafeEqual` з length-guard, `auth_date` freshness + clock-skew, безпечний парсинг
  `user`, типізований `AuthenticatedPrincipal`.
- `server/auth/middleware.ts` + `server/auth/socket.ts` — fail-closed HTTP і Socket.IO auth,
  `x-user-id` більше не автентифікує; `req.auth` / `socket.data.principal`. Cross-user доступ
  відхиляється порівнянням з `req.auth.userId`, не з заголовком.
- `server/auth/devIdentityProvider.ts` — explicit `AUTH_MODE=development`, неможливий у production
  (гарантовано `assertProductionConfig`), друкує попередження при старті.
- Rollback: прапорці `authV2` / `secureKahootIdentity` (default ON), break-glass
  `FEATURE_AUTHV2=false` на один реліз; legacy `server/middleware/telegramAuth.ts` поки збережено.
- Тести: `server/auth/telegramInitData.test.ts`, `server/config/productionValidation.test.ts`,
  `server/__tests__/integration/{auth,socket}.test.ts`.

## Implementation progress (Phase 1 WS2, 2026-09-06)

- `server/authz/roles.ts` — типізована таксономія `Role` / `Permission`, `ROLE_PERMISSIONS`
  (admin — superset; `questions:admin` admin-only до Phase 4 Content Studio).
- `server/authz/roleRegistry.ts` — config-sourced grants (`RBAC_ROLE_GRANTS` JSON + `RBAC_ADMIN_IDS`),
  парсинг fail-safe (невалідний JSON / невідома роль → warning, не crash, без escalation).
- `server/authz/policy.ts` — `requireRole`, `requirePermission`, `requireOwnResourceOrPermission`;
  стабільні коди `forbidden_role` / `forbidden_permission` / `forbidden_user_scope`;
  прапорець `rbacV2` (default ON), break-glass `FEATURE_RBACV2=false`.
- `server/audit/` — append-only `AuditLog` port: JSONL adapter (`.data/audit-log.jsonl`,
  `appendFileSync`), SQL adapter + таблиця `audit_log` (`server/db/schema.sql`), `redactAuditMetadata`.
  Кожна admin-мутація і кожен authz-denial → audit record (actor, action, target, result, requestId).
- `server/routes/me.ts` — self-scoped `/api/v1/me/*` (identity з `req.auth`, без `:userId`);
  legacy `/profile/:userId` тимчасово збережено (WS4 видаляє), спільна логіка в
  `server/services/profileService.ts`.
- `server/routes/questionsAdmin.ts` — auth + `requirePermission('questions:admin')` перед mount;
  production відхиляє прямі FS-записи без `QUESTION_ADMIN_FS_WRITES=true`.
- Тести: `server/authz/*.test.ts`, `server/audit/jsonlAuditLog.test.ts`,
  `server/__tests__/integration/rbac.test.ts`.
- **Ще не зроблено (наступні workstreams):** persisted role store + runtime grant/revoke API (WS3),
  server session bridge, rate limiting (WS4), видалення legacy `x-user-id` / `/profile/:userId` (WS4).

## Implementation progress (Phase 1 WS4 part 2, 2026-09-07)

- Rollout break-glass прапорці **видалено разом із fallback-гілками**: `authV2`,
  `secureKahootIdentity`, `rbacV2` (+ `authoritativeProfileV2`,
  `disableLegacyProfileWrites`, `server_streak` — див. ADR-003/006). Fail-closed
  Telegram auth, RBAC policy enforcement і server-authoritative progression —
  тепер безумовні. Break-glass window (один реліз) закрито доказами WS1–WS4pt1.
- Видалено `server/middleware/telegramAuth.ts` (legacy verifier), legacy
  `/profile/:userId` + `/stats/:userId` + `/study/answers/:userId` +
  `/telemetry/:userId` роути, whole-profile `PUT` (і `/api/v1/me/profile` PUT),
  мертвий `server/storage.ts`. `x-user-id` більше не існує як шлях автентифікації
  (лишається лише як dev-identity fixture при `AUTH_MODE=development`).
- Клієнт: прапорець `authoritative_profile` видалено; `playerRepo` / `statsRepo` /
  `studyRepo` / `telemetry` ходять лише на `/api/v1` (з локальним fallback при
  offline / no API base); `mergeProfiles` та `apiFetch` (+ `x-user-id`) видалено.
- Rate limiting (§13): in-memory fixed-window (`server/middleware/rateLimit.ts` +
  `server/lib/socketRateLimit.ts`), per principal-or-IP; окремі політики для
  auth/prefs/progression/shop/migrate/telemetry/admin і для socket
  create_room/join_room/submit_answer; `429` через стандартний error envelope із
  `Retry-After`. Single-instance — розподілений store це Phase 2/7.
- Observability (§16): `server/lib/logger.ts` (JSON-line structured logs),
  `server/lib/metrics.ts` (in-process лічильники: `auth_failed_total`,
  `authz_denied_total`, `rate_limited_total`, `idempotency_replay_total`,
  `reward_failed_total`, `server_error_total`), `GET /health/live`,
  `GET /health/ready`, `GET /metrics`, secret-free startup summary, request-id у
  socket-логах.
- Demo-роути (`/study/path`, `/dashboard`, `/leaderboard`, …) винесено в
  `server/routes/demo.ts` і монтуються лише при `config.demoRoutesEnabled`
  (`nodeEnv !== 'production'`) — у production їх фізично немає.
- Тести: `rateLimit.test.ts`, `metrics.test.ts`, integration `observability` +
  `rateLimit`; legacy auth/profile/flag тести переписано. `npm run check` green,
  146 тестів.

## Контекст

Поточний middleware вміє перевіряти Telegram `initData`, але може fallback-итися на client-supplied `x-user-id`. Strict behavior також залежить від наявності bot token.

## Рішення

Production identity визначається лише з:

- валідного Telegram `initData`; або
- серверної сесії, створеної після валідного Telegram authentication.

Заборонено використовувати як source of truth:

- `x-user-id`;
- path/query/body user ID;
- `initDataUnsafe` без server verification;
- frontend admin list.

Development fallback:

- має окремий explicit auth mode;
- не може ввімкнутися в production;
- позначається в logs/UI;
- має deterministic test identities.

## Обов’язкові implementation properties

- auth_date freshness;
- timing-safe comparison;
- typed auth context;
- HTTP і WebSocket identity;
- production config validation;
- negative integration tests;
- no insecure fallback rollback.

---

# ADR-003 — Progression, wallet і rewards є server-authoritative

**Дата:** 2026-08-02  
**Статус:** accepted, implementation in progress (Phase 1 WS3)

## Implementation progress (Phase 1 WS3, 2026-09-06)

- `server/wallet/` — immutable ledger port: `earn` / `spend` / `migration_opening` /
  `adjustment` / `reversal`; balance = `sum(amount)`, ніколи mutable integer;
  idempotent на `(sourceType, sourceId)`; no negative balance; JSON adapter
  (`.data/wallet.json`, atomic + per-file mutex) + SQL adapter (`wallet_ledger`,
  one-statement CTE insert) + `wallet_ledger` таблиця.
- `server/lib/idempotency.ts` — `IdempotencyStore` (recall/remember, TTL 24h,
  cap 5000) — command-level replay cache поверх ledger-рівневої гарантії.
- `server/progression/` — `computeCompletion(kind, boundedInput, snapshot)`:
  server рахує coins/wisdom/rank/wins/streak/achievements; client-supplied
  totals не читаються; bounds (`correctCount<=total<=100`, difficulty enum, coin
  caps). `rankMath.ts` — faithful port `advancePlayerRank`/`computeStageWisdom`
  (як `server/lib/streak.ts` для `updateStreak`); sync до Phase 2 consolidation.
- `POST /api/v1/progression/completions` — єдина Phase-1 command (`level` /
  `practice_stage` / `millionaire` / `survival`) → wallet entry + authoritative
  profile write + `ProgressionOutcome { eventId, previous, next, delta }`; стабільний
  `eventId = hash(userId, sourceId)`.
- `PATCH /api/v1/me/preferences` — whitelist (displayName, bibleTranslation,
  activeTheme∈owned, avatar∈owned). `writeProfile(mode: 'full'|'preferences')`:
  при `authoritativeProfileV2` ON legacy `PUT /profile` **вирізає** authoritative
  поля (coins, playerRank, streak, achievements, completedLevels, mastery,
  practiceTracks, wins, unlocks, themePoints); при `disableLegacyProfileWrites`
  ON → 409.
- `POST /api/v1/me/migrate` — one-time bounded: coins cap `MIGRATION_MAX_COINS`
  (default 100000), `migration_opening` wallet entry (sourceId = userId),
  `migration_records` таблиця, `auditLog` action `migration.claim`; повтор →
  recorded result, без другого credit.
- `server/db/atomicJson.ts` — `writeJsonFileAtomic` (tmp + fsync + rename) +
  `withFileMutex`; `jsonStore` переписаний з debounce на synchronous atomic write.
- Прапорці (default OFF): `authoritativeProfileV2`, `disableLegacyProfileWrites`.
  `walletLedgerV1` з §17 folded у `authoritativeProfileV2` (ADR-011 anti-sprawl).
- Тести: `server/{db,wallet,progression}/*.test.ts`, `server/lib/idempotency.test.ts`,
  `server/__tests__/integration/progression.test.ts`.
- **Ще не зроблено (WS4):** cutover React-клієнта (`PlayerContext`/`playerRepo`) на
  нові endpoints, flip прапорців ON, видалення legacy `PUT /profile` + `x-user-id`,
  Phase 1 DoD sign-off; per-game endpoints (§7.2) — Phase 2.

## Implementation progress (Phase 1 WS4 part 2, 2026-09-07)

- Прапорці `authoritativeProfileV2` / `disableLegacyProfileWrites` (server) і
  `authoritative_profile` (client) **видалено** — server-authoritative
  progression/wallet/shop/migration безумовні. `server_streak` + legacy
  `recomputeStreak`-гілка в `profileService` видалені (streak рахує
  `completionOutcome`). `writeProfile(mode)` згорнуто до `writePreferences`
  (whitelist-only). `readProfile` завжди повертає баланс із wallet ledger.
- Клієнт остаточно на `/api/v1`: `playerRepo.get/save` → `progressionRepo`
  (+ one-time `migrate`), `statsRepo` read-through `/me/stats`, `studyRepo`
  history через mastery-команду, `telemetry` → `/api/v1/me/telemetry`.
  Fallback на локальний розрахунок при offline/no API base збережено.
- Деталі rate limiting / observability / DoD sign-off — див. ADR-002 (WS4 part 2)
  і `docs/phases/PHASE_1_...md` §23.

## Implementation progress (Phase 1 WS4 part 1, 2026-09-07)

Все ще за прапорцем `authoritativeProfileV2` (server) / `authoritative_profile`
(client), обидва default OFF. Частина 2 (flip + видалення legacy + DoD) окремо.

- Закрито server-gaps, без яких flip зламав би клієнт:
  - `server/progression/practiceTracks.ts` — `applyPracticeStage()` виводить
    `stageResults` + `highestUnlockedStage` з `practice_stage` подій; unlock =
    «попередній етап пройдено». Нагороди інкрементні над попереднім best етапу.
  - `server/progression/masteryMath.ts` — порт `updateMastery`; `mastery-expert`
    при mastery == 100 (клієнтський `>= 0.99` — баг, не відтворено).
  - `server/progression/globalStats.ts` — `GlobalStats` виводиться з completion.
  - `POST /api/v1/progression/answers` — server-authoritative mastery + історія.
  - `POST /api/v1/shop/purchases` — ціна з каталогу на сервері, `spend` у ledger
    (overdraw → 409), ownership + `aesthete`, audit `shop.purchase`.
  - survival → `iron-shield` (30+), millionaire → `biblical-millionaire` (win).
- `PATCH /api/v1/me/learning-state` — `reviewSchedules` зберігається як
  **client-owned opaque blob** (сервер не рахує і не нагороджує з нього).
  Це **tracked Phase-1 DoD exception**: повна server-authority для review
  scheduling — Phase 3 (§7.4 «detailed learning model belongs to Phase 2/3»).
- Клієнт: `src/repos/progressionRepo.ts` + flag-gated repoint у `playerRepo`/
  `statsRepo`/`studyRepo`/`telemetry`; `PlayerContext` completion-методи async →
  команди; ADR-010 celebration replay guard за `eventId`; kahoot handshake
  identity. Fallback на локальний розрахунок при offline/помилці.
- Тести: `masteryMath` port-equivalence, practice-track derivation +
  incremental replay, shop (insufficient/owned/unknown/replay), answers,
  `learning-state`, `progressionRepo` (URL/headers/error mapping). 138 green.

## Контекст

Legacy frontend сам обчислює coins, rank, wisdom, streak, achievements, purchases і передає готовий профіль серверу. Навіть із правильним auth користувач може підробити payload.

## Рішення

Клієнт надсилає command/event:

- answer submitted;
- lesson completed;
- practice completed;
- purchase requested;
- challenge action.

Сервер:

- перевіряє eligibility;
- обчислює reward;
- застосовує idempotency;
- виконує transaction;
- записує audit/ledger;
- повертає authoritative result.

Заборонено приймати від клієнта trusted final values для coins, rank, streak, mastery, entitlements або leaderboard.

## Migration

Legacy local profile імпортується один раз через versioned, bounded та idempotent migration record. Він не стає безумовно довіреним production balance.

---

# ADR-004 — Published content тільки через staging, review і publication

**Дата:** 2026-08-02  
**Статус:** accepted, implementation pending Phase 4

## Контекст

Legacy scripts і admin API можуть змінювати активні JSON, а частина AI tooling генерує або ремонтує контент без єдиного lifecycle.

## Рішення

Content lifecycle:

```text
draft
→ generated
→ validated
→ ready_for_review
→ approved
→ published
→ superseded/archived
```

Правила:

- AI не публікує;
- invalid content quarantine/reject;
- `correctIndex` не fallback-иться;
- repair, review, approve, publish — різні permissioned operations;
- published revision immutable;
- зміна створює нову revision;
- publication має audit trail;
- rollback є окремою операцією.

## Content Studio

Protected Content Studio отримує RBAC і може бути фізично відокремлений від user app.

---

# ADR-005 — Safety і data integrity перед редизайном, AI та growth

**Дата:** 2026-08-02  
**Статус:** accepted

## Контекст

Попередній roadmap дозволяв переходити до design shell, Today, lessons і AI, залишаючи auth/server authority як відкладений ризик.

## Рішення

Обов’язковий порядок:

1. documentation/baseline;
2. security, auth, RBAC, server authority, CI;
3. canonical architecture/data;
4. learning product;
5. content/AI/Studio;
6. social/economy;
7. release hardening;
8. bonus.

Новий user-facing feature не може перескочити незакритий P0 лише через нижчу складність або вищу візуальну цінність.

## Виняток

Можливий лише для emergency fix або зміни, що прямо зменшує P0 risk. Причина фіксується в PR і, якщо змінює roadmap, у новому ADR.

---

# ADR-006 — Transactional production storage; JSON лише як контрольований adapter

**Дата:** 2026-08-02  
**Статус:** accepted, implementation in progress (Phase 1 WS3 — atomic JSON + wallet)

## Implementation progress (Phase 1 WS3, 2026-09-06)

- `server/db/atomicJson.ts` — mutable JSON adapters пишуть atomic (tmp + `fsync` +
  `rename`); `withFileMutex` серіалізує concurrent mutations одного файлу в межах
  процесу. `jsonStore` більше не debounce-ить.
- Новий domain contract per store: `WalletLedger`, `IdempotencyStore`,
  `MigrationStore` — по одному JSON adapter (dev) і одному SQL adapter (prod),
  без зміни contract. SQL wallet `post` — one-statement CTE (balance check +
  `on conflict do nothing`), тобто atomic без явної транзакції.
- Postgres обовʼязковий лише в production (`STORAGE_PROVIDER=sql`); JSON — dev/fixtures.

## Implementation progress (Phase 1 WS4 part 2, 2026-09-07)

- Останній client-trusted write-шлях (whole-profile `PUT`) видалено — усі
  authoritative мутації йдуть через транзакційні команди (wallet CTE / atomic
  JSON + mutex). Мертвий `server/storage.ts` (неатомарний `writeFileSync`-adapter,
  без importer'ів) видалено.
- Rate-limit і metrics store — in-memory single-instance (свідомо, Phase 1 §18
  «minimal services; Phase 2 consolidates»); distributed backend — Phase 2/7.
  **Оновлення (Phase 2 WS2 part 4):** rate-limit store винесено за інтерфейс
  `RateLimitStore` + Postgres-адаптер (`rate_limit_counters`, атомарний
  fixed-window upsert), який вмикається коли є БД; in-memory лишається дефолтом.
  Metrics store — навмисно ще in-process (cross-instance = реальний backend:
  Prometheus scrape / StatsD), відкладено до Phase 7 разом із deployment.

## Implementation progress (Phase 2 §18.2 / ADR-016, 2026-09-10)

- Progression + entitlement декомпоновано з blob-таблиць у типізовані
  `progression_state` / `achievement_grants` / `player_theme_stats` /
  `entitlements` (гібридна гранулярність — ADR-016). reward hot-path
  (`/completions`, `/answers`, `/shop/purchases`) тепер відкриває одну
  `db.transaction` з `progression_state` row-lock.
- `productionValidation.ts` більше не приймає `STORAGE_PROVIDER` ≠ `sql` у
  production — json остаточно прибрано як prod-store для profile / progression /
  economy. json-адаптери лишаються для dev / tests / import-export.

## Контекст

JSON зручний локально, але synchronous direct writes без lock/version/transaction небезпечні для production mutation.

## Рішення

- production authoritative user, economy, progress, social і content metadata зберігаються в transactional database;
- JSON може використовуватися для fixtures, import/export, static published snapshots або local development;
- будь-який mutable JSON adapter має atomic write і contract tests;
- production publication не редагує source JSON напряму через public API;
- exact database provider може змінитися без зміни domain contract.

---

# ADR-007 — User-facing AI тільки після reviewed content platform

**Дата:** 2026-08-02  
**Статус:** accepted

## Контекст

Open-ended AI chat легко реалізувати раніше, ніж безпечний content pipeline, але він створює високі theological, privacy, cost і trust risks.

## Рішення

Спочатку:

- provider abstraction;
- schemas;
- staging;
- validation;
- Scripture verification;
- review;
- publication;
- retrieval лише з approved content.

Перші user-facing AI functions мають бути вузькими:

- пояснення помилки;
- контекст уривка;
- простіше пояснення терміна;
- коротке повторення.

Вони мають citations, AI label, feedback, limits і deterministic fallback.

---

# ADR-008 — `completed` потребує evidence

**Дата:** 2026-08-02  
**Статус:** accepted

## Рішення

Phase/feature не позначається `completed`, якщо є лише:

- створені файли;
- UI screen;
- успішний frontend build;
- mock endpoint;
- local happy path;
- документація без implementation.

Потрібні acceptance criteria, tests, migration, rollback, security/data review, documentation sync і список відомих обмежень відповідно до глобального Definition of Done.

---

# ADR-009 — Ребрендинг на тему «Світло» і semantic theme system

**Дата:** 2026-08-02  
**Статус:** accepted, implementation pending Phase 3  
**Деталі:** [`PHASE_3_REBRANDING_AND_THEME_SYSTEM.md`](./PHASE_3_REBRANDING_AND_THEME_SYSTEM.md), [`DESIGN_RULES.md`](./DESIGN_RULES.md)

## Контекст

Поточний код використовує темну тему `classic` як default і ранню модель косметичних themes. Власник продукту затвердив новий візуальний напрям за наданими референсами: теплий світлий фон, deep navy, restrained gold, serif display typography, м’які картки, багато повітря та стримані духовні ілюстрації.

Потрібно уникнути двох помилок:

- механічно скопіювати окремі кнопки, navigation або screen structure з референсів;
- створити один жорстко захардкоджений світлий дизайн, який неможливо розширити майбутніми темами.

## Рішення

- канонічний напрям бренду: **premium spiritual minimalism**;
- базова тема: `Світло` зі stable ID `light`;
- `Світло` є безкоштовною, always-available і default theme;
- основний canvas — warm ivory;
- primary functional color — deep navy;
- muted gold — spiritual/progress accent, а не універсальний CTA;
- Cormorant Garamond використовується для display hierarchy, Source Sans 3 — для UI;
- референси визначають visual language, але не product IA;
- усі компоненти переходять на semantic tokens;
- legacy CSS variables тимчасово мапляться на нові aliases;
- current `classic` і вибір existing users зберігаються під час migration;
- future themes не можуть змінювати layout, behavior, accessibility, rewards або difficulty;
- default theme architecture реалізується в Phase 3;
- catalog, prices, wallet purchases та entitlements додаткових themes реалізуються в Phase 6.

## Alternatives considered

### Залишити `classic` основною

Відхилено: не відповідає затвердженому світлому продуктового відчуттю.

### Зробити лише один світлий hardcoded UI

Відхилено: блокує theme economy і створює дублювання стилів.

### Копіювати референсні екрани один в один

Відхилено: референси можуть суперечити поточним routes, learning architecture і функціоналу.

### Одразу реалізувати багато платних themes у Phase 3

Відхилено: Phase 3 має довести contract на default theme; economy й entitlements належать Phase 6.

## Наслідки

Позитивні:

- одна впізнавана ідентичність;
- кращий mobile UX;
- системна підтримка майбутніх themes;
- менше hardcoded colors;
- чітка межа між дизайном і economy;
- accessibility baseline.

Ризики:

- migration великої кількості legacy styles;
- FOUC при неправильному fallback;
- regression existing themes;
- надмірне використання gold або imagery;
- bundle growth від theme assets.

## Обов’язкові gates

- token migration plan;
- visual regression;
- accessibility audit;
- Telegram Android/iOS review;
- existing theme preservation;
- invalid theme fallback;
- no FOUC;
- feature flag і rollback;
- owner final visual review.

## Rollback

Під час rollout old renderer і `classic` залишаються доступними за feature flag. Rollback не може скидати purchased themes, profile settings, progress або wallet data.

---

# ADR-010 — Одна канонічна motion-система з authoritative celebrations

**Дата:** 2026-08-02  
**Статус:** accepted, implementation distributed across Phase 1–7  
**Деталі:** [`MOTION_SYSTEM.md`](./MOTION_SYSTEM.md)

## Контекст

Проєкт уже має `framer-motion`, shared variants, MotionSheet і MotionDialog, але без повного contract майбутні екрани можуть отримати різні easing, надмірні celebrations, duplicate animation після reconnect або оптимістичну анімацію непідтвердженої нагороди.

## Рішення

- motion Bible Games має характер calm premium SaaS interaction design;
- `MOTION_SYSTEM.md` є єдиним domain source of truth;
- зберігається один animation package;
- routine motion стриманий, major celebration дозволена лише для рідкісної важливої події;
- final reward/purchase/competitive motion запускається лише authoritative event;
- stable event ID запобігає replay;
- reduced/minimal motion обов’язковий;
- themes можуть змінювати decorative palette, але не semantics і critical behavior;
- Phase 1–2 створюють event foundation, Phase 3 — core motion, Phase 5 — social/multiplayer, Phase 6 — economy/shop, Phase 7 — release hardening.

## Наслідки

Позитивні:

- один motion language;
- premium відчуття без arcade noise;
- менший ризик duplicate celebration і fake success;
- accessibility та performance перевіряються системно.

Негативні:

- implementation розподілена між фазами;
- потрібні visual fixtures і authoritative event contracts;
- частину legacy inline motion доведеться мігрувати.

## Rollback

Visual motion може бути feature-flagged або reduced до opacity-only, але rollback не може повертати client-authoritative rewards, дублювання events або відсутність reduced-motion support.

---

# ADR-011 — RBAC у Phase 1 config-sourced, store-backed пізніше

**Дата:** 2026-09-06
**Статус:** accepted, implementation in progress (Phase 1 WS2)

## Контекст

Phase 1 §6 вимагає server-side ролі, permissions, policy middleware і audit log.
Persisted role store, runtime grant/revoke API і legacy-profile migration належать
WS3 (який володіє розширенням storage contract). WS2 потрібна лише authority-межа,
не повний CRUD ролей.

## Рішення

- У Phase 1 ролі призначаються **лише через конфіг**: `RBAC_ROLE_GRANTS` (JSON
  `{"<userId>":["admin",...]}`) + `RBAC_ADMIN_IDS` (shortcut). Парситься один раз
  у `loadConfig` у типізований `RoleRegistry`.
- Frontend `VITE_ADMIN_IDS` ніколи не є authority (лише UX-приховування меню).
- Permissions виводяться з ролей (`ROLE_PERMISSIONS`); `questions:admin` — тільки
  для `admin` до появи Phase 4 Content Studio (ADR-004).
- Audit log **персиститься вже зараз** (append-only JSONL / SQL), бо Phase 1
  Definition of Done вимагає queryable audit records.
- Runtime grant/revoke API + persisted role store — WS3.

## Наслідки

- Немає міграції БД у WS2; зміна ролі = деплой конфігу (прийнятно для одного власника).
- Парсинг fail-safe: зламаний `RBAC_ROLE_GRANTS` → warning + нуль grants, ніколи
  не crash і ніколи не privilege escalation.

## Rollback

`FEATURE_RBACV2=false` на один реліз — policy middleware вироджується до
«authenticated достатньо» (поведінка WS1). Auth при цьому залишається обов'язковим.

## Update (Phase 1 WS4 part 2, 2026-09-07)

Break-glass window закрито: `FEATURE_RBACV2` і його fallback-гілка видалені —
policy enforcement безумовний. Config-sourced grants (`RBAC_ROLE_GRANTS` /
`RBAC_ADMIN_IDS`) без змін; persisted role store + runtime grant/revoke — Phase 2.

## Update (Phase 2 WS2 part 3, 2026-09-08) — handoff closed

Persisted role store + runtime grant/revoke landed:

- `user_roles` (provenance + `revoked_at`) — WS2 part 2; `RoleRepository` +
  contract tests.
- `server/authz/roleResolver.ts` — `RoleResolver` is the single async seam.
  `attachPrincipalRoles` middleware resolves роль+permissions на `req.authz`
  одразу після `requireAuthenticated`; `policy.ts` / `routes/me.ts` — синхронні
  читачі. `createPersistedRoleResolver` читає `user_roles` і **юнить** config
  grants як **un-revokable floor** (short-TTL per-user cache + `invalidate` при
  зміні; збій читання store → деградація до floor, ніколи не 500 і не
  escalation). Без БД → `createConfigRoleResolver` (стара поведінка).
- `server/authz/roleService.ts` + `server/routes/adminRoles.ts` —
  `GET/POST/DELETE /api/v1/admin/roles/:userId`, `admin`-only, mount лише коли
  підключено persisted identity store. Audit `rbac.role_granted` / `_revoked`,
  guard проти self-revoke власної `admin`-ролі; `grant` **і** `revoke` вимагають
  наявного `users`-рядка (404 `user_not_found` інакше). Контракт —
  `contracts/api/admin.ts`.
- `server/authz/principalIdentity.ts` — `attachPersistedIdentity` у authed-
  ланцюгу (спека §11 `IdentityService.resolveTelegramUser`): на першому запиті
  кожен автентифікований principal upsert-иться у `users` + `external_identities`
  (per-process «seen»-кеш, TTL 1h; збій запису best-effort, лог + пропуск). Без
  цього кроку `users` у проді порожня і будь-який runtime grant → 404. Монтується
  лише разом з persisted identity store.
- `RBAC_ADMIN_IDS` тепер bootstrap floor для першого admin, який далі роздає
  ролі через API. Зняти config-floored роль = правка конфігу.
- Cross-instance: `RoleResolver.invalidate()` — process-local. На інстансі, що
  зробив зміну, вона видима одразу; інші сходяться за TTL резолвера — `ttlMs`
  (30s) для plain-users, коротший `privilegedTtlMs` (5s) для principal з будь-
  якою elevated-роллю, щоб revoke розповсюджувався швидко. Справжня cross-
  instance інвалідизація (pg `LISTEN/NOTIFY` або спільний кеш) — Phase 7 разом
  із deployment topology.

Rollback: без `AppDeps.database` резолвер повертається до config-only, а
admin-роут (і identity-upsert крок) просто не монтуються — request path не має
break-glass прапорця, enforcement лишається безумовним.

## Update (Phase 2 WS2 part 4, 2026-09-08) — shared rate-limit store

Закриває Phase 1 §13 single-instance handoff:

- `server/middleware/rateLimitStore.ts` — інтерфейс `RateLimitStore` +
  `createMemoryRateLimitStore` (стара `Map`-логіка, дефолт).
- `server/infrastructure/database/repositories/rateLimitStore.ts` —
  Postgres-адаптер: один атомарний `INSERT … ON CONFLICT DO UPDATE` на hit,
  вікно котиться в `CASE` (race-free між інстансами). Таблиця
  `rate_limit_counters` (міграція `0002`), прибирання застарілих рядків — WS5
  pg-boss job.
- `rateLimit.ts` / `socketRateLimit.ts` тепер async; `hitLimit` **fail-open**
  при збої store (+ `rate_limit_store_error_total`) — лімітер не має класти
  request path. `createApp` бере SQL-store коли є `deps.database`;
  `configureRateLimitStore` ставить його на module-singleton, `resetRateLimits`
  повертає свіжий in-memory (ізоляція тестів).
- Metrics store — свідомо ще in-process (Phase 7, з deployment). Прапорець
  `legacyStoreReadOnly` — це WS5 cutover, не тут.

---

# ADR-013 — Zod як єдина runtime-schema для всіх меж, `contracts/` як source of truth

**Дата:** 2026-09-07
**Статус:** accepted, implementation in progress (Phase 2 WS1)

## Контекст

Phase 2 §8 вимагає один runtime-validation підхід для HTTP, Socket.IO, imports і
tests; §7 — versioned canonical schemas; §25 забороняє ділитися frontend-типами як
неперевіреними server-контрактами. `OPEN_SOURCE_REFERENCE_ARCHITECTURE.md` §4.2
призначає Zod на Phase 1–2. У Phase 1 Zod фактично не вводився (валідація —
ad-hoc `String(x ?? '')` + `sanitize*`).

## Рішення

- Runtime-схема — **Zod 3.x** (пряма залежність). Альтернативи (Valibot, TypeBox,
  ручний JSON Schema) відхилені: Zod уже у транзитивному дереві, найбільша
  екосистема, `z.infer` покриває вимогу «типи походять зі схеми».
- Канонічні контракти живуть у top-level **`contracts/`** — не в `src/`, не в
  `server/`. Компілюється в обидва бандли; `@contracts` alias. Правила — у
  `contracts/README.md`: жодних імпортів окрім `zod` і сусідніх модулів;
  `CONTRACT_VERSION` (semver) б'ється лише на breaking change шіпнутого контракту;
  критичні значення відхиляються, не коерсяться.
- `validateBody(schema, code?)` middleware парсить `req.body`, замінює на
  типізоване значення, на помилку кидає `400 AppError` з `fieldErrors` і стабільним
  per-surface кодом (`invalid_completion`, …).
- Error envelope (§7.5): `AppError` отримав `messageKey` / `fieldErrors` /
  `retryable`; `errorHandler` емітить новий envelope + legacy `fields` (вікно
  cutover) + мапить `ZodError` → envelope.
- Parity-тести пінять `contracts` enums до `src/types` (`DIFFICULTIES`) і
  `server/authz/roles.ts` (`ROLES`) поки клієнт і RBAC не перейдуть на `@contracts`
  (Phase 3 / WS2).
- Architecture-тести (§21): `contracts/` purity + cycle-freedom; `src/ ↛ server/`;
  `server/domains/ ↛ express/socket.io/react`; composition будується без порту.

## Не входить у WS1

Повний OpenAPI-ген, generation з `contracts` у OpenAPI/клієнт SDK, dependency-cruiser
(full-repo cycles + `services ↛ express`), перехід `server/authz` і React-клієнта на
`@contracts`. Прапорець `generatedContracts` зарезервований.

## Rollback

`validateBody` можна зняти з роуту точково (повертає ad-hoc парсинг Phase 1); envelope
залишається сумісним, бо `fields` емітиться далі. `contracts/` не має рантайм-побічних
ефектів окрім валідації.

---

# ADR-012 — ORM і міграційний фреймворк (Drizzle)

**Дата:** 2026-09-07
**Статус:** accepted (spike підтвердив 2026-09-07 — `spike/drizzle/FINDINGS.md`),
implementation у Phase 2 WS2

## Контекст

Phase 2 §9 вимагає визначені core-таблиці з міграціями; §10 — repository-інтерфейси
з contract-тестами; §18.1 — міграційний фреймворк з журналом/checksum/ordered IDs/
staging rehearsal. Поточний стан (Phase 1): сирий `pg` Pool
(`server/db/pgPool.ts`) + рукописний `server/db/schema.sql` + JSON-адаптери, без
міграційного журналу. `OPEN_SOURCE_REFERENCE_ARCHITECTURE.md` §3 і owner
попередньо затвердили Drizzle + Drizzle Kit 2026-09-07.

## Рішення

- **ORM — `drizzle-orm` 0.44.x** (пряма `dependencies`), адаптер
  `drizzle-orm/node-postgres` поверх наявного `pg.Pool` — lazy-import і
  `isDatabaseConfigured()` gate не чіпаються, raw SQL і Drizzle ділять один пул,
  адопція таблиць інкрементальна.
- **Міграції — `drizzle-kit` 0.31.x** (`devDependencies`). `drizzle-kit generate`
  дає ordered IDs + `meta/_journal.json` (журнал v7) + checksummed snapshot
  offline, без конекшена. Покриває 7/9 властивостей §18.1; backup/restore і
  forward-fix для незворотних змін — це runbook (WS5 deploy doc), не інструмент.
  `push` — лише dev; staging/prod — тільки `migrate`.
- **Контракти проти ORM-типів (§25):** `@contracts` (Zod) лишається єдиним
  джерелом для кожної process/network межі. Drizzle `InferSelectModel` — це
  *storage*-типи, внутрішні для `server/infrastructure/`. Repository — шов
  маппінгу; `jsonb`-колонка з контрактним типом декларується
  `.$type<TheContract>()` **і** `schema.parse()`-иться на читанні (DB — trust
  boundary, §8). `drizzle-zod` — лише для внутрішніх insert-guard, ніколи не
  реекспортується з `contracts/` (додати lint-правило у WS2).
- **Transaction** — `db.transaction(async (tx) => …)`; `tx` кладеться у вже
  зарезервований `ServiceContext.tx` (`server/domains/shared/context.ts`).
  Repo без `tx` читає на пулі.
- Схема — по-доменні файли у `server/infrastructure/database/`, реекспорт у барел;
  `drizzle.config.ts` у корені → `server/migrations/`.

## Alternatives

Prisma (важчий рантайм, окремий engine, гірша ESM/edge історія), Kysely (лише
query-builder, без міграцій — довелося б додавати окремий інструмент), сирий `pg`
далі (не задовольняє §10/§18.1). TypeORM/Sequelize — legacy-стиль, decorator-heavy.

## Наслідки

- `server/db/sqlStore.ts` + `schema.sql` поступово замінюються repository-адаптерами;
  перша міграція адоптує наявні `wallet_ledger` / `migration_records` (DDL
  Drizzle — колонка-в-колонку з `schema.sql`, спайк перевірив), без data-move.
- JSON-адаптери лишаються для fixtures/dev, проходять ті ж read-контракти;
  production-writes через них не емулюють транзакції (§10).
- Новий прапорець `legacyStoreReadOnly` для cutover.

## Migration / security impact

Міграції транзакційні (PG DDL), journal-guarded rerun — no-op. Жодних секретів у
`drizzle.config.ts` — URL з типізованого env (§19). RBAC переїжджає з config у
`user_roles` з provenance (закриває handoff ADR-011).

## Rollback

Drizzle обгортає наявний Pool — роут/домен можна лишити на `sqlStore`/raw SQL
точково. `drizzle-kit` не потрібен у рантаймі (тільки dev/CI/deploy). Якщо ORM
не влаштує — repository-інтерфейси (§10) вже ізолюють виклики, адаптер міняється
без зміни доменів.

## Spike

`spike/drizzle/` — schema-зріз, `contract-bridge.ts` (композиція типів),
`repositories.ts` (інтерфейси + Drizzle-адаптер + in-memory peer),
`0000_clammy_owl.sql` (згенерована міграція). Видаляється / складається в
`server/infrastructure/database/` коли WS2 пише справжній шар.

---

# ADR-014 — Background job queue

**Дата:** 2026-09-07 (proposed) → 2026-09-09 (accepted, Phase 2 WS5 part 1)
**Статус:** accepted. Абстракція + in-memory адаптер — WS5 part 1 (готово).
Durable Postgres/pg-boss адаптер — **відкладено** (part 1b, fast-follow): спайк
2026-09-09 показав, що `pg-boss@12` `boss.start()` зависає під pglite (навіть із
`fromPglite` і `supervise:false`), тож контракт-тест потребує справжнього
Postgres у CI — окрема інфраструктурна робота. In-memory адаптер повністю
покриває §17 як default; durability — не нумерований acceptance-критерій.

## Контекст

Phase 2 §17 вимагає job-абстракцію для: content import/indexing, майбутньої AI-
генерації, створення publication-снапшотів, telemetry-агрегації, cleanup/expiry,
пізніше — email/notifications. Job-контракт: ID, type, status, attempts,
created/started/completed time, error, checkpoint, idempotency. Довгі задачі не
можна тримати всередині HTTP-запиту. Owner попередньо затвердив pg-boss
2026-09-07, щоб не вводити Redis заради jobs (ref-arch §3.10) — черга живе в тому
самому Postgres, що й решта даних (ADR-012).

## Рішення

- **Доменна абстракція `JobQueue`** (`server/domains/jobs/`) — чиста, без `pg`/
  Express/Socket.IO. `register(type, {handler, maxAttempts, everyMs})`,
  `enqueue(type, payload, {idempotencyKey, maxAttempts, delayMs})`, `start()`,
  `stop(graceMs)`, `stats()`. `JobRecord` несе всі поля §17. `JobContext` дає
  `checkpoint(patch)` (retry бачить попередній checkpoint) і `AbortSignal`
  (`stop()` сигналить хендлерам).
- **`server/domains/jobs/catalog.ts`** — реєстр відомих типів + Zod-схема payload
  на кожен: невалідний `enqueue` падає на межі, не всередині хендлера.
- **In-memory адаптер** (`inMemoryQueue.ts`) — default і єдиний варіант без БД.
  Poll-loop після `start()`, capped-exponential backoff, dead-letter після
  `maxAttempts`. Не переживає рестарт. Тестовий хук `runDue()` обходить таймер.
- **Postgres/pg-boss адаптер** (`server/infrastructure/jobs/`, WS5 part 1b —
  відкладено) — durable-варіант за `JOB_QUEUE_DRIVER=postgres`. pg-boss керує
  власною схемою (`pgboss.*`) через `boss.start()` — поза міграційним
  фреймворком §18.1 (документований кордон); checkpoint — окрема drizzle-таблиця
  `job_checkpoints`. Поки не готовий — `createJobQueue` падає назад на in-memory
  з гучним warn (`jobs.driver_unavailable`), а production-gate вимагає
  `DATABASE_URL` за `JOB_QUEUE_DRIVER=postgres`.
- **Окремий worker-процес** (`server/worker.ts`, §19) — не біндить порт, окремо
  рестартиться, `JOB_SCHEDULES_ENABLED=true` тільки в ньому (розклади мають
  крутитись рівно в одному місці). API-процес може лише `enqueue`.
- **Перші хендлери — три retention-sweep-и** (§17 cleanup/expiry), кожен —
  один bounded `DELETE`: `rate_limit_counters` (застарілі вікна),
  `idempotency_keys` (SQL-стор ніколи не чистив — тільки JSON), `telemetry_events`
  (необмежений append). Розклад — раз на 6 год.
- **Метрики** — `jobs_enqueued_total` / `_started_total` / `_completed_total` /
  `_retried_total` / `_failed_total`, лейбл `{type}` (low-cardinality).

## Alternatives

BullMQ / bee-queue (потрібен Redis — зайва інфра для одного VPS), Agenda (MongoDB),
graphile-worker (близький аналог pg-boss, менша спільнота), «просто `setInterval`
в API-процесі» (не durable, дублюється при кількох інстансах, змішує
відповідальності — §19).

## Наслідки

- Нова змінна env: `JOB_QUEUE_DRIVER` (`memory`|`postgres`, default `memory`),
  `JOB_SCHEDULES_ENABLED` (default off). Production-gate: `postgres` вимагає
  `DATABASE_URL`.
- Новий npm-скрипт `worker` / `worker:dev` (root + `server/`).
- pg-boss потрапить у `dependencies` у part 1b (v12: deps `cron-parser`,
  `serialize-error` + bump `pg` 8.21→8.23 — lockfile-діф чистий ~80 рядків,
  перевірено 2026-09-09); поки не додано.
- `content/snapshot.ts` `buildSnapshot` став хендлером типу `content.snapshot`
  (WS5 part 2) — пише через `ObjectStore` (ADR-015).

## Rollback

`JobQueue`-інтерфейс ізолює виклики: адаптер міняється без зміни продюсерів.
Прибрати worker з deploy → sweep-и просто не крутяться (застарілі рядки
нешкідливі, наступний hit їх перезаписує). Жодних незворотних змін даних.

---

# ADR-015 — Object storage: filesystem default, hand-rolled SigV4 для S3

**Дата:** 2026-09-09
**Статус:** accepted, implementation у Phase 2 WS5 part 2.

## Контекст

Phase 2 §19 і ref-arch §3.6 вимагають S3-сумісний адаптер об'єктного сховища для
**виходів**: published-content снапшоти (§14), пізніше export-бандли, сирі
AI-артефакти (Phase 4), медіа. §19 також: «single VPS may host multiple
processes» і «secrets are not bundled into Vite». Наявний стан — лише JSON-файли
на диску через `atomicJson`.

## Рішення

- **Доменний інтерфейс `ObjectStore`** (`server/domains/storage/objectStore.ts`)
  — `put` / `get` / `head` / `delete` / `list(prefix)`. Чистий, без `fs`/мережі.
  Ключі — `/`-розділені, без `.`/`..`/провідного слешу (`assertValidObjectKey`).
- **`filesystem` адаптер — default** (`server/infrastructure/storage/`). Один
  файл на ключ + `<key>.meta` сайдкар (content-type, metadata, sha-256 etag).
  Атомарний запис (temp + `rename`, як JSON-стори — ADR-006). Це домівка
  снапшотів на одному VPS. Корінь — `OBJECT_STORAGE_DIR` (default
  `server/.data/objects`, у `.gitignore`).
- **`s3` адаптер — шлях масштабування**. `OBJECT_STORAGE_DRIVER=s3` +
  `S3_ENDPOINT`/`S3_BUCKET`/`S3_REGION`/`S3_ACCESS_KEY_ID`/`S3_SECRET_ACCESS_KEY`
  (+ опц. `S3_KEY_PREFIX`). Говорить S3 REST через `fetch` + **власний SigV4**
  (`sigv4.ts`, ~110 рядків, звірено з AWS `aws4_testsuite` векторами) — **без
  `aws-sdk`** (важкий, ~20 МБ transitively, для 4 операцій — надмір). Path-style
  адресація за замовч. (MinIO/R2/B2 усі приймають). Секрети — тільки в
  server-only `env.ts`, ніколи не в клієнтський бандл.
- **`memory` адаптер** — тести. Усі три проходять спільний `objectStoreContract`.
- **Не в БД, не source of truth** (§25): снапшот регенерується з канонічного
  стору; `content.snapshot`-джоб пише `snapshots/<setId>/<contentHash>.json` +
  `latest.json`.

## Alternatives

`@aws-sdk/client-s3` (важкий, ESM-проблеми, 50+ transitive), `minio` client
(теж чималий, тільки MinIO/AWS), `aws4fetch` (крихітний, але зайва залежність
там, де 110 рядків signing вистачає і повністю тестуються). Тримати снапшоти в
Postgres BYTEA — змішує output зі стором, роздуває БД.

## Наслідки

- env: `OBJECT_STORAGE_DRIVER` (`filesystem`|`s3`), `OBJECT_STORAGE_DIR`,
  `S3_*`. Неповна S3-конфігурація → warn + fallback на `filesystem`.
- `.gitignore` += `server/.data/objects/`.
- S3-адаптер **не** покритий інтеграційним тестом проти живого MinIO у CI —
  signing протестовано юніт-векторами; live-lane — ручний / майбутній.

## Rollback

`ObjectStore`-інтерфейс ізолює: драйвер міняється конфігом без зміни продюсерів.
`filesystem` не має зовнішніх залежностей. Снапшоти — виходи, їх втрата
безпечна (регенеруються джобом).

---

# ADR-016 — Декомпозиція progression: типізовані скалярні колонки + jsonb-суббеги одного домену

**Дата:** 2026-09-10
**Статус:** accepted, implementation у Phase 2 (гілка `phase-2/progression-decomposition`).

## Контекст

Phase 2 §26.1 лишає 3 пункти DoD (#6/#7/#9) відкритими: progression і entitlement
досі живуть як нетипізовані поля у blob-таблицях `player_profiles.payload` /
`player_stats.payload`, а `STORAGE_PROVIDER=json` досі production-capable для них.
Spike (`spike/drizzle/FINDINGS.md` §6) свідомо лишив відкритим питання
гранулярності: «snapshot-as-jsonb vs повністю декомпоновані колонки — WS2 обирає
per-domain».

`player_profiles.payload` ділиться на дві популяції:

- **Скаляри**, що ганяють ранг / streak / celebration / крос-доменні читання:
  `playerRank.{tier,plaque,wisdomPoints,unlockedTier}`, `streakDays`,
  `lastActiveAt`, `millionaireWins`, `millionaireMaxLevel`, `survivalHighScore`.
- **Колекції**, які reward-движок (`server/progression/completionOutcome.ts`)
  читає й пише **тільки цілком**: `completedLevels[]`, `themePoints{}`,
  `practiceTracks[]` (з вкладеними `stageResults[]`), `studyMastery{}`.

## Рішення

**Гібрид.** Типізована таблиця `progression_state` (один рядок на користувача,
FK → `users`, лочиться `SELECT … FOR UPDATE` у reward hot-path):

- 9 **типізованих скалярних колонок** — індексовні (лідерборди Phase 5,
  сегментація «streak ≥ N», overlay читання).
- 4 **`jsonb`-суббеги одного домену** — `computeCompletion` вже бере in-memory
  `ProgressionSnapshot`, клонує колекції, повертає повний `next`; жодному
  споживачу Phase 2/3 не потрібен рядково-адресовний вигляд одного
  `completedLevel`. Кожен беж несе `schema_version` (через рядковий), тож пізніша
  фаза може нормалізувати окремий беж власною міграцією.
- `mapSnapshot.ts` — єдине місце, що зчіплює storage-форму з формою рушія.

**Achievements** → окрема таблиця `achievement_grants` (рядок на досягнення, з
provenance, ідемпотентно на `(user_id, achievement_id)`) замість масиву
`achievements[]` у blob.

**Entitlements** → повністю реляційна, greenfield-таблиця `entitlements` за формою
Phase 6 §7.1 + патерн provenance з `user_roles` (`granted_by`/`granted_at`/
`revoked_at`/`revoked_by`, частковий unique-індекс живого продукту). Замінює масиви
`unlockedThemes` / `unlockedAvatars`.

**`player_stats`** (`GlobalStats` blob) → `player_theme_stats`, рядок на
`(user_id, theme_id)`.

Cutover — той самий патерн, що ADR-012/§18.2 preferences: dual-write (typed +
`legacyBlobMirror`) → verify → `LEGACY_PROGRESSION_READONLY=true` → прибрати
legacy write-path. Новий флаг **окремий** від `LEGACY_STORE_READONLY`, щоб кожен
cutover мав власне rollout-свідчення.

## Alternatives

- **(a) Повна нормалізація** кожної колекції в дочірні таблиці — найчистіша
  модель, але великий surface, репозиторій має дифати масиви в per-row
  upsert/delete на кожен hot-path-запис (нова домівка для lost-update-багів),
  жодного споживача Phase 2/3.
- **(c) Snapshot-as-jsonb** — один рядок `progression_state` з усім
  `ProgressionSnapshot` як єдиний `jsonb` + `schema_version`. Найменша зміна, але
  відтворює blob на домен нижче, дає DoD рівно те саме, що гібрид, і лишає Phase 6
  (якій потрібні economy/entitlement-колонки) ре-мігрувати. Слабко відповідає
  буквальному «типізовані транзакційні таблиці».

## Наслідки

- Нова env `LEGACY_PROGRESSION_READONLY` (unset|`true`, default unset).
- Міграції `0004`–`0006` (drizzle-kit generate). `schemaParity` allowlist +5.
- Нові домени `server/domains/progression/` + `server/domains/economy/` (репо
  тепер мають реальні реалізації, не тільки резерв у README).
- reward hot-path (`/completions`, `/answers`, `/shop/purchases`) стає
  транзакційним — виправляє lost-update між паралельними завершеннями й
  неатомарну зв'язку wallet.post → setProfile → setStats.
- `db.transaction()` (зарезервований у `ServiceContext.tx` з WS2) вперше
  використовується в production-коді.
- Doповнення до **ADR-006**: json прибрано як production-store для profile /
  progression / economy через `productionValidation.ts` (§26.1, ADR-016 PR7).

## Rollback

Кожна стадія оборотна: зняти `LEGACY_PROGRESSION_READONLY` → `legacyBlobMirror`
відновлює запис у blob (dual-write тримав його свіжим до перемикання, тож нічого
не втрачено; при розбіжності — перезапустити backfill, він ідемпотентний). Рядки
`progression_state` / `entitlements` / `achievement_grants` **ніколи не
видаляються** на rollback (§27). Без БД (`STORAGE_PROVIDER` не `sql`) роути
лишаються на legacy blob-шляху дослівно.

---

# ADR-017 — Learning domain: greenfield схема, topic-tree як джерело даних для Phase 3, авторинг — Phase 4

**Дата:** 2026-09-14
**Статус:** accepted, implementation у Phase 3 WS1 (гілка `phase-3/ws1-learning-domain`).

## Контекст

Phase 3 DoD (§25.3–25.5) вимагає, щоб Learn показував реальні plans/modules/
lessons/objectives, а lesson-сесії резюмувались і завершувались authoritative.
`server/domains/README.md` вже резервує домен `learning` («plans, modules,
lessons, objectives, practice/review sessions, answer attempts, mastery inputs»)
із чіткою межею: **не** володіє publication lifecycle питань (це `content`).
У репозиторії, однак, немає жодної таблиці чи domain-модуля для цього — Phase 2
збудувала `content`/`progression`/`economy`, але не `learning`.

Це залишає відкритим питання, яке майстер-спек не фіксує числом: **скільки з
«авторингу» Learning-контенту робить Phase 3, а скільки — Phase 4 (Content
Studio)?** Phase 4 явно володіє reviewed AI-pipeline і staging/review UI; без
рішення WS1 міг би або (a) чекати Phase 4 і лишити Learn порожнім, або
(b) винайти власний тимчасовий authoring UI, що Phase 4 потім викидає.

Наявні дані: `data/topics-db/*.json` — 17 файлів-тем (той самий `themeId`
vocabulary, що вже на `question_revisions.theme_id`/`topic_node_id`), 585 вузлів
дерева, 460 листків. Глибина дерева **не однакова**: 13 тем мають листки на
глибині 2 (тема→книга→листок), 3 теми (`gospels`, `judges`, `kings`) мають
**мішану** глибину 2 і 3 в різних гілках, і 1 тема (`pentateuch`) — суцільну
глибину 3 (тема→книга→період→листок). Жорстке «глибина N = модуль, N+1 =
об'єктив» не покриває дані без спецвипадків.

## Рішення

**(1) Межа Phase 3 / Phase 4.** Phase 3 WS1 будує тільки схему + один
repeatable/idempotent mapping-скрипт
(`scripts/migrate/map-learning-content.ts`), що виводить plans/modules/
objectives/lessons з існуючого topic-tree. Phase 4 будує людський
authoring/review UI, що з часом додає/редагує `source = 'authored'` рядки поряд
із `source = 'topic-tree'`. Схема не змінює форму між ними — тільки `source` і,
згодом, хто пише.

**(2) Depth-agnostic mapping**, а не фіксована глибина:

- **Plan** = корінь файлу теми (`id` = `themeId`, той самий vocabulary, що
  `question_revisions.theme_id` — жодного нового id space).
- **Objective** = кожен листок дерева (`id` = topic-tree node id — той самий,
  що вже на `question_revisions.topic_node_id`/`topic_path`, тож published-
  питання вже «доказ» для об'єктиву без окремої join-таблиці).
- **Lesson** = обгортка 1:1 навколо кожного об'єктиву (`id` = `lesson_<objectiveId>`).
  Не моделюємо lesson↔objective many-to-many зараз — Phase 4 може розщепити/
  об'єднати уроки пізніше без зміни схеми (`lessons.objectiveId` не unique-
  constrained на рівні БД саме тому).
- **Module** = кожен нелистковий вузол, крім кореня. `learningModules.
  parentModuleId` — self-referencing FK: `null`, якщо батько — сам корінь плану;
  інакше вказує на батьківський модуль. Це покриває довільну глибину без
  спецкейсів для Pentateuch чи змішаних гілок Gospels/Judges/Kings.

Перевірено на реальних даних (`node` walk, без БД): 17 планів, 108 модулів,
460 об'єктивів, 460 уроків, 0 дублікатів id, інваріант «кожен листок має хоча б
одного модуля-предка» тримається на всіх 17 файлах.

**(3) Статус.** Усі рядки, які пише mapping-скрипт, мають `status =
'legacy_unreviewed'` (та сама закрита вокабулярія `ContentStatus`, що на
`question_revisions.status`) — ніколи `published`, за тим самим правилом, що
content import (ADR-004). Скрипт рахує published-question coverage на об'єктив
(`question_revisions` за `topic_node_id`) і репортить прогалини, але **не**
приймає рішення про публікацію — це залишається WS2/продуктовій політиці.

**(4) Lesson blocks.** `lesson_blocks.blockType` — одна з `LESSON_BLOCK_TYPES`
(`heading | text | scripture | explanation | glossary | image | reflection |
question | summary | next_step`, §11.3). Mapping-скрипт генерує лише
`heading` + (якщо є опис вузла) `explanation` + (якщо є published-питання)
`question`-заглушку з лічильником — мінімальний, чесний набір, не вигадана
Scripture-цитата чи reflection-текст. `replaceForLesson` — full swap за
`lessonId`, тож повторний запуск скрипта ідемпотентний без diff по позиціях.

## Alternatives

- **(a) Чекати Phase 4** і не давати WS1 нічого писати в БД — Learn лишається
  порожнім, DoD §25.3 не закривається, і Phase 3 не може довести
  `lesson → practice → review → mastery → progress` цикл.
- **(b) Фіксована глибина** (`тема→книга→листок` завжди) — найпростіше, але
  ламається на `pentateuch` (глибина 4) і на змішаних гілках
  `gospels`/`judges`/`kings`, де в одній темі співіснують листки різної глибини.
  Довелося б або спотворити дані (штучно вирівняти Pentateuch до 3 рівнів), або
  писати спецкод для кожного винятку — крихко й недовго-живе, зважаючи, що
  Phase 4 однаково перепише цей шар.
- **(c) Lesson ≠ objective 1:1 одразу** (групувати кілька об'єктивів в один
  урок за евристикою тривалості/кількості питань) — реальніший продукт, але
  вимагає редакційного рішення, яке правильно віддати Phase 4 review UI, а не
  вгадувати скриптом.

## Наслідки

- Нові таблиці: `learning_plans`, `learning_modules` (self-FK),
  `learning_objectives`, `lessons`, `lesson_blocks` (міграція
  `0007_learning_domain`). `schemaParity` allowlist +5.
- Новий домен `server/domains/learning/` (`repository.ts`, `types.ts`,
  `inMemoryRepository.ts`, contract test на in-memory + pglite — 6 тестів,
  зелені).
- Новий скрипт `npm run migrate:map-learning-content -- [--dry] [--theme=<id>]`
  (той самий `--dry`-патерн, що `backfill-progression`). Потребує
  `DATABASE_URL` (published-question coverage рахується з `question_revisions`).
- **Не чіпає** `content` домен, `question_revisions`, чи будь-який існуючий
  route — read API (WS2), review-scheduler і практика/answer-attempts
  (`learning`-домен по README мав би їх зрештою прийняти від `progression`/
  `me.ts`) лишаються відкритими для WS2.
- `drizzle-kit generate` не запустився в поточному середовищі («Please install
  latest version of drizzle-orm», той самий клас проблем, що вже занотовано в
  [node_modules corrupted]-пам'яті) — міграція написана вручну за форматом
  `0000`–`0006` і **перевірена наскрізно**: pglite (реальний Postgres у WASM)
  застосовує `0007_learning_domain.sql` і весь repository-контракт зелений
  (`server/domains/learning/__tests__/repository.test.ts`). Знімок
  `meta/0007_snapshot.json` для майбутнього `drizzle-kit generate`/`check` не
  згенеровано — це borrowed risk, той самий клас, що WS6 лишив на «чистий
  `npm ci`» (PHASE_STATUS.md). Регенерувати снапшот у чистому середовищі —
  зробити перед наступною міграцією поверх Learning-таблиць.

## Rollback

Схема й скрипт нічого не видаляють і не чіпають існуючі таблиці — rollback це
просто не мерджити/не запускати `migrate:map-learning-content`. Якщо скрипт уже
запущено проти prod: усі рядки мають `source = 'topic-tree'` і `status =
'legacy_unreviewed'`, тож видалення безпечне (`delete from lesson_blocks;
delete from lessons; delete from learning_objectives; delete from
learning_modules; delete from learning_plans;` — жоден інший домен на них не
посилається, поки WS2 не почне читати). Повторний запуск після відкату —
ідемпотентний (ті самі id).

---

# ADR-018 — Phase 3.5 design-v2: без Tailwind v4 і lucide-react; framer-motion лишається як є

**Дата:** 2026-09-21
**Статус:** accepted, implementation у Phase 3.5 WS1.
**Деталі:** [`phases/PHASE_3_5_DESIGN_V2_VISUAL_MIGRATION.md`](./phases/PHASE_3_5_DESIGN_V2_VISUAL_MIGRATION.md) §2, §6 WS1

## Контекст

`src/proto/README.md`'s (гілка `proto/design-v2`) таблиця рішень записує стек
прототипу як «Tailwind v4 + власні примітиви, framer-motion, lucide».
`PHASE_3_5_DESIGN_V2_VISUAL_MIGRATION.md` §2 характеризує всі три як «нову
залежність» і вимагає ADR перед WS1 («New dependency decision required before
implementation... this needs an ADR before WS1 — it is not a detail to decide
mid-implementation»).

Перевірка поточного `package.json` і `src/` показує, що передумова невірна для
однієї з трьох:

- **`framer-motion`** (`^12.40.0`) вже є production `dependencies` — той самий
  рядок версії (`^12.40.0`), що й на `proto/design-v2`. ADR-010 вже зробив
  його канонічною motion-системою проєкту (`MOTION_SYSTEM.md`,
  `MotionProvider`/`MotionSheet`/`MotionDialog`/`MotionPage`/`MotionStagger`,
  `useMotionCapabilities`), використаною у ~20 production-файлах. Тут немає
  реального вибору — лише хибна передумова в плановому документі.
- **`tailwindcss` / `@tailwindcss/vite`** (`^4.3.3` на прототипі) — production
  не має жодного Tailwind/PostCSS конфіга. Уся стилізація сьогодні — CSS
  custom properties (`deriveSemanticPalette()` → `--*` на `:root`,
  `src/lib/cosmeticTheme.ts`) + CSS Modules по компоненту
  (`src/components/ui/*.module.css`, ~24 компоненти, WS3/ADR-009).
- **`lucide-react`** (`^1.46.0` на прототипі) — production не імпортує жодної
  icon-бібліотеки. Є один рукописний `src/components/Icon.tsx` (37 inline
  SVG-шляхів під `IconName`-union), який уже споживають `BottomNavigation`,
  `IconButton` та інші.

## Рішення

1. **framer-motion — не нова залежність, нового рішення не потрібно.**
   Design-v2 екрани продовжують використовувати наявні
   `MotionProvider`/`MotionSheet`/`MotionDialog`/`MotionPage`/`MotionStagger`
   примітиви й `MOTION_SYSTEM.md`-контракт (authoritative event dedup,
   `prefers-reduced-motion`, intensity levels) без нових motion-примітивів —
   §4's «medium intensity, spring transitions» вже покривається наявними
   рівнями інтенсивності.
2. **Tailwind v4 — не приймається.** Виробнича стилізація лишається на
   наявному пайплайні: `deriveSemanticPalette()`-токени + CSS Modules. Нові
   значення з `proto.css` (`--p-canvas`, `--p-ink`, `--p-indigo`, `--p-violet`,
   `--p-ramp-end`, ...) переносяться як нові поля `SemanticPalette` та/або
   пінові `theme.semantic`-оверрайди в `src/lib/cosmeticTheme.ts` /
   `src/data/cosmetics.ts`, а не як Tailwind `@theme`-токени. Візуальні
   патерни прототипу, виражені Tailwind-утилітами (full-bleed hero-картки,
   glass-поверхні, aurora-фон), відтворюються звичайним CSS у наявних
   `*.module.css` / `src/index.css` — той самий підхід, що вже дав ADR-009's
   semantic-token систему.
3. **lucide-react — не приймається.** Нові іконки, потрібні для design-v2,
   додаються як нові записи в `Icon.tsx`'s `PATHS`/`IconName`, зберігаючи один
   icon-механізм у застосунку замість двох паралельних.

## Alternatives considered

### Прийняти Tailwind v4 project-wide

Відхилено: (a) вводить другу, паралельну систему стилізації поряд із CSS
Modules + custom properties на ~24 наявних компонентах, хоча план §2 явно
залишає component-контракти «reused as-is» — змішування двох styling-підходів
у одному шарі є джерелом неузгодженості, не спрощення; (b) новий
build-time dependency (`@tailwindcss/vite`) чіпає vite-конфіг і вимагав би
повторного проходу WS10 §18 performance-budget gate заради залежності, чия
єдина функція (утилітарні класи) вже покривається наявним CSS-пайплайном;
(c) відповідає принципу ADR-001 (не вводити tooling overhead без реальної
multi-consumer/незалежної причини) і прецеденту ADR-015 (рукописний SigV4
замість `aws-sdk`) — не додавати залежність, коли наявний примітив вже
покриває потребу.

### Прийняти lucide-react

Відхилено: `Icon.tsx` уже легкий (37 записів SVG-шляхів, один файл, без
build-залежності) і design-v2's icon-потреби — той самий клас «невеликий
фіксований набір glyphs», що вже вирішено. Друга icon-бібліотека паралельно
до наявної створює два джерела правди для того самого домену без реального
reuse-приводу (та сама логіка, що відхилила `aws-sdk` в ADR-015).

### Реалізувати Tailwind лише в `/proto`-подібному ізольованому шарі, а production вибірково імпортує з нього

Відхилено: сам `/proto` явно документує свою cascade-layer ізоляцію
(`.proto-root`, окремий `@source`) як «prototyping safety measure, not an
architecture to keep» (`PHASE_3_5_DESIGN_V2_VISUAL_MIGRATION.md` §2). Часткова
інтеграція відтворила б саме ту межу, яку phase-документ прямо забороняє
(«forbidden shortcuts», §10: «shipping `/proto`'s isolated cascade-layer
implementation into production»).

## Наслідки

- Жодних нових production-залежностей від цього ADR (`framer-motion` вже є;
  Tailwind і lucide відхилені).
- WS10 §18 performance-budget gate (bundle-boundary тест) не потребує
  ре-базлайну через нові build-tool залежності — лишається валідним без змін.
- `MOTION_SYSTEM.md` не потребує оновлення (жодних нових motion-примітивів) —
  знімає умовний пункт §8 у `PHASE_3_5_DESIGN_V2_VISUAL_MIGRATION.md`.
- WS1 (Palette/token foundation) переносить hex/rgba-значення з `proto.css` у
  нові поля `SemanticPalette` та/або `theme.semantic`-оверрайди, не в Tailwind
  `@theme`-блок.
- Візуальні патерни прототипу (aurora-фон, glass-картки, full-bleed hero)
  відтворюються рукописним CSS у component-модулях — трохи більше ручної
  роботи, ніж копіювання готових Tailwind-класів, але зберігає єдиний
  styling-механізм застосунку.

## Rollback

Ліквідувати нічого не потрібно — це рішення «не приймати» нові залежності,
тож немає build-кроку для відкату. Якщо майбутня фаза дасть реальний
multi-consumer привід для Tailwind (наприклад, суттєвий design-system reuse із
зовнішнім продуктом) — потрібен новий ADR, що явно скасовує це рішення й
описує міграційний план з наявного CSS-модуля пайплайна.

---

# ADR-019 — Phase 4 WS2: `ContentStatus` лишається 6-станим; lesson-ревізії — новий адитивний шар над `lessons`/`lesson_blocks`

**Дата:** 2026-09-22
**Статус:** accepted, implementation у Phase 4 WS2 (гілка `phase-4/ws2-content-lifecycle`).
**Деталі:** [`.claude/plans/phase-4-content-ai-studio.md`](../.claude/plans/phase-4-content-ai-studio.md) §1.1, §1.4, WS2.

## Контекст

Спека Phase 4 (§4) описує ~12-станий publication lifecycle (`draft →
validating → ready_for_review → in_review → changes_requested → approved →
scheduled → published → superseded → quarantined → archived`, плюс
паралельні review-стани). Репозиторій уже має `ContentStatus` — закриту
6-station vocabulary (`legacy_unreviewed | draft | ready_for_review | published
| quarantined | archived`), яку читають `question_revisions.status` (Phase 2
WS3), і всі п'ять `learning`-таблиць (Phase 3 WS1, ADR-017) — розширення
enum чіпає кожен рядок і кожен читач одразу в двох доменах.

Друге відкрите питання: Phase 3 WS1 (ADR-017) навмисно **не** дав `lessons`/
`lesson_blocks` ревізійної моделі — рядки мутуються on-write через
`upsert`/`replaceForLesson`, `status` живе прямо на живому рядку. WS8's
review editor (§23.9) потребує side-by-side diff і "review → approve →
publish", що для мутованого-на-місці рядка означає втрату історії — саме
те, що `question_revisions` уже вирішує immutable-нумерованими ревізіями.

## Рішення

**(1) `ContentStatus` лишається 6-станим** (план §1.1 варіант (b), тепер
default, не просто рекомендація). Додаткові спекові стани не персистяться
як окремі значення enum:

- `validating` / `in_review` — представлені фактом, що ревізія має статус
  `ready_for_review` **і** відкритий job/validation-run над нею (WS1's
  `content.ai_generate` та WS3's майбутні validation-job типи) — не колонка.
- `changes_requested` / `approved` — рецензентське рішення, що WS7's
  audit-подія фіксує (`review_decision: 'changes_requested' | 'approved'`)
  без переведення `status` у новий стан; ревізія залишається
  `ready_for_review` до фактичного publish/archive.
- `scheduled` — WS6's публікаційний job має `scheduledFor`; доки job не
  виконався, ревізія залишається в поточному персистованому стані.
- `superseded` — вже покрито існуючим `supersededAt` + `status: 'archived'`
  на попередній published-ревізії (`question_revisions` робить це відколи
  існує `publishRevision`).

Це той самий підхід, що вже неявно застосовано в
`server/domains/content/repository.ts`'s `publishRevision`/`quarantine` —
WS2 просто робить його явним рішенням, а не мовчазним default.

**(2) Lesson-ревізії — новий, адитивний шар, не заміна `lessons`/
`lesson_blocks`.** Нова таблиця `lesson_revisions` (+ вбудований jsonb-масив
блоків, не окрема `lesson_block_revisions`-таблиця — та сама денормалізована
snapshot-модель, що вже виправдала себе на `question_revisions`) дзеркалить
`question_revisions` 1:1 по формі: `id`, `lessonId` (без FK — той самий
"loose key" патерн, що `question_revisions.questionId`, бо чернетка нового
уроку може існувати до того, як мутований `lessons`-рядок узагалі створено),
`revisionNumber`, `status`, `planId`/`moduleId`/`objectiveId` (FK — Studio в
WS2 не створює нові plan/module/objective, тільки уроки під наявними),
`title`, `description`, `blocks` (jsonb `LessonRevisionBlock[]`),
`contentHash`, `source`, `createdBy`, `supersededAt`, `quarantineReason`.
Один published-revision на `lessonId` (частковий unique index, як
`uq_question_revisions_published`).

`publishRevision` для lesson-ревізії пише crew-through у той самий
`exec`/`tx`: upsert `lessons` (title/description/status/planId/moduleId/
objectiveId) + `replaceForLesson`-еквівалент на `lesson_blocks` — так Learn
hub's існуючі читання (`lessons`/`lesson_blocks` напряму, Phase 3 WS2)
лишаються незмінними, а Content Studio стає **другим writer'ом** тих самих
мутованих таблиць поряд із topic-tree mapping-скриптом
(`source = 'authored'` замість `'topic-tree'` — той самий розрізняльник,
що ADR-017 вже заклав). Драфт-ревізія (`draft`/`legacy_unreviewed`,
`ready_for_review`) **не** видима Learn hub, доки `publishRevision` не
пройде — той самий "review gate", що вже діє на питаннях.

**(3) DB-level AI write restriction (§3.2/§22).** `RevisionDraft.status`
(і новий `LessonRevisionDraft.status`) вже типово обмежені до
`'legacy_unreviewed' | 'draft'` — але це компайл-тайм гарантія, яку можна
обійти кастом/JSON-тілом запиту. WS2 додає runtime-guard
(`server/domains/shared/contentWriteGuard.ts`,
`assertAiWriteAllowed(source, status)`), викликаний на початку
`appendRevision` в обох (question + lesson) репозиторіях, обох адаптерах
(in-memory + SQL): якщо `source === 'ai'` і запитаний `status` не
`draft`/`legacy_unreviewed` — кидає. Endpoint-рівня permission matrix
(§11's `content.publish` тощо) лишається WS5's scope; це — останній рубіж
на самому write-path, не заміна RBAC.

**(4) Field-level diff — спільна утиліта, не дублювання per-domain.**
`server/domains/shared/revisionDiff.ts`'s `diffFields()` — генерична
(`before: T | null, after: T, fields: (keyof T)[]`), порівнює по глибокій
JSON-рівності за полем. `content/diff.ts`'s `diffQuestionRevisions()` і
`learning/diff.ts`'s `diffLessonRevisions()` — тонкі обгортки з конкретним
списком полів (без `id`/`createdAt`/lifecycle-бухгалтерії) — те, що WS8's
review editor рендерить side-by-side.

## Alternatives

- **(a) Розширити `ContentStatus` до повного 12-станого lifecycle** —
  ближче до спеки буквально, але вимагає міграції, що чіпає кожен рядок у
  двох доменах (question_revisions + 5 learning-таблиць), і кожен читач
  (`listPublished`, Learn hub search, admin panel), заради станів, які й так
  виводяться з job/review-record метаданих. Відкладено — переглянути, якщо
  WS3's validation pipeline чи WS8's review UI виявить, що `ready_for_review`
  недостатньо гранулярний для реального review-флоу (WS3/WS8 issue, не WS2).
- **(b) `lesson_block_revisions` як окрема таблиця** (по одному рядку на
  блок на ревізію, дзеркалячи `scripture_references`) — точніше для
  block-рівня diff, але `lesson_blocks` і так є "replace-all" семантикою
  (ADR-017), і block-рівня diff все одно рахується з denormalized масиву на
  клієнті/сервісному шарі WS8 rendered, не з окремих SQL-рядків. Jsonb-масив
  простіший і достатній для §23.1/§23.3; переглянути, якщо WS8 потребує
  per-block SQL-запитів (навряд).
- **(c) Мутувати `lessons`/`lesson_blocks` напряму замість ревізійного шару**
  (той самий підхід, що вже є) — найпростіше, нуль нових таблиць, але
  ламає WS8's вимогу "side-by-side diff, review, publish з можливістю
  відкату" — мутація на місці не лишає "before" для diff і не має
  published-vs-draft розрізнення без ще одного окремого прапорця.

## Наслідки

- Нова таблиця `lesson_revisions` (міграція `0010_lesson_revisions.sql`).
  `schemaParity` allowlist +1.
- `server/domains/learning/`: `types.ts` (+`LessonRevisionRecord`/
  `LessonRevisionDraft`/`LessonRevisionBlock`/`AppendLessonRevisionOutcome`),
  `repository.ts` (+`LessonRevisionRepository`), `diff.ts` (нове),
  `inMemoryRepository.ts` (+lessonRevisions, ділить Maps із `lessons`/
  `blocks` для publish-crew-through). SQL:
  `server/infrastructure/database/repositories/learning.ts`.
- `server/domains/shared/`: `revisionDiff.ts`, `contentWriteGuard.ts` (нові,
  дефолт-нейтральні, без залежностей від жодного домену).
- `server/domains/content/`: `diff.ts` (нове); `appendRevision` (in-memory +
  SQL) тепер викликає `assertAiWriteAllowed`.
- Не чіпає `contracts/enums/index.ts`'s `CONTENT_STATUS_VALUES` — жодної
  зміни персистованого enum, жодної міграції існуючих рядків.
- Не чіпає Learn hub read-шлях (`lessons`/`lesson_blocks` — читання
  лишаються прямими SELECT, як у Phase 3 WS2) — Studio-публікація лише додає
  другого writer'а до тих самих таблиць.

## Rollback

Схема нічого не видаляє з існуючих таблиць — rollback це не мерджити/не
застосовувати `0010_lesson_revisions.sql`. Якщо вже застосовано і потрібно
відкотити: `lesson_revisions` не має вихідних FK з інших таблиць (сама лише
посилається на `learning_plans`/`learning_modules`/`learning_objectives`),
тож `drop table lesson_revisions;` безпечний, якщо жоден Studio-write-шлях
ще не викликав `publishRevision` (перевірити `source = 'authored'` рядки в
`lessons` перед дропом — вони лишаться в мутованій таблиці без ревізійної
історії, але функціонально коректні для Learn hub).

---

# ADR-020 — Довідкова бібліотека для AI-генерації: пошук за посиланням без векторного індексу

**Дата:** 2026-12-03
**Статус:** proposed — стартовий набір джерел схвалено 2026-12-03 (Easton, TSK/OpenBible, Matthew Henry); чекає: дозвіл на міграцію `0015`, бюджет токенів.
**Деталі:** [`.claude/plans/phase-4-ws14-reference-library.md`](../.claude/plans/phase-4-ws14-reference-library.md).

## Контекст

`content.ai_generate` передає моделі лише вільний текст промпту: генерація
питань і уроків спирається на пам'ять моделі, звідси неточні деталі й
вигадані посилання. AI-рев'ю (WS11c) уже бере текст Огієнка через
`ScriptureSourceAdapter`, але без пояснювального контексту. Власник
запитав (2026-12-03) підключити біблійні коментарі та словники до Studio.
`FUTURE_UPGRADE_OPTIONS.md` B8/V8 описують словник і коментарі для гравців
— це рішення бере з них лише внутрішній AI-контекст.

## Рішення

1. Нові таблиці `reference_sources` / `reference_entries` (міграція `0015`),
   домен `server/domains/reference/`, розподіл домен/інфраструктура як у WS4.
2. **Пошук за посиланням на вірш і за заголовним словом**, без embeddings:
   коментарі й перехресні посилання впорядковані за віршами, словники — за
   словом. Генерація в Studio отримує необов'язкове поле «Уривок».
3. Джерела — лише public domain або відкриті ліцензії (CC BY) з записаною
   ліцензією; джерело не вмикається без схвалення (`approved_by/at`). Сирі
   файли не комітяться.
4. Промпт вимагає посилань `[S1]…` на блоки контексту; детермінована
   перевірка відхиляє неіснуючі мітки. Знімок контексту (entry id + hash)
   зберігається в артефакті завдання.
5. AI-рев'ю отримує той самий контекст лише як нову версію промпту після
   повторного калібрування на golden set.

## Alternatives

- **pgvector + embeddings одразу** — відхилено для етапу 1: нова
  інфраструктура й версіонування індексу, тоді як основний сценарій
  (генерація за уривком) покривається точним пошуком. Перегляд — після
  вимірювання частки завдань без уривку.
- **Вставляти джерела вручну в промпт** — без відтворюваності, атрибуції
  й перевірки посилань; не масштабується.
- **Сучасні українські коментарі** — захищені авторським правом; лише з
  дозволу видавця, окремим рішенням.

## Наслідки

- Нові таблиці без вхідних FK від наявних; payload завдання розширюється
  зворотно сумісно (без `passage` — поведінка як зараз).
- Більший промпт → більше токенів на завдання; обмежується бюджетом
  контексту й наявним `BudgetTracker`.
- Джерела XVIII–XIX ст. несуть доктринальну позицію й застарілі дані;
  традиція джерела видима автору, людське рев'ю лишається обов'язковим.
- **Migration/security impact:** міграція `0015` потребує підтвердження
  власника (AGENTS.md); вмикання джерела — дія з правом адміністрування
  контенту, записується в audit log.

## Rollback

Вимкнути всі джерела (`enabled=false`) — генерація повертається до
поточної поведінки без зміни коду. Схема: `drop table reference_entries;
drop table reference_sources;` безпечний (немає вхідних FK). AI-рев'ю —
повернення попереднього `promptVersion`.

---

# ADR-021 — Phase 4.6 Premium UI/UX

**2026-12-26 · accepted.** Власник погодив окремий етап узгодження інтерфейсу гравця.
Порядок робіт — 4.5 → [4.6](./phases/PHASE_4_6_PREMIUM_UI_UX.md) → 4 WS15 → 4 WS14 → 5.
Код 4.6 спирається на уроки 4.5. Візуальне приймання уроків на телефоні залишається відкритим.

Розвиваємо «Небесну аврору» в наявних токенах і React-компонентах. П’ять вкладок,
маршрути й вибір тем зберігаємо. Спільні списки в навчанні й практиці мають однакові
правила перенесення, навігації й доступності. Відкат 4.6 — повернути зміни гілки
інтерфейсу до бази 4.5. Схема даних і права доступу від цього етапу не залежать.

---

# ADR-022 — Картки гравців, дружба та приватність

28.12.2026 · Для пілота погоджено з Денисом мінімальну видимість і підготовку міграції без запуску в production.

**Контекст.** Нікнейм у грі може змінюватись. Локальні виклики не дають взаємного підтвердження дружби між різними пристроями. Обліковий запис прив’язано до перевіреного Telegram initData.

**Рішення.** У картки є випадковий UUID. Для взаємодії використовується наявне автентифіковане з’єднання Socket.IO. Сервер визначає власника з principal. Початковий доступ обмежено псевдонімом, рівнем і званням. Власник сам публікує оформлення та відзнаки для друзів чи для всіх. Зв’язок має один запис на пару. Транзакційне блокування захищає навіть перші зустрічні заявки. Запрошення прив’язане до екземпляра кімнати, ведучого та строку дії.

**Уточнення (ADR-025).** Для посилання-запрошення видимість до дружби ширша.

**Альтернативи.** Пошук за Telegram ID розкривав би ідентифікатори. Локальне сховище не забезпечувало б синхронізацію заявок. Окрема система доставки повідомлень дублювала б сокети гри.

**Міграція та наслідки.** 0015 додає social_accounts та social_edges. Історичний знімок Drizzle закінчувався на 0006, тому з автоматично створеного SQL вилучено повторні операції 0007–0014. Знімок 0015 описує повну поточну схему. Історія уроків і особисті відповіді залишаються приватними. Перезапуск сервера закриває кімнати, але збережені в PostgreSQL друзі та заявки лишаються. Пісочниця в пам’яті очищається при перезапуску. Перед широким запуском потрібно окремо розглянути скарги, неповнолітніх та модерацію псевдонімів.

**Відкат.** Вимкнути journeyProfile для інтерфейсу. Для повного припинення доступу до соціальних подій повернути попередній сервер. Нові таблиці можна залишити для збереження даних.

---

# ADR-023 — Тижневі рейтинги між друзями

**Дата:** 28.12.2026. **Статус:** прийнято.

**Контекст.** Друзям потрібне змагання без глобального рейтингу й без переваг у грі.

**Рішення.** Правила — у [FRIEND_RATINGS](FRIEND_RATINGS.md). Рахуються лише дії, перевірені сервером: завершення уроків, відповіді практики уроків, спільні вікторини. Участь вмикається вручну. Тиждень підсумовується при першому запиті, без фонового worker. Кубки зберігаються окремо від журналу балів.

**Alternatives.** Дані `progression/answers` відхилені: правильність надсилає клієнт. Фоновий планувальник відхилений: окремого worker на Railway немає.

**Наслідки, migration/security.** 0016 додає `score_events` і `trophy_grants`, обидві видаляються разом з акаунтом. Бали й кубки видно лише друзям; кубки на картці — за її налаштуванням видимості.

**Відкат.** Вимкнути `friendRatings`; таблиці можна залишити.

---

# ADR-024 — Біблійні карти: власні аркуші замість картографічної бібліотеки

**Дата:** 29.12.2026 · **Статус:** прийнято (рішення Дениса в [плані](BIBLE_MAPS.md) §2); вигляд ще чекає перегляду на телефоні.

## Контекст

Урокам потрібні карти одного стилю, без витрат на генерацію кожної й без запитів
до зовнішніх картографічних сервісів із телефона гравця. Сучасні плиткові карти
показують нинішні міста, дороги й водосховища.

## Рішення

1. Скрипт `npm run maps:build` один раз будує аркуші: рельєф (WebP, світлий і
   темний) та векторні береги, річки й озера. Клієнт малює їх своїм SVG.
   MapLibre, Leaflet і плиткові сервіси не додаємо.
2. Проєкція Web Mercator, одна функція `src/lib/maps/projection.ts` для скрипта й
   клієнта.
3. Dev-пакети `geotiff`, `sharp`, `mapshaper` (дозвіл Дениса 29.12.2026). У
   застосунок гравця не потрапляють.
4. Джерела:

| Дані | Джерело | Умови |
|---|---|---|
| Висоти | Copernicus DEM GLO-90 (AWS `copernicus-dem-90m`) | ліцензія WorldDEM-90, див. нижче |
| Береги, річки, озера | [Natural Earth 10m](https://www.naturalearthdata.com/about/terms-of-use/) | суспільне надбання |
| Точки місць | [OpenBible Geocoding](https://github.com/openbibleinfo/Bible-Geocoding-Data) | CC BY 4.0; геометрію з OpenStreetMap (ODbL) не беремо |

## Ліцензія GLO-90 (перевірено 29.12.2026)

Прочитано [документ ESA з ліцензіями Copernicus DEM](https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf),
розділ «Licence for COP-DEM-GLO-90-F Global 90m Full, Free & Open», с. 19–21.
На нього веде [сторінка колекції](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM),
а на неї — [реєстр AWS](https://registry.opendata.aws/copernicus-dem/).

- Ст. 3–5: права всесвітні, безстрокові й безплатні: відтворення, поширення,
  показ широкому загалу, адаптація, зміна й поєднання з іншими даними. Обмеження
  мети (некомерційність) у цій ліцензії немає.
- Заборона некомерційного використання на початку того самого PDF (п. 3.4.3)
  належить до загальної ліцензії на інші дані місій, не до GLO-90: GLO-90 має
  власну окрему ліцензію.
- Ст. 6(b), обов'язковий підпис для змінених даних (наші тіні рельєфу):
  «produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus
  Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European
  Union and ESA; all rights reserved».
- Ст. 6(c): поруч із правовою приміткою має стояти речення (можна перекладом):
  «The organisations in charge of the Copernicus programme by law or by delegation
  do not incur any liability for any use of the Copernicus WorldDEM™-90».
- Ст. 6(d): не створювати враження, що нас підтримують ESA, ЄС чи Airbus.
  Ст. 9: порушення умов припиняє ліцензію.

Це прочитання тексту, а не висновок юриста. NASA SRTM як запасний варіант не
знадобився, і його умови не перевірялись.

## Alternatives

- **MapLibre або Leaflet із плитками** — мережа, чужий стиль, сучасна географія,
  більший бандл.
- **Готові карти з атласів чи Біблій** — авторське право.
- **SVG від AI на кожен урок** — неточна географія й витрати на кожну карту.

## Наслідки

- Рядок «Джерела карти» з обома реченнями GLO-90 і підписом OpenBible зберігається
  в `data/maps/credits.json` і показується біля карти.
- Сирі дані лежать у `.local/maps/` (не в git), готові файли — у `src/assets/maps/`.
- **Migration/security impact:** міграцій немає; телефон гравця не звертається до
  сторонніх сервісів.

## Rollback

Вимкнути прапорець (`lessonCatalogue` для зразка, `lessonMaps` для блоку) — карти
зникають, уроки працюють. Видалення `src/assets/maps/` і `scripts/maps/` нічого
іншого не зачіпає.

---

# ADR-025 — Порядок соціальних функцій і видимість за запрошенням

**Дата:** 28.12.2026. **Статус:** прийнято (опитування Дениса), запрошення реалізовано 31.12.2026 за прапорцем `journeyProfile`.

**Контекст.** Phase 5 ставить спільноти перед викликами друзів. Друзі вже зроблені на сервері, а додати друга незручно. Правила — у [SOCIAL_INTERACTIONS](SOCIAL_INTERACTIONS.md).

**Рішення.**
- Порядок: запрошення й повідомлення → асинхронна дуель → вчитися разом → приватні групи → надійна вікторина.
- За посиланням-запрошенням (7 днів, підтвердження власником) до дружби видно псевдонім, рівень, звання, оформлення, відзнаки, кубки та ім'я з Telegram. Це змінює початкову видимість з ADR-022 лише для запрошень; картка за кодом і зі спільної гри не змінюється.
- Бот пише лише тим, хто дозволив: не більше 3 повідомлень на добу.
- Локальні «Виклики» й «Спільноти» показують «Скоро».

**Alternatives.** Порядок із Phase 5 (спочатку групи) відхилено: групам потрібна модерація, а без друзів ними мало кому користуватись. Лише псевдонім до дружби відхилено власником: друзі мають упізнавати одне одного.

**Наслідки, privacy/security.** Переслане посилання показує ім'я з Telegram незнайомцям, тому потрібні відкликання посилання і пояснення на екрані запрошення. Username і Telegram ID не показуються. До відкриття всім — скарги, фільтр псевдонімів, закритий тест.

**Відкат / перегляд.** Переглянути видимість імені після закритого тесту.

---

# Як додавати нові рішення

Кожен новий ADR містить:

- дату;
- статус;
- контекст;
- рішення;
- alternatives;
- наслідки;
- migration/security impact;
- rollback або критерій перегляду.

Не створювати порожні ADR наперед. Створювати рішення тоді, коли існує реальний вибір або зміна напряму.
