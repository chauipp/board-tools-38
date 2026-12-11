# Board Tools

Board Tools is a collaborative idea-mapping and game-design workspace. The repository is split into two application workspaces plus shared code:

- `client/` - React + Vite frontend
- `server/` - Express + Socket.IO + MongoDB backend
- `shared/` - plain ESM constants used by both client and server (no dependencies, no DOM or Node APIs)
- `docs/` - product design, research, recipes, and implementation history

## Local setup

Install dependencies once in each workspace:

```powershell
cd client
npm install
cd ..\server
npm install
```

Copy `client/.env.example` and `server/.env.example` to local env files, then fill in the required OAuth, MongoDB, session, and storage settings. Never commit `.env` files.

## Development

Run the backend and frontend in separate terminals:

```powershell
cd server
npm run dev
```

```powershell
cd client
npm run dev
```

The normal development ports are client `7155` and server `3345`.

## Verification

Run everything CI runs, from the repository root:

```powershell
npm run verify
```

`verify` runs, in order: client lint (ESLint, react-hooks rules only), the i18n catalog check (`client/i18n-check.mjs`: every string in the code is in `src/locales/*/messages.po` and has an `en` translation — fix with `npm run i18n:extract` in `client/`), the type check (`tsc` with `client/tsconfig.json`: only files starting with `// @ts-check` are checked, using JSDoc types — the first step toward TypeScript; add the line to a file once it passes), client unit tests, client build, every smoke scenario, and server tests. GitHub Actions (`.github/workflows/ci.yml`) runs it on Node 22 for every pull request and push to `main`.

Individual steps:

```powershell
cd client
npm run lint
npm test
npm run build
npm run test:smoke
cd ..\server
npm test
```

### Smoke scenarios

`npm run test:smoke` builds `client/src/__smoke__/` and runs every scenario, each in its own process with a fresh JSDOM. To run one scenario (after the smoke build has run at least once):

```powershell
cd client
$env:SMOKE_ONLY="tree-panel"; node smoke-run.mjs
```

Scenarios: `source-checks`, `board`, `concurrent-nudge`, `game-design-panels`, `pointer-input`, `tree-panel`, `workspace`, `card-images`, `dialogs`, `viewer`, `layers`, `onboarding`. `source-checks` reads CSS/JSX source files and runs directly in `client/smoke-run.mjs`; the others are files in `client/src/__smoke__/scenarios/`. Add a new one as `client/src/__smoke__/scenarios/<name>.jsx` exporting `async function run(log)`, then register it in `client/src/__smoke__/entry.jsx` and in `SCENARIOS` in `client/smoke-run.mjs`.

## Code map

### Client (`client/src`)

- `pages/IdeaMap.jsx` - composes the board: calls the hooks below and renders the board components. Loaded lazily, like `pages/Calculator.jsx`.
- `lib/useBoardStore.js` - the single write path for a board: load, `preview`/`commit`, save queue (`lib/save-queue.js`), undo history (`lib/history.js`), remote updates, snapshots.
- `lib/useCamera.js` - pan/zoom state, kept outside the board; `lib/useCameraControls.js` holds the camera actions and the follow (screen pinning) loop.
- `lib/use<Domain>.js` - one hook per area: `useBoardSelection`, `useBoardFilters`, `useBadgesAndPalette`, `useEdgeInteractions`, `useGroupInteractions`, `useNodeInteractions`, `useNodeMedia`, `useDrawingSelection` (owns `useInk`), `useTextTool`, `useTreeLayout`, `usePresentation`, `useGameDesignBoard`, `useBoardKeyboard`, `useSelectionActions`, `useViewportInput`, `useEdgeLayerHandlers`, `useBoardItemHandlers`, `useBoardImportExport`, `usePageTitle` (browser tab title).
- Board plumbing hooks: `useWorkspaceInspectors` (panel/inspector flags from the per-user workspace state), `useBoardUiState` (plain UI state), `useBoardRefs` (shared refs), `useBoardDerived` (render-only derived values), `useBoardSync` (workspace camera/inspector sync, snapshots list, `?card=` jump), `usePresenceSync` (selection/edge-draft/camera broadcasts), `useViewportGestures` (page-level DOM listeners).
- `lib/bind-all.js` - gives every domain hook the IdeaMap functions/refs it needs but that exist only after it is called.
- `lib/drag-session.js` - `startDrag()` for every pointer drag (Pointer Events: mouse, pen and touch share one path; `pointercancel` ends the drag); `lib/useStableHandlers.js` - fixed-identity handler objects for memoized cards and frames.
- `lib/board-context.js` - read-only `{ store, selection, camera, edgeMotion, layers }` context for the board components.
- Work / Play layers (data in `shared/board-layers.js`):
  - `lib/board-layers.js` - pure board edits and the invariants `repairLayers` keeps (a connector in a layer needs both its cards in that layer; frames have no layer; `playStartId` is a Play card). `store.commit` runs it and stamps items created in Play mode.
  - `lib/play-flow.js` - connector numbers of the Play layer (`computePlayFlow`: start card, back connectors, depth, `3a`/`3b` letters, `?`). Pure and memoized; numbers are never stored.
  - `lib/play-badges.js` - where the number circles sit on the connectors so that they overlap neither each other nor the arrowheads.
  - `lib/useBoardLayers.js` - the viewed layer and the other layer's opacity (personal, `lib/layer-prefs.js`, localStorage), plus the add/remove/start actions the board components call.
  - Drawing: `components/EdgeLayer.jsx` (Play connectors, number circles), `components/board/BoardCanvas.jsx` (dimmed items can only be added to the viewed layer: hover + click, or two taps on touch), `styles/board/layers.css`.
- Help for first-time users:
  - `components/board/BoardHints.jsx` (empty-board block with the "add first card" button), `components/board/ModeHint.jsx` (what the active tool expects next, with an exit button), `components/board/HelpSheet.jsx` (shortcuts and gestures, `?`; its key list is hand-copied from `lib/useBoardKeyboard.js`).
  - `components/TipLayer.jsx` - app-wide tooltip that reads the existing `title` attributes (hover, keyboard focus, long-press on touch); `lib/tip-text.js` splits the trailing shortcut and places the tip. `data-tip-side` on a container picks the side.
  - `components/board/CardSelectBar.jsx` - action bar above the one selected card (Edit, Connect, Color, Status, `⋯` = the context menu); `BoardCanvas.jsx` decides which card is `solo`.
  - `lib/coach-tips.js` (pure rules), `lib/useCoachTips.js`, `components/board/CoachTip.jsx` - contextual tips, each shown once when the board crosses a milestone during the session. Seen tips, the "off" switch and the tool-rail labels (`lib/rail-prefs.js`) are per device in localStorage, not in the per-board workspace state.
  - Sample boards: the create dialog in `pages/BoardList.jsx` offers a blank board or a sample for the chosen board kind. Sample ids per kind live in `shared/board-kinds.js` (`BOARD_TEMPLATE_IDS`); their content (cards, connectors, frames, in Vietnamese and English) is in `server/board-templates.js`, checked by `server/board-templates.test.js`.
- `lib/dialogs.js` + `components/DialogHost.jsx` - the app's own confirm dialog, copy dialog and self-dismissing notices (`confirmDialog`, `copyDialog`, `notify`), callable from components, hooks and plain functions. Use these instead of `window.confirm` / `alert` / `prompt`. The host is mounted once in `main.jsx` (and in the smoke harness).
- UI wording (Vietnamese / English): thẻ / card, dây nối / connector, khung / frame, bảng / board, bản lưu / snapshot. Use one term per thing in both catalogs.
- `lib/game-design/` - game-design logic by domain; `lib/game-design.js` re-exports it.
- `lib/api.js` - HTTP calls go through `request()` (exceptions: `logout`, which only needs the network round trip, and the PDF upload in `lib/useNodeMedia.js`).
- `components/board/` - board UI pieces (top bar, canvas, docks, popovers, …).
- `components/board/card-type-ui.jsx` - fixed card types on Game Design boards: labels, icons, and the parts `IdeaCard` draws per type in the Compact and Fancy styles (CSS in `styles/board/card-types.css`). Below 50% zoom Fancy cards draw a lighter version (`.canvas.ct-lod`: flat colors, no shadows or small details, same size).
- `components/game-design/` - game-design panels (loaded lazily from the edit dock).
- `styles/board/` - board CSS split by area; `styles/board/index.css` imports them in an order that matters.
- `__smoke__/` - smoke harness and scenarios (see above).

### Server (`server`)

- `index.js` - bootstrap only: config → MongoDB → app → Socket.IO → listen.
- `config.js` - loads `.env` once and checks required environment variables.
- `app.js` - builds the Express app; API routers are mounted before static files.
- `routes/` - `auth`, `calculator`, `boards`, `board-files`, `board-snapshots`, `board-members` (plus `workspace.js` at the root).
- `realtime/` - Socket.IO handshake, presence, broadcasts, and the live ink / geometry / laser sanitizers. `broadcast.js` + `board-state-cache.js`: `board:update` carries only the diff against the last broadcast state (full board when the server has no state at the exact previous `updatedAt`).
- `validation/` - board payload and game-design validation (`board-payload.js` re-exports them).
- `board-fields.js`, `board-templates.js`, `board-access.js`, `http.js` (`asyncRoute`) - shared server helpers.
- `jobs/quota-cron.js` - PDF quota job.
- `inline-images.js` - turns legacy base64 card images (`node.image = "data:..."`) into stored files (`node.imageFile`); used by board PUT, snapshot restore and `npm run migrate:images` (dry run by default, `-- --go` to write).

### Shared (`shared`)

- `ink-kinds.js` - stroke/shape kinds; `game-design-limits.js` - game-design limits, relation ids and status lists. Edit these once; client and server both import them.
- `card-types.js` - fixed card types of Game Design boards (game, chapter, map, puzzle, character, boss, note; the game card uses the card image as its cover; its progress is typed in or computed by `client/src/lib/game-progress.js`): ids, per-type fields, `node.typeFields` validation and cleanup. Cards store the id in `node.type`; ids not in the list count as "no type". Boards can also add their own types (`board.cardTypes`, counter `nextCardTypeId`, referenced as `node.type = "custom-<id>"`); those have only a name, icon and color, and always draw Compact. Pure helpers: `client/src/lib/custom-card-types.js`.
- `sketch.js` - sketch cards: a normal card with `node.sketch` (`bg` + strokes in the sheet's own 320×200 coordinates, so moving/resizing the card moves/scales the drawing), limits, validation and `sketchPathD` (shared by the card SVG and PNG export). Drawing UI: `client/src/components/board/SketchPaper.jsx`.
- `board-files.js` - files attached to cards (PDFs and card images): allowed image types, size limit, fileId format, file URL.
- `board-diff.js` - `board:update` diff format (compute/apply). Server computes it, client (`client/src/lib/remote-mirror.js`) applies it onto its mirror of the server board and re-fetches the full board on a version gap.
- `board-layers.js` - the two board layers, Work and Play: layer ids and the `layers` field of cards and connectors (missing = Work only, so boards from before the feature load and save unchanged). The Play start card is `board.playStartId`; `edge.playBack` overrides whether a Play connector goes back.
- `board-fields.js` - board content fields and `BOARD_COLLECTIONS` (each list field paired with its id counter). The server re-exports it (`server/board-fields.js`); the client reads `MAX_RECENT_SAVE_IDS` (`client/src/lib/save-queue.js`) and the field lists that `client/src/lib/rebase.js` walks.
- `game-design-limits.js` also holds `ISO_DATE_RE` (YYYY-MM-DD dates) and the follow-up limits.
- `live-events.js` - Socket.IO event names (`SOCKET_EVENTS`); `live-limits.js` - live packet caps (moving strokes, coordinate range).
- `workspace-fields.js` - per-user workspace state: toggles and their defaults, dock panel names, camera bounds.
- `board-snapshots.js` - snapshot limits (kept per board, label length).

## Deployment

Render deploys from the repository root using `render.yaml` (so `shared/` is available to both builds); the server serves the built frontend from `client/dist`.
