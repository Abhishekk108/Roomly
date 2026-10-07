# ROADMAP.md

This roadmap breaks Roomly's build-out into 8 sequential phases, using a **Python FastAPI** backend throughout. Each phase includes the feature goal, the technical work involved, and — critically — a **Developer Tasks** checklist covering anything that requires manual setup on your end (API keys, services, environment variables, infrastructure) rather than assuming it already exists.

Check items off as you go to track real implementation progress, not just planning progress.

---

## Phase 1 — Project Setup

### Goal
Establish the foundational project structure, tooling, and local development environment for both the client and the FastAPI server.

### Features
- Project scaffolding for `client` and `server`
- Shared linting/formatting configuration
- Local development environment ready to run

### Technical Tasks
- Initialize `client` with Vite + React + TypeScript
- Initialize `server` as a Python package with a FastAPI app in `app/main.py`
- Configure Tailwind CSS in the client
- Set up `ruff` and `black` for Python linting/formatting, and ESLint/Prettier for the client
- Configure environment loading on the server via `pydantic-settings`
- Set up a basic health-check route (`GET /api/health`)
- Configure a dev script to run Uvicorn with hot reload (`uvicorn app.main:app --reload`)

### Deliverables
- Runnable client and FastAPI server skeletons
- Shared code style enforced via lint rules on both sides
- `.env.example` file documenting all required variables
- Interactive API docs available at `/docs`

### Developer Tasks
- [ ] Install Python 3.11+ and Node.js (LTS)
- [ ] Install Docker Desktop (needed later for MongoDB/Qdrant)
- [ ] Create a GitHub repository for Roomly
- [ ] Create a Python virtual environment in `/server` (`python -m venv venv`) and activate it
- [ ] Create `requirements.txt` in `/server` with initial dependencies (`fastapi`, `uvicorn[standard]`, `pydantic-settings`)
- [ ] Install server dependencies (`pip install -r requirements.txt`)
- [ ] Create `client/.env` and `server/.env` from `.env.example`
- [ ] Install client dependencies (`npm install` in `/client`)
- [ ] Verify client dev server runs (`npm run dev`)
- [ ] Verify FastAPI server runs and `/docs` loads correctly

### Checklist
- [x] Client scaffold created
- [x] FastAPI server scaffold created
- [x] Tailwind configured
- [x] Linting/formatting configured on both client and server
- [x] Health-check endpoint working end-to-end

---

## Phase 2 — Authentication & Rooms

### Goal
Allow users to sign up, log in, and create/join meeting rooms securely.

### Features
- Email/password authentication
- JWT-based session management
- Room creation with unique, shareable room codes
- Room access control (host vs. participant)

### Technical Tasks
- Build the `User` Beanie document model
- Implement password hashing with `passlib[bcrypt]`
- Implement JWT issuance/verification using `python-jose` (or `PyJWT`)
- Build `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` FastAPI routes
- Build the `Meeting` Beanie document model
- Implement room code generation (short unique identifier)
- Build `POST /api/rooms`, `GET /api/rooms/{code}`, `POST /api/rooms/{code}/join`
- Implement a `get_current_user` FastAPI dependency for route protection

### Deliverables
- Working signup/login flow
- Authenticated room creation and joining
- JWT-protected API routes, verifiable via `/docs`

### Developer Tasks
- [ ] Create a MongoDB Atlas cluster (or run MongoDB locally via Docker)
- [ ] Add `MONGODB_URI` to `server/.env`
- [ ] Add `pymongo`, `motor`, and `beanie` to `requirements.txt` and install them
- [ ] Add `passlib[bcrypt]` and `python-jose[cryptography]` to `requirements.txt` and install them
- [ ] Generate a strong `JWT_SECRET` and add it to `server/.env`
- [ ] Set `JWT_EXPIRES_IN` (or `ACCESS_TOKEN_EXPIRE_MINUTES`) in `server/.env`
- [ ] Initialize Beanie with all document models on FastAPI startup (`@app.on_event("startup")` or lifespan handler)
- [ ] Create the unique index on `users.email` (handled automatically by Beanie's `Indexed(..., unique=True)`, but verify it in MongoDB)
- [ ] Configure CORS in FastAPI (`CORSMiddleware`) to allow the client's local URL
- [ ] Test registration and login flow via the auto-generated `/docs` UI

### Checklist
- [x] User registration works
- [x] User login returns a valid JWT
- [x] Protected routes reject requests without a valid token
- [x] Room creation generates a unique code
- [x] Room joining validates the code and adds the participant

---

## Phase 3 — WebRTC Video Calling

### Goal
Enable real-time peer-to-peer audio/video calling inside a Roomly meeting room, signaled through a FastAPI WebSocket endpoint.

### Features
- Camera/microphone access and preview
- Peer-to-peer video/audio connection between participants
- Mute/unmute, camera on/off controls
- Connection state handling (connecting, connected, reconnecting, disconnected)

### Technical Tasks
- Implement the `/ws/{room_code}` WebSocket endpoint in FastAPI
- Build a `ConnectionManager` class to track active connections per room and broadcast messages
- Implement message routing by `type` (`offer`, `answer`, `ice-candidate`, `user-joined`, `user-left`)
- Implement `RTCPeerConnection` logic on the client (unchanged — this is entirely client-side)
- Build a `useWebRTC` hook to manage local/remote streams
- Implement STUN server configuration for NAT traversal on the client
- Implement TURN server fallback for restrictive networks
- Build meeting room UI with video tiles and control bar
- Handle participant disconnect cleanup via FastAPI's `WebSocketDisconnect` exception

### Deliverables
- Two or more users can join a room and see/hear each other in real time
- Mute and camera toggling work correctly
- Graceful handling of disconnects and reconnects

### Developer Tasks
- [ ] Decide on a TURN provider (self-hosted `coturn` via Docker, or a managed service like Twilio/Metered/Xirsys)
- [ ] Provision TURN credentials
- [ ] Add `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` to `server/.env` (exposed to the client via a small config endpoint or client-side env vars)
- [ ] Add public STUN server URLs to the client WebRTC config
- [ ] Set up `ngrok` (or similar) for local HTTPS testing, since browsers require HTTPS for camera/mic access outside `localhost`
- [ ] Test a call between two different networks (not just two tabs on the same machine) to confirm TURN fallback works
- [ ] Configure FastAPI `CORSMiddleware` and WebSocket origin checks to match the deployed/local client origin
- [ ] Test the WebSocket endpoint directly with a tool like `wscat` or the browser DevTools console before wiring up the full client

### Checklist
- [x] WebSocket endpoint exchanges offers/answers/ICE candidates correctly
- [ ] Two-participant call connects reliably
- [ ] Group calls (3+ participants) connect correctly
- [ ] TURN fallback verified on a restrictive network
- [ ] Mute/camera controls work as expected

---

## Phase 4 — Chat & Screen Sharing

### Goal
Add real-time in-call chat and screen sharing to complement video calling.

### Features
- Real-time text chat scoped to the meeting room
- Chat history persistence for the duration of (and after) the meeting
- Screen sharing as an additional media track
- Participant list with live status indicators

### Technical Tasks
- Build the `ChatMessage` Beanie document model
- Extend the WebSocket message handler to support `chat-message` and `participant-status` types
- Build chat panel UI with message list and input
- Implement `getDisplayMedia` for screen sharing (client-side, unchanged)
- Handle swapping the outgoing video track between camera and screen share
- Build participant list UI with mute/screen-share status indicators
- Add a REST endpoint (`GET /api/meetings/{id}/chat`) to fetch persisted chat history

### Deliverables
- Working real-time chat within a meeting
- Working screen share visible to all participants
- Persisted chat history retrievable after the meeting ends

### Developer Tasks
- [ ] Confirm MongoDB indexes on `chatMessages` (by `meeting_id`, `created_at`) — declare via Beanie `Settings` if not automatic
- [ ] Verify the `ConnectionManager` correctly scopes chat broadcasts to a single `room_code` and doesn't leak across rooms
- [ ] Test screen sharing across Chrome, Firefox, and Safari (client-side API differences exist)
- [ ] Add browser permission handling/UI fallback for denied screen-share requests

### Checklist
- [ ] Chat messages broadcast to all participants in real time
- [ ] Chat history persists and loads correctly via the REST endpoint
- [ ] Screen sharing starts/stops cleanly and swaps tracks correctly
- [ ] Participant list reflects live mute/screen-share state

---

## Phase 5 — AI Transcription

### Goal
Capture meeting audio and produce a real-time, speaker-attributed transcript using Whisper, running natively in Python.

### Features
- Live speech-to-text transcription during the call
- Speaker attribution per transcript segment
- Transcript persistence tied to the meeting record

### Technical Tasks
- Build the `Transcript` Beanie document model
- Implement audio capture/chunking on the client (e.g., `MediaRecorder`), sent to the server over the WebSocket or a dedicated upload route
- Build `app/ai/whisper/transcriber.py` wrapping either the hosted Whisper API (`openai` SDK) or a local model (`faster-whisper`)
- Implement the "Transcribe Audio" LangGraph node, calling the transcriber
- Map transcript segments to speakers using participant/session metadata tracked by the `ConnectionManager`
- Stream partial transcript updates to the client via `transcript-update` WebSocket messages
- Persist finalized transcript segments to MongoDB via the transcript repository

### Deliverables
- Live transcript visible during the meeting
- Full transcript with speaker labels stored per meeting

### Developer Tasks
- [ ] Choose a Whisper provider: OpenAI's hosted Whisper API, or a local model via `faster-whisper`/`openai-whisper`
- [ ] Create an OpenAI API key (if using the hosted API)
- [ ] Add `OPENAI_API_KEY` (or `WHISPER_API_KEY`) to `server/.env`
- [ ] Add the chosen Whisper package (`openai` or `faster-whisper`) to `requirements.txt` and install it
- [ ] Install `ffmpeg` on the server machine (or in the Docker image) for audio format conversion
- [ ] Decide on and configure temporary audio storage (local temp dir for dev; S3/object storage for production)
- [ ] Set audio chunk interval/size in `server/.env` or config (balance latency vs. accuracy)
- [ ] Test transcription accuracy with multiple simultaneous speakers

### Checklist
- [ ] Audio is captured and chunked correctly on the client
- [ ] Whisper integration returns accurate transcript text
- [ ] Speaker attribution is correctly mapped to transcript segments
- [ ] Live transcript streams to the UI with acceptable latency
- [ ] Transcript is persisted and retrievable after the meeting

---

## Phase 6 — Summaries & Action Items

### Goal
Turn the raw transcript into structured, useful output: rolling summaries, a final summary, action items, and detected decisions — orchestrated via LangGraph.

### Features
- Live rolling summary updated as the meeting progresses
- Final post-meeting summary
- Automatic action item extraction (with owner, where identifiable)
- Automatic decision detection and logging

### Technical Tasks
- Build the `Summary` Beanie document model (including the embedded `ActionItem` schema)
- Implement the "Update Live Summary" LangGraph node
- Implement the "Extract Action Items" LangGraph node
- Design prompt templates for summarization and extraction, called via the `groq` SDK (or `langchain-groq`)
- Build `GET /api/meetings/{id}/summary` to fetch summaries and action items
- Build UI panels for live summary, action items, and decisions

### Deliverables
- Rolling AI summary visible during the meeting
- Structured action items list generated automatically after the meeting
- Decision log generated automatically after the meeting

### Developer Tasks
- [ ] Create a Groq API key
- [ ] Add `GROQ_API_KEY` to `server/.env`
- [ ] Add `langgraph`, `langchain-groq` (or `groq`), and `pydantic` to `requirements.txt` and install them
- [ ] Configure the Groq Llama 3.3 model name in `server/app/core/config.py`
- [ ] Write and iterate on summarization and extraction prompt templates
- [ ] Add rate-limit/error handling around Groq API calls (retries, backoff) using a library like `tenacity`
- [ ] Add the MongoDB index on `summaries.meeting_id` (unique) — declare via Beanie `Settings`

### Checklist
- [ ] Live summary updates at a reasonable cadence during the call
- [ ] Final summary is generated correctly at meeting end
- [ ] Action items are extracted with reasonable accuracy
- [ ] Decisions are correctly identified and logged
- [ ] Summary/action item data is persisted and retrievable via the REST API

---

## Phase 7 — RAG Search

### Goal
Enable semantic search and natural-language question answering across a single meeting or the full meeting history, grounded in retrieved transcript chunks.

### Features
- Chunking and embedding of transcript text
- Vector storage and retrieval via Qdrant
- "Ask AI" interface for natural-language queries
- Grounded answers with meeting/timestamp citations

### Technical Tasks
- Implement the "Chunk Transcript" LangGraph node (`app/ai/rag/chunking.py`, 500–800 character chunks)
- Implement the "Generate Embeddings" LangGraph node using `sentence-transformers` (`all-MiniLM-L6-v2`)
- Implement the "Store in Qdrant" LangGraph node, storing `meetingId`, `speaker`, `timestamp`, and `text` as payload
- Implement the "Retrieve Context" LangGraph node (`app/ai/rag/retrieval.py`), with optional filtering by `meetingId`
- Implement the "Generate Final Answer" LangGraph node (`app/ai/rag/answer.py`), grounded strictly in retrieved chunks via Groq Llama 3.3
- Build `POST /api/ai/ask`
- Build the "Ask AI" sidebar UI with source citations

### Deliverables
- Working semantic search across meeting transcripts
- Working "Ask AI" feature that answers questions with grounded, cited responses

### Developer Tasks
- [ ] Run Qdrant locally via Docker (`docker run -p 6333:6333 qdrant/qdrant`)
- [ ] Add `QDRANT_URL` (and `QDRANT_API_KEY` if using Qdrant Cloud) to `server/.env`
- [ ] Add `qdrant-client` and `sentence-transformers` to `requirements.txt` and install them
- [ ] Run the collection-init script (`python -m app.scripts.init_qdrant`) to create `roomly_transcripts` with vector size `384` and cosine similarity
- [ ] Verify the `sentence-transformers` model downloads correctly on first run (requires network access once, then caches locally)
- [ ] Test retrieval quality with sample queries against seeded transcript data
- [ ] Add metadata filtering support (by `meetingId`) to retrieval queries using Qdrant's `Filter`/`FieldCondition`

### Checklist
- [ ] Transcript chunks are embedded and stored in Qdrant correctly
- [ ] Metadata (`meetingId`, `speaker`, `timestamp`) is attached to every vector
- [ ] Semantic search returns relevant chunks for test queries
- [ ] "Ask AI" answers are grounded in retrieved context, not hallucinated
- [ ] Answers display correct source meeting/timestamp citations

---

## Phase 8 — Deployment & Polish

### Goal
Prepare Roomly for production deployment, harden reliability, and polish the overall experience.

### Features
- Production deployment of client and FastAPI server
- Environment-specific configuration
- Performance and UX polish
- Monitoring and error tracking

### Technical Tasks
- Add loading skeletons and empty states across the UI
- Add error boundaries and user-facing error handling on the client
- Add global exception handlers in FastAPI for consistent error responses
- Optimize WebRTC reconnection logic for flaky networks
- Add rate limiting on AI-related API endpoints (e.g., via `slowapi`)
- Write a Dockerfile for the FastAPI server (Python base image, `gunicorn` with `uvicorn.workers.UvicornWorker` for production)
- Set up a CI pipeline (lint with `ruff`, format-check with `black`, run `pytest`, build on push)
- Configure structured logging and basic monitoring

### Deliverables
- Publicly deployed, production-ready Roomly instance
- CI pipeline running on every push
- Monitoring/error tracking in place

### Developer Tasks
- [ ] Create a Vercel (or equivalent) project for the client
- [ ] Create a Render/Railway/Fly.io (or equivalent) project for the FastAPI server
- [ ] Freeze production dependencies (`pip freeze > requirements.txt` or adopt `poetry`/`pip-tools` for reproducible builds)
- [ ] Set all production environment variables on both platforms (`MONGODB_URI`, `JWT_SECRET`, `GROQ_API_KEY`, `OPENAI_API_KEY`, `QDRANT_URL`, `QDRANT_API_KEY`, `TURN_*`)
- [ ] Point the client's API base URL and WebSocket URL to the production server
- [ ] Configure CORS and WebSocket origin checks on the server for the production client domain
- [ ] Provision a production-grade TURN server (managed service recommended over self-hosted for production)
- [ ] Set up a custom domain and HTTPS/WSS certificates
- [ ] Set up GitHub Actions (or equivalent) for CI, including a `ruff`/`black`/`pytest` job
- [ ] Configure an error-tracking service (e.g., Sentry, with `sentry-sdk[fastapi]`) and add its DSN to environment variables
- [ ] Run a full end-to-end smoke test in the production environment

### Checklist
- [ ] Client deployed and accessible via production URL
- [ ] FastAPI server deployed and accessible via production URL (with `/docs` reachable or disabled per your security policy)
- [ ] All environment variables correctly configured in production
- [ ] End-to-end meeting flow (join → talk → transcribe → summarize → ask AI) verified in production
- [ ] CI pipeline passes on the main branch
- [ ] Monitoring/error tracking confirmed to capture a test error
