# AGENTS.md — Engineering Guardrails & Architecture Rules

This document defines the architectural boundaries, security standards, offline-first PWA rules, and testing protocols for projects built from this monorepository.

---

## 1. Monorepo Topology (`./packages`)

* **`packages/shared-lib`:**
  * Canonical TypeScript types, API contracts, and pure environment-agnostic helpers.
  * **Stateless by Design:** Never instantiate global singletons or read `process.env`. Consumers pass options/config via dependency injection.
* **`packages/server`:**
  * Express.js API + static SPA server, Drizzle ORM + `better-sqlite3` (WAL mode), JWT + CSRF authentication, and centralized `.env` configuration.
  * **Single Source of Truth:** Only the server reads `.env` and private config files. Client apps fetch public runtime config from `GET /app-config`.
* **`packages/client`:**
  * SvelteKit SPA (`ssr = false`, `@sveltejs/adapter-static`) with strict **Offline-First Architecture** (Dexie IndexedDB, durable sync queue, Service Worker).
* **Non-TypeScript Packages (Python / Rust / etc.):**
  * Place decoupled services under `./packages/<service-name>` and integrate them into `package.json` (`concurrently`) or `scripts/dev.mjs` for unified dev orchestration.

* try to keep comments or docs in the code as to help readers/agents to understand the context better.
* run check (e.g. npm run check) to fix compile errors before running unit tests for the package.
* compiler flags/configs should be configured to be non-verbose which should output only errors. Compiler flags/configs should be configured to exclude irrelevant directories (e.g: ./build, ./output, ./dist, ./node_modules).
* never hardcode user home directory (e.g. /home/..., C:\Users\...) in code, documentation, and commit messages, but instead use environment variables (in .env files) or relative paths.
* in 'while' loops, add endless loop prevention, and also 'while' loop should have a timeout/abortsignal mechanism to make it cancellable. 

---

## 2. Client-Side Rules (`packages/client`)

* **UI vs. Logic Separation:** Keep Svelte components focused on rendering and interaction; place business logic, IndexedDB storage, and API calls in `src/lib/controllers/`, `src/lib/services/`, and `src/lib/api/`.
* **Theme Support (Light / Dark):** Every component and page must use semantic CSS variables from `src/app.css` (`--bg-primary`, `--bg-surface`, `--text-primary`, `--text-muted`, `--color-primary`, `--border-color`). Never hardcode colors.
* **Touchscreen Text Selection Policy (Unselectable by Default):**
  * All client UI text must remain unselectable by default (`user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;` in `src/app.css`) so touch scrolling, tapping, and mobile gestures never accidentally highlight UI chrome.
  * Text must remain selectable with full copy & paste support (`user-select: text; -webkit-user-select: text; -webkit-touch-callout: default;`) inside:
    * Textboxes, inputs, and form fields (`input`, `textarea`, `select`, `[contenteditable]`, `[role="textbox"]`, `[role="searchbox"]`, `[role="combobox"]`, `[role="spinbutton"]`)
    * Markdown editors (`[data-markdown-editor]`, `.markdown-editor`)
    * Chat boxes (`[data-chat-box]`, `.chat-box`, `[role="log"]`)
    * Info, warning, debug, error, and diagnostic messages (`[role="alert"]`, `[role="status"]`, `[aria-live]`, `[data-message-type]`, `[data-diagnostic]`, `pre`, `code`, `samp`)
    * Popup toast messages and notification messages (`[data-toast]`, `[data-sonner-toast]`, `.toast`, `[data-notification]`)
  * Tag any new message, toast, notification, diagnostic, markdown editor, or chat box container with the matching semantic role/data attribute (or `selectable-text` / `data-selectable="true"`), while keeping action buttons inside those containers non-selectable (`select-none`).
* **Form & Input Security:** Set `autocomplete="off"`, `data-form-type="other"`, and `spellcheck="false"` on text inputs/textareas by default (except on `/` and `/login`).
* **Authenticated Requests (`authFetch`):** Always use `authFetch()` from `src/lib/api/authFetch.ts` for authenticated API calls. It attaches `Authorization: Bearer ...`, `X-CSRF-Token` on mutations, `cache: 'no-store'`, and automatically refreshes expired access tokens on `401`.
* **Offline-First Execution:**
  * Hydrate UI immediately from IndexedDB (`clientDb`) / `localStorage`.
  * Enqueue offline or `5xx`-failed mutations in `clientDb.syncQueue` and flush automatically on `online` reconnect.
  * Retain cached user/config state during offline/5xx network blips; only clear session on explicit logout or authoritative `401`/`403` rejection.
* **Service Worker & Cache Headers:**
  * Service Worker (`src/service-worker.ts`) must bypass `/api/*`, `/app-config`, `/health`, `/ready`, and Vite dev HMR requests.
  * Never cache JSON `/api/*` responses in CacheStorage.

* for client-side code, use asynchronous non-blocking async/await instead of synchronous blocking IO for network requests, and file system requests (indexeddb, opfs, etc.) to avoid blocking the main thread. 


---

## 3. Server-Side & Security Rules (`packages/server`)

* **Zero-Leak Secret Policy:** `GET /app-config` and all other endpoints must **never** expose `.env` secrets, API keys, passwords, or tokens. Use `buildPublicConfig()` + `assertNoSensitiveKeys()`.
* **Strict Zero-Cache Headers:** Dynamic API routes (`/api/*`, `/app-config`, `/health`, `/ready`) and PWA lifecycle files (`service-worker.js`, `manifest.webmanifest`, `index.html`, SPA fallback) must emit `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0`. Content-hashed chunks (`/_app/immutable/*`) emit `Cache-Control: public, max-age=31536000, immutable`.
* **Authentication & CSRF:** Short-lived JWT access tokens + long-lived refresh tokens in `HttpOnly` cookies (HTTPS `Secure` in production, relaxed in `APP_ENV=development` for localhost), plus double-submit `X-CSRF-Token` verification on mutating routes.
* **Async I/O & Bounds:** Use non-blocking `async/await` (`fs.promises`) in request handlers, enforce `maxDepth` on recursive filesystem walks, and guard `while` loops against infinite execution.

* for server-side code, use asynchronous non-blocking async/await (e.g. fs.promises) instead of synchronous blocking IO for server routes, handlers, and scanners to ensure high concurrency under parallel client access.
* for server-side code, create reusable functions/classes whenever possible to deduplicate. These functions/classes are for direct uses in server-side app only. Client app talks to server via API endpoints only.
* for server-side code, write clean code free of security vulnerabilities especially XSS, script injection, remote execution attack, sql injection attack, privilege escalation attack and other security vulnerabilities.


---

## 4. Testing & CI (`npm run ci`)

* All unit, integration, and Playwright E2E tests must be **hermetic and self-contained** (dynamic ports, `os.tmpdir()` sandboxes, `try...finally` / `afterAll` cleanup).
* tests must always reside strictly in the package folder that owns the functionality being tested (e.g. client app tests in packages/client, server unit tests in packages/server). Never place build scripts, integration tests, or long-running operational tests for other packages inside /packages/client or any other unrelated package, to avoid cross-package contamination and long CI timeouts.
* Standard verification pipeline:
  1. `npm run build`
  2. `npm run check`
  3. `npm run test`
  4. `npm run browser-test`

## 5. Git Rules
* Git Commit & Push Policy:
  - For goal-based mode (invoked via `/goal` slash command): After all edits and verification checks pass, the AI agent **MUST** stage changes (`git add -A`, respecting `.gitignore` and without unstaging any already-staged files), run `git commit` with a concise, descriptive summary message, and run `git push` before completing the goal.
  - If `git` reports `dubious ownership` (e.g., repository owned by another local user), retry with `git -c safe.directory="$(pwd)"` (or configure `safe.directory`). If `git commit` or `git push` is still blocked (e.g., no `.git` repository, no configured remote, `.git` permission denied, or missing credentials), explicitly report the exact `git` error in the final response instead of silently skipping it.
  - When NOT working in goal-based mode: The AI agent must NEVER automatically run `git commit` or `git push` (unless explicitly asked by the user to `git commit` and/or `git push`). All changes must be left uncommitted for manual review by default.
* Never Git Unstage: Never run `git reset`, `git restore --staged`, or any command that unstages staged files or changes. Developers frequently stage changed files for manual changes tracking. Leave staged files and staged changes as they are.
* When not working in goal-based mode, at the end of your message to user after you have done making changes to code, suggest a git commit message (bare message without git commands) in a code block for user to copy easily.
