# Athenaeum Library Management System

A modular vanilla JavaScript, HTML5, and CSS3 Library Management System built with **Vite** and **Vitest**. The application demonstrates production-grade frontend build configuration, mode-aware compilation, externalized runtime variables, processed static and bundled assets, config-driven validation, non-crashing diagnostic error logging, and exhaustive edge-case testing.

---

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Starts the Vite development server on port `3000` with unminified modules and sourcemaps. |
| `npm test` | Runs the full Vitest unit & edge-case test suite once (`vitest run`). |
| `npm run test:watch` | Runs Vitest in interactive watch mode during development. |
| `npm run build` | Builds the optimized production bundle (`vite build`) into `dist/` with minification, chunk splitting, and hashed filenames. |
| `npm run preview` | Serves the production `dist/` output locally to verify chunking, assets, and runtime behavior. |
| `npm run lint` | Runs static syntax verification (`tsc --noEmit`). |

---

## Architecture & Module Map

```text
├── public/
│   └── catalog-seed.json         # Static JSON catalog copied verbatim to dist/catalog-seed.json
├── src/
│   ├── assets/
│   │   └── library-emblem.svg    # Imported SVG processed through Vite's asset pipeline
│   ├── config/
│   │   └── libraryConfig.js      # Parses & normalizes import.meta.env VITE_* runtime bounds
│   ├── services/
│   │   └── catalogService.js     # Async seed fetch with schema normalization & fallback archive
│   ├── styles/
│   │   └── main.css              # Pure CSS3 layout, shimmer skeletons, toasts, [data-micro-press]
│   ├── ui/
│   │   ├── catalogView.js        # Safe DOM builders for catalog rows, section tabs, skeletons
│   │   ├── diagnosticLogView.js  # Live Diagnostic Error Log panel renderer
│   │   └── toastManager.js       # Animated ARIA-live toast notifications
│   ├── utils/
│   │   ├── catalogFilters.js     # Real-time title/author search, section filtering, stats
│   │   ├── errorLogger.js        # Non-crashing structured logger with circular-safe cause extraction
│   │   ├── microPress.js         # Delegated [data-micro-press] pointer & keyboard press feedback
│   │   └── validators.js         # Config-driven strict input & circulation validators
│   └── main.js                   # Application bootstrap & reactive state wiring
├── tests/
│   ├── catalogFilters.test.js
│   ├── catalogService.test.js
│   ├── libraryConfig.test.js
│   └── validatorsAndLogger.test.js
├── .env                          # Default runtime configuration
├── .env.example                  # Documented environment variable contract
├── index.html                    # Semantic HTML5 shell
└── vite.config.js                # Mode-aware Vite + Rollup + Vitest configuration
```

---

## Design Notes

### 1. Vite Configuration Environments & Compile Settings (`vite.config.js`)
- **Mode-Aware Compilation**: `defineConfig(({ mode }) => ...)` inspects `mode === 'production'` to toggle compile behavior cleanly:
  - **Development (`mode === 'development'`)**: `minify: false` and `sourcemap: true` preserve readable symbols and full source line mappings for rapid debugging.
  - **Production (`mode === 'production'`)**: `minify: 'esbuild'` strips whitespace/dead code and mangles identifiers, while `sourcemap: false` avoids exposing source internals in public production artifacts.
- **Target**: `build.target` is set to `es2022` for modern native ES module execution without bloated legacy polyfills.

### 2. Absolute Path Aliases
Five explicit aliases are configured in `vite.config.js` (and mirrored in `tsconfig.json` for tooling consistency) so imports remain decoupled from directory depth:
- `@` → `src/`
- `@config` → `src/config/`
- `@services` → `src/services/`
- `@utils` → `src/utils/`
- `@assets` → `src/assets/`

Vitest automatically shares `vite.config.js`, ensuring test files resolve `@config/libraryConfig`, `@services/catalogService`, and `@utils/*` identically to browser builds.

### 3. Build Optimization & Asset Processing
- **Manual Chunk Splitting (`rollupOptions.output.manualChunks`)**:
  - `library-core`: Groups `src/config/` and `src/utils/` so stable validation, logging, and environment normalization code caches independently from UI views.
  - `catalog-services`: Isolates async fetch and normalization logic.
  - `vendor`: Isolates any third-party runtime packages if added.
- **Hashed Output Filenames**: Entry bundles (`assets/js/[name]-[hash].js`), split chunks, CSS (`assets/css/[name]-[hash].css`), and media (`assets/media/[name]-[hash][extname]`) include content hashes for immutable HTTP caching.
- **Asset Inlining (`assetsInlineLimit: 4096`)**: Imported assets smaller than `4 KiB` (such as `src/assets/library-emblem.svg`) are inlined directly as data URIs to eliminate extra round-trips, whereas larger media assets are emitted as hashed standalone files.
- **Static vs. Bundled Assets**: `public/catalog-seed.json` lives in `public/` so it stays unhashed at `/catalog-seed.json` for predictable runtime fetching (`VITE_CATALOG_ENDPOINT`), while `src/assets/library-emblem.svg` is imported as an ES module so Vite optimizes and fingerprints it.

### 4. Externalized Environment Variables
Runtime constraints live in `.env` and `.env.example` using Vite's `VITE_` prefix:
- `VITE_LIBRARY_NAME`: Displayed in `<title>`, header wordmark, and footer.
- `VITE_CATALOG_ENDPOINT`: URL passed to `fetchCatalogSeed()`.
- `VITE_DEFAULT_SECTION`: Initial section filter applied on load.
- `VITE_MAX_TITLE_LENGTH`, `VITE_MAX_AUTHOR_LENGTH`, `VITE_MAX_COPIES`: Upper limits enforced by both UI counters and `validateBookInput()`.
- `VITE_MIN_YEAR`, `VITE_MAX_YEAR`: Publication year range bounds.
- `VITE_TOAST_DURATION_MS`: Auto-dismiss duration for animated toast notifications.
- `VITE_ENABLE_SKELETON_DELAY`: Toggles the shimmer skeleton loading delay during seed fetch.

`src/config/libraryConfig.js` exposes `resolveLibraryConfig(envSource)` which parses strings, strict integers, and booleans with safe bounds and falls back to `DEFAULT_LIBRARY_CONFIG` whenever values are missing, malformed, inverted (`minYear > maxYear`), or wrong-typed.

### 5. Input Validation & Non-Crashing Error Handling
- **Strict Config-Driven Validation (`src/utils/validators.js`)**:
  - Rejects empty/whitespace strings, strings exceeding configured length limits, non-integer numbers (`NaN`, `Infinity`, floats), out-of-range years/copies, and wrong types (`null`, arrays, plain objects, booleans).
  - Enforces circulation invariants (`validateBorrowAction`, `validateReturnAction`) so unavailable or malformed records cannot decrement below `0` or exceed total copies.
- **Non-Crashing Diagnostic Logger (`src/utils/errorLogger.js`)**:
  - Every logger call (`logError`) and runtime boundary (`safeExecute`) is wrapped against secondary failures.
  - `extractRootCause()` safely traverses `Error.cause` chains up to a depth cap and serializes circular objects without throwing.
  - Recorded events include ISO timestamps, severity, error codes (`ERR_CATALOG_HTTP`, `ERR_VALIDATION_RANGE`, `ERR_CIRCULATION_UNAVAILABLE`, etc.), messages, sanitized context, and root causes—streamed live to the **Diagnostic Error Log** UI panel.
- **Safe Fetch Fallback (`src/services/catalogService.js`)**:
  - Network failures, HTTP non-2xx responses, invalid JSON syntax, or unexpected payload shapes log a structured error and return `FALLBACK_CATALOG` so the interface remains operational.

### 6. Automated Testing Strategy (`tests/`)
Vitest suites verify normal operation and hostile edge cases across 4 focused test files:
- `libraryConfig.test.js`: Missing/malformed env sources, type rejections, bounds clamping, and inverted year bounds.
- `catalogService.test.js`: Network fetch, partial malformed record skipping, HTTP errors, JSON parse failures, schema errors, and network exceptions.
- `catalogFilters.test.js`: Real-time title/author search, case-insensitive section filtering, dirty catalog arrays, and wrong-type filter inputs.
- `validatorsAndLogger.test.js`: Empty/whitespace inputs, oversized strings (`5000+` chars), out-of-range numbers, wrong types (`null`, `[]`, `{}`, `true`, `NaN`, `Infinity`, `2020.5`), circular objects in diagnostic causes, and throwing subscribers.
