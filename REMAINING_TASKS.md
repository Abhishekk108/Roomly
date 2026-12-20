# Roomly — Remaining Tasks to Complete the Project

**Based on:** `PROJECT_STATUS.md` (snapshot 2026-12-12), `ROADMAP.md`, `ARCHITECTURE.md`
**Goal:** Take Roomly from "strong backend + disconnected client" to a deployed, verified, production-ready product.

---

## Where You Are Right Now

| Area | State |
|---|---|
| Backend (auth, rooms, WebSocket, AI, RAG) | Implemented, 19 tests passing (mocked MongoDB) |
| Client meeting-room components | Implemented, but **not mounted anywhere** |
| Client app shell (login, dashboard, routing) | **Missing** — `App.tsx` is a placeholder |
| Live services (MongoDB, Groq, Whisper, Qdrant, TURN) | **Not verified** |
| Browser end-to-end testing | **Not done** |
| Deployment, CI, monitoring | **Not started** |

**The critical path:** build the client shell (Steps 1–4) → connect real services (Step 6) → verify in the browser (Steps 7–8) → harden (Steps 9–10) → deploy (Steps 11–12).

---

## Step Overview

| # | Step | Focus | Depends on |
|---|---|---|---|
| 1 | Client routing & quick fixes | Frontend | — |
| 2 | Authentication UI & session handling | Frontend | 1 |
| 3 | Dashboard & create/join room flows | Frontend | 2 |
| 4 | Mount the meeting room & post-meeting views | Frontend | 3 |
| 5 | UX states & accessibility polish | Frontend | 4 |
| 6 | Configure live external services | Infra | — (can run in parallel with 1–5) |
| 7 | Browser end-to-end verification (single network) | QA | 4, 6 |
| 8 | TURN & cross-network WebRTC verification | Infra / QA | 7 |
| 9 | AI pipeline hardening | Backend | 6 |
| 10 | Backend hardening & automated tests | Backend | 6 |
| 11 | Production deployment, CI & monitoring | DevOps | 7–10 |
| 12 | Final smoke test, docs & roadmap cleanup | Wrap-up | 11 |

---

## Step 1 — Client Routing & Quick Fixes

**Goal:** Replace the placeholder screen with a real app skeleton.

- [x] Fix the placeholder contrast bug: `text-primary` resolves to the same dark color as the page background. Review `tailwind.config` color tokens against `UI_GUIDELINES.md` (light text on dark background)
- [x] Install a router: `npm install react-router-dom`
- [x] Set up `BrowserRouter` in `main.tsx` and define the route table in `App.tsx`:
  - `/login`
  - `/register`
  - `/` (dashboard)
  - `/room/:code` (meeting room)
  - `/meetings/:id` (post-meeting detail)
  - `*` (404 page)
- [x] Create a shared layout component (top nav, user menu, page container)
- [x] Remove the "Client foundation ready" placeholder
- [x] Confirm `npm run build` and `npm run lint` still pass

**Done:** Browser verification confirmed the dashboard, login, register, room, meeting detail, and 404 routes render at their URLs. The primary heading renders with the intended light foreground color on the dark app background.

---

## Step 2 — Authentication UI & Session Handling

**Goal:** Users can sign up, sign in, stay signed in, and sign out.

- [x] Build an API client in `client/src/services/` (axios or `fetch` wrapper) that:
  - reads the base URL from `VITE_API_URL`
  - attaches `Authorization: Bearer <token>` automatically
  - handles `401` responses by clearing the session and redirecting to `/login`
- [x] Build an auth store/context (`useAuth`): `user`, `token`, `login()`, `register()`, `logout()`, `loading`
- [x] Persist the token (localStorage is fine for now; note the XSS tradeoff vs. httpOnly cookies)
- [x] On app load, call `GET /api/auth/me` to restore the session
- [x] Build the **Register** page (name, email, password, confirm password) with validation
- [x] Build the **Login** page with inline error messages (invalid credentials, network error)
- [x] Build a `ProtectedRoute` wrapper that redirects unauthenticated users to `/login`
- [x] Redirect already-logged-in users away from `/login` and `/register`
- [x] Add a logout action in the nav

**Done when:** register → login → refresh the page → still logged in → logout works against your local FastAPI server.

---

## Step 3 — Dashboard & Create/Join Room Flows

**Goal:** A logged-in user can start or join a meeting and see past meetings.

- [x] Build the **Dashboard** page with:
  - [x] "New meeting" card/button
  - [x] "Join with code" input
  - [x] Past meetings list (from `GET /api/meetings`)
- [x] Build the **Create Room** form/modal (meeting title) → `POST /api/rooms` → navigate to `/room/{code}`
- [x] Build the **Join Room** form: normalize the code (trim, uppercase), call `GET /api/rooms/{code}` to validate, then `POST /api/rooms/{code}/join`
- [x] Handle errors: invalid code, meeting already ended, network failure
- [x] Show copy-to-clipboard for the room code / shareable link
- [x] Support deep links: visiting `/room/ABC123` while logged out → login → return to the room (preserve the redirect target)
- [x] Add empty state for "no past meetings yet"

**Done when:** one user can create a room from the dashboard and a second user (in another browser profile) can join by code.

---

## Step 4 — Mount the Meeting Room & Post-Meeting Views

**Goal:** Wire the existing `MeetingRoom.tsx` into the app and close the loop after a meeting ends.

- [x] Render `features/webrtc/MeetingRoom.tsx` at `/room/:code`, passing the room code and authenticated user
- [x] Ensure the WebSocket URL is built from env (`VITE_WS_URL`) and includes `?token=...`
- [x] Add a pre-join screen: camera/mic preview, device selection, "Join now" button
- [x] Implement **Leave** (navigate to dashboard) and **End meeting** (host only → `meeting-ended` broadcast → redirect everyone)
- [x] Handle `meeting-ended` events on non-host clients
- [x] Build the **Meeting Detail** page (`/meetings/:id`) with tabs:
  - [x] Transcript (`GET /api/meetings/{id}/transcript`)
  - [x] Summary, action items, decisions (`GET /api/meetings/{id}/summary`)
  - [x] Chat history (`GET /api/meetings/{id}/chat`)
  - [x] Ask AI scoped to this meeting
- [x] Add a global **Ask AI** entry point on the dashboard for cross-meeting questions (`POST /api/ai/ask` without a `meetingId` filter)
- [x] Make sure media tracks and the socket are fully cleaned up on unmount (no lingering camera light)

**Done when:** create → join → talk → end → land on a meeting detail page showing transcript/summary.

---

## Step 5 — UX States & Accessibility Polish

**Goal:** The app handles every non-happy-path gracefully.

- [ ] Loading skeletons for dashboard, meeting list, meeting detail
- [ ] Empty states (no meetings, no transcript yet, no action items, no chat)
- [ ] React **error boundary** at the app and meeting-room level
- [ ] Toast/notification system for API errors and success messages
- [ ] Permission-denied UI for camera, microphone, and screen-share requests (with instructions on how to re-enable)
- [ ] Connection state banner inside the room (connecting / reconnecting / disconnected)
- [ ] Responsive layout check (desktop, tablet, mobile widths) — especially the video grid and side panels
- [ ] Accessibility pass: color contrast (WCAG AA), keyboard navigation, focus rings, `aria-label` on icon-only buttons (mute, camera, share, leave)
- [ ] Audit all pages against `UI_GUIDELINES.md`

**Done when:** you can deliberately break things (deny permissions, kill the server, enter a bad code) and every case shows a clear, friendly message.

---

## Step 6 — Configure Live External Services

**Goal:** Replace test mocks with real infrastructure. Can be done in parallel with Steps 1–5.

Your automated tests use `mongomock_motor`, so none of this has been proven yet.

- [ ] **MongoDB:** create an Atlas cluster (or run via Docker), set `MONGODB_URI`, start the server and confirm Beanie initializes
- [ ] Verify the unique indexes in MongoDB (`users.email`, `meetings.room_code`, `summaries.meeting_id`) and the `chatMessages` index on `meeting_id` + `created_at`
- [ ] **Groq:** create an API key, set `GROQ_API_KEY`, confirm the Llama 3.3 model name in `core/config.py` is currently valid
- [ ] **Whisper:** choose hosted (`OPENAI_API_KEY`) vs. local (`faster-whisper`); install `ffmpeg`; confirm one real audio chunk transcribes
- [ ] **Qdrant:** start via Docker, set `QDRANT_URL` (+ `QDRANT_API_KEY` if cloud), run `python -m app.scripts.init_qdrant`
  - Note: `recreate_collection` is deprecated in recent `qdrant-client` versions and **wipes the collection if re-run**. Switch the script to "create only if it doesn't exist"
- [ ] Generate a strong `JWT_SECRET` and set `ACCESS_TOKEN_EXPIRE_MINUTES`
- [ ] Confirm `sentence-transformers` downloads `all-MiniLM-L6-v2` on first run
- [ ] Finalize `.env.example` files for both `client/` and `server/` so every variable is documented
- [ ] Do a manual smoke test through `/docs`: register → login → create room → fetch summary

**Done when:** the server boots against real services with no mocks and each provider has been hit successfully at least once.

---

## Step 7 — Browser End-to-End Verification (Single Network)

**Goal:** Prove the whole meeting flow works in real browsers. This closes the unchecked items in ROADMAP Phases 3–5.

- [ ] **Two-participant call** connects reliably (two browser profiles or devices on the same Wi-Fi)
- [ ] **Group call** with 3+ participants connects and all tiles show video/audio
- [ ] Mute/unmute and camera on/off reflect correctly on all peers
- [ ] Participant list shows live mute/camera/screen-share status
- [ ] **Screen share** starts, swaps tracks, stops cleanly, and restores the camera
- [ ] Screen share tested in Chrome, Firefox, and Safari
- [ ] **Chat** broadcasts in real time, stays scoped to one room (open two rooms simultaneously and confirm no cross-room leaks), and persists after refresh
- [ ] **Reconnect:** drop and restore a participant's network → confirm the app recovers
- [ ] **Live transcript** appears with correct speaker labels and acceptable latency
- [ ] Transcript accuracy with multiple people talking
- [ ] **Live summary** updates at a sensible cadence
- [ ] **End meeting** → final summary, action items, and decisions are generated and saved
- [ ] **Ask AI** answers with correct, grounded citations (meeting + timestamp)
- [ ] Record bugs in a list and fix them before moving on

**Done when:** you can run one complete meeting from join to Ask AI without manual intervention.

---

## Step 8 — TURN & Cross-Network WebRTC Verification

**Goal:** Make calls work for users behind strict NATs and firewalls. STUN alone does not prove this.

- [ ] Choose a TURN provider (managed: Metered / Twilio / Xirsys; or self-hosted `coturn` via Docker)
- [ ] Provision credentials and set `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` in `server/.env`
- [ ] Expose ICE server config to the client via a small authenticated endpoint (e.g. `GET /api/config/ice-servers`) — preferably with short-lived credentials rather than hardcoding secrets into the client bundle
- [ ] Add public STUN servers plus the TURN entry to the client `RTCPeerConnection` config
- [ ] Set up `ngrok` (or similar) for HTTPS testing of camera/mic on a second device
- [ ] Test a call between **two different networks** (e.g. laptop on Wi-Fi + phone on mobile data)
- [ ] Force relay mode (`iceTransportPolicy: "relay"`) in a test build to prove TURN is actually carrying media
- [ ] Verify WebSocket origin checks work with the tunnel/real origin

**Done when:** a call succeeds across networks and relay-only mode also succeeds.

---

## Step 9 — AI Pipeline Hardening

**Goal:** Make the AI layer resilient, cost-aware, and tuned.

- [ ] Add retries with exponential backoff (`tenacity`) around Groq and Whisper/OpenAI calls
- [ ] Handle provider failures gracefully: if summarization fails, the meeting must still continue and the transcript must still save
- [ ] Add timeouts to every external call
- [ ] Add rate limiting on AI endpoints (`slowapi`) — especially `POST /api/ai/ask`
- [ ] Make audio chunk interval/size configurable in env; tune for latency vs. accuracy
- [ ] Decide on temp audio storage (local temp dir for dev, object storage for production) and clean up files after processing
- [ ] Guard against very short/silent chunks (skip Whisper calls on silence to save cost and avoid hallucinated text)
- [ ] Throttle live-summary updates (e.g. every N segments or N seconds) to control Groq usage
- [ ] Ensure embedding model loads **once** at startup, not per request
- [ ] Verify retrieval quality with realistic multi-meeting data; tune top-k and chunk size if needed
- [ ] Confirm "grounded" behavior: when retrieval returns nothing relevant, the answer says it doesn't know rather than guessing
- [ ] Add basic usage logging (tokens/requests per meeting) so you can estimate cost

**Done when:** killing or throttling an AI provider mid-meeting does not break the call or lose transcript data.

---

## Step 10 — Backend Hardening & Automated Tests

**Goal:** Increase confidence beyond the current 19 mocked tests.

- [ ] Add global exception handlers in FastAPI for consistent JSON error responses
- [ ] Enforce WebSocket auth and origin checks (reject invalid tokens and unknown origins)
- [ ] Authorization checks: only host can end a meeting; only participants can read a meeting's transcript, chat, and summary
- [ ] Input validation and size limits (chat message length, audio chunk size, room title)
- [ ] Add tests for:
  - WebSocket join/leave, offer/answer/ICE relay, room isolation
  - Chat persistence and history endpoint
  - Authorization failures (403/401 paths)
  - AI nodes with the LLM/Whisper clients mocked
  - RAG retrieval filtering by `meetingId`
- [ ] Add an integration test profile that runs against real MongoDB/Qdrant containers (docker compose)
- [ ] Add a `docker-compose.yml` for local dev (MongoDB + Qdrant + optional coturn)
- [ ] Add client tests (Vitest + React Testing Library) for auth flow and key components
- [ ] Add a Playwright (or Cypress) smoke test: login → create room → see meeting room
- [ ] Ensure `ruff`, `black --check`, and `pytest` all pass cleanly

**Done when:** a fresh clone can run `docker compose up` and the full test suite passes.

---

## Step 11 — Production Deployment, CI & Monitoring

**Goal:** Ship it.

### Architecture decision to make first

> ⚠️ The `ConnectionManager` stores WebSocket connections **in memory**. If you run multiple Gunicorn/Uvicorn workers (or multiple instances), users in the same room can land on different processes and won't see each other's signaling messages.
>
> **Options:** (a) run a **single worker** for now (simplest, fine for early scale), or (b) add **Redis pub/sub** as a broadcast backbone before scaling out.

### Tasks

- [ ] Write the server `Dockerfile` (Python base image; Gunicorn + `UvicornWorker`; respect the single-worker decision above)
- [ ] Freeze dependencies (`pip freeze`, or adopt `poetry` / `pip-tools`) for reproducible builds
- [ ] Deploy the **server** (Render / Railway / Fly.io) — confirm WebSocket support and no aggressive idle timeouts on the platform
- [ ] Deploy the **client** (Vercel or equivalent) with production `VITE_API_URL` and `VITE_WS_URL` (`wss://`)
- [ ] Set all production env vars: `MONGODB_URI`, `JWT_SECRET`, `GROQ_API_KEY`, `OPENAI_API_KEY`, `QDRANT_URL`, `QDRANT_API_KEY`, `TURN_*`, allowed origins
- [ ] Use managed Qdrant Cloud and MongoDB Atlas (production tier, IP allow-list, backups)
- [ ] Provision a production-grade managed TURN service
- [ ] Configure custom domain + HTTPS/WSS certificates
- [ ] Lock down CORS and WebSocket origins to the production client domain
- [ ] Decide whether `/docs` and `/redoc` stay public or are disabled in production
- [ ] Set up **GitHub Actions CI**: client (`lint`, `build`, tests) and server (`ruff`, `black --check`, `pytest`) on every push/PR
- [ ] Add structured (JSON) logging with request IDs
- [ ] Add **Sentry** (`sentry-sdk[fastapi]` on the server, Sentry SDK on the client) and confirm a test error is captured
- [ ] Add uptime monitoring on `/api/health`
- [ ] Set up automated MongoDB backups and document the restore process

**Done when:** pushing to `main` runs CI and the app is live on a public HTTPS URL.

---

## Step 12 — Final Smoke Test, Docs & Roadmap Cleanup

**Goal:** Confirm production works and leave the repo in a clean, honest state.

- [ ] Full production smoke test: register → login → create room → join from a second device on a different network → talk → live transcript → live summary → end meeting → final summary/action items → Ask AI with citations
- [ ] Verify a test error shows up in Sentry
- [ ] Confirm secrets are not committed (scan git history; rotate any that leaked)
- [ ] Write a proper top-level `README.md`: what Roomly is, architecture diagram, local setup, env vars, how to run tests, how to deploy
- [ ] Update `ROADMAP.md` checkboxes to match reality — in particular, review Phases 3, 4, and 5 where items were checked without browser/live-service verification
- [ ] Update `PROJECT_STATUS.md` with a new snapshot and verification table
- [ ] Tag a `v1.0.0` release

**Done when:** a stranger could clone the repo, follow the README, and run Roomly locally or open the live URL and hold a meeting.

---

## Suggested Order of Attack

```
Week 1:   Step 1 → 2 → 3   (client shell, auth, dashboard)   | Step 6 in parallel (services)
Week 2:   Step 4 → 5       (meeting room + polish)            | Step 7 (E2E verification)
Week 3:   Step 8 → 9 → 10  (TURN, AI hardening, tests)
Week 4:   Step 11 → 12     (deploy, CI, monitoring, wrap-up)
```

Timelines are rough and assume one developer working part-time; adjust to your pace.

---

## Definition of "Done" for Roomly v1

- [ ] A new user can sign up, create a meeting, and invite someone by code
- [ ] Two or more users on **different networks** can see and hear each other
- [ ] Chat, screen sharing, and mute/camera controls work in Chrome, Firefox, and Safari
- [ ] Live transcript with speaker labels is shown during the call
- [ ] A rolling summary is shown during the call, and a final summary, action items, and decisions are saved at the end
- [ ] "Ask AI" returns grounded answers with meeting + timestamp citations, within one meeting and across all meetings
- [ ] AI-provider failures never break a call
- [ ] CI is green, the app is deployed on HTTPS/WSS, and errors are monitored
