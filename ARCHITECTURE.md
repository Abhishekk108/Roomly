# ARCHITECTURE.md

## 1. System Design

### 1.1 High-Level Architecture

Roomly is composed of three cooperating layers: a React client, a **Python FastAPI** server (handling both REST APIs and WebSocket-based signaling/events on a single ASGI application), and an AI subsystem (LangGraph orchestration over Whisper, Groq Llama 3.3, and Qdrant) running inside that same server.

```mermaid
flowchart TB
    subgraph Client["Client (React + Vite + TS)"]
        UI[Meeting UI]
        RTC[WebRTC Peer Layer]
        WSC[WebSocket Client]
    end

    subgraph Server["Server (Python + FastAPI + Uvicorn)"]
        API[REST API - FastAPI Routers]
        WS[WebSocket Signaling and Events]
        AI[AI Orchestration Layer - LangGraph]
    end

    subgraph Data["Data Layer"]
        MONGO[(MongoDB)]
        QDRANT[(Qdrant Vector DB)]
    end

    subgraph External["External AI Services"]
        WHISPER[Whisper STT]
        GROQ[Groq Llama 3.3]
        EMB[all-MiniLM-L6-v2 Embeddings]
    end

    UI --> RTC
    RTC <-->|P2P Media| RTC
    UI --> WSC
    WSC <-->|Signaling / Chat / Live Transcript| WS
    UI --> API
    API --> MONGO
    WS --> AI
    AI --> WHISPER
    AI --> EMB
    AI --> GROQ
    AI --> QDRANT
    AI --> MONGO
```

### 1.2 Client-Server Architecture

- The **client** is a single-page React application responsible for UI rendering, local media capture, and establishing direct peer-to-peer WebRTC connections between participants. This layer is unchanged by the backend rewrite.
- The **server** is a single Python **FastAPI** application served by **Uvicorn** (an ASGI server). It does not relay media (WebRTC remains peer-to-peer); it exposes:
  - REST endpoints (FastAPI routers) for authentication, room management, transcripts, summaries, and AI queries
  - A native **WebSocket** endpoint for signaling, live chat, and streamed live-transcript/summary updates — replacing the previous Socket.IO layer with FastAPI's built-in `WebSocket` support and a lightweight in-memory connection manager
- The server also hosts the **AI orchestration layer**. Because LangGraph, the Whisper client, the Groq SDK, and the Qdrant client are all Python-native, the AI pipeline now runs in-process with the rest of the backend rather than as a separate integration layer — no cross-language bridging is required.
- FastAPI automatically generates interactive OpenAPI documentation at `/docs` and `/redoc`, which doubles as living API documentation during development.

### 1.3 WebRTC Signaling Flow

Signaling now happens over a single FastAPI WebSocket endpoint (`/ws/{room_code}`) rather than Socket.IO. Each client connects once per meeting and exchanges JSON messages distinguished by a `type` field.

```mermaid
sequenceDiagram
    participant A as Participant A (Client)
    participant S as Signaling Server (FastAPI WebSocket)
    participant B as Participant B (Client)

    A->>S: connect /ws/{room_code}?token=...
    S->>B: {"type": "user-joined", "user": A}
    A->>S: {"type": "offer", "sdp": ...}
    S->>B: {"type": "offer", "sdp": ...}
    B->>S: {"type": "answer", "sdp": ...}
    S->>A: {"type": "answer", "sdp": ...}
    A->>S: {"type": "ice-candidate", "candidate": ...}
    S->>B: {"type": "ice-candidate", "candidate": ...}
    B->>S: {"type": "ice-candidate", "candidate": ...}
    S->>A: {"type": "ice-candidate", "candidate": ...}
    A-->>B: Direct P2P Media Stream (audio/video)
```

The server's `ConnectionManager` tracks active WebSocket connections per `room_code` in memory and relays messages only to other participants in the same room. Once the peer connection is established, audio/video flows directly between clients (via STUN, or through a TURN relay when direct connectivity is blocked).

### 1.4 AI Pipeline

Audio captured during the call is periodically sent to the server (via the WebSocket connection or a dedicated upload endpoint), which streams it through the LangGraph pipeline: transcription → chunking → embedding → vector storage, alongside live summary and action-item generation. Because the entire pipeline runs in Python, LangGraph nodes call the Whisper, Groq, and Qdrant clients directly as native async functions.

### 1.5 LangGraph Workflow

Roomly models its AI processing as an explicit LangGraph graph rather than a single monolithic prompt call. Each node has a single responsibility, making the pipeline observable and independently testable. This maps naturally onto Python, since LangGraph is a Python-native orchestration framework.

```mermaid
flowchart LR
    A[Transcribe Audio] --> B[Chunk Transcript]
    B --> C[Generate Embeddings]
    C --> D[Store in Qdrant]
    A --> E[Update Live Summary]
    E --> F[Extract Action Items]

    G[User Query] --> H[Retrieve Context]
    H --> D
    H --> I[Generate Final Answer]
    I --> J[Grounded Answer + Citations]
```

**Node responsibilities:**

| Node | Responsibility | Python Implementation Notes |
|---|---|---|
| Transcribe Audio | Converts incoming audio chunks to text via Whisper, attaches speaker + timestamp metadata | `app/ai/whisper/transcriber.py`, uses the `openai` SDK or a local `faster-whisper` model |
| Chunk Transcript | Splits transcript text into 500–800 character semantic chunks | `app/ai/rag/chunking.py` |
| Generate Embeddings | Converts each chunk into a 384-dimension vector via `all-MiniLM-L6-v2` | `sentence-transformers` library |
| Store in Qdrant | Upserts vectors with metadata (`meetingId`, `speaker`, `timestamp`, `text`) | `qdrant-client` |
| Update Live Summary | Incrementally updates a rolling summary as new transcript segments arrive | Groq Llama 3.3 via `groq` SDK or `langchain-groq` |
| Extract Action Items | Scans recent transcript context for action items and decisions | Groq Llama 3.3 with a structured-output prompt |
| Retrieve Context | Performs vector similarity search against Qdrant for a user query | `qdrant-client` search call |
| Generate Final Answer | Passes retrieved chunks + query to Groq Llama 3.3, grounded strictly in retrieved context | `app/ai/rag/answer.py` |

Each node is defined as a Python function (sync or async) registered on a `langgraph.graph.StateGraph`, with a shared typed state object (a Pydantic model) passed between nodes.

### 1.6 RAG Architecture

```mermaid
flowchart TB
    AUDIO[Meeting Audio] --> W[Whisper]
    W --> T[Transcript]
    T --> CH[Chunking - 500 to 800 chars]
    CH --> EMB[all-MiniLM-L6-v2 Embeddings]
    EMB --> QD[(Qdrant Storage)]

    Q[User Query] --> QEMB[Embed Query]
    QEMB --> RET[Vector Retrieval from Qdrant]
    QD --> RET
    RET --> LLM[Groq Llama 3.3]
    LLM --> ANS[Grounded Answer with Timestamps]
```

Every vector stored in Qdrant carries metadata so retrieved chunks can always be traced back to their source:

- `meetingId` — which meeting the chunk came from
- `speaker` — who said it
- `timestamp` — when it was said within the meeting
- `text` — the original chunk text

---

## 2. Database

Roomly uses MongoDB as the primary datastore for structured application data (users, meetings, transcripts, chat, summaries), accessed asynchronously from FastAPI via **Beanie** (an async MongoDB ODM built on Pydantic and Motor). Qdrant remains dedicated exclusively to vector search.

### 2.1 `users`

```python
from beanie import Document
from pydantic import EmailStr
from datetime import datetime

class User(Document):
    name: str
    email: EmailStr          # unique, indexed
    password_hash: str
    avatar_url: str | None = None
    created_at: datetime
    updated_at: datetime

    class Settings:
        name = "users"
```

### 2.2 `meetings`

```python
from beanie import Document, Indexed
from pydantic import Field
from datetime import datetime
from enum import Enum

class MeetingStatus(str, Enum):
    scheduled = "scheduled"
    active = "active"
    ended = "ended"

class Meeting(Document):
    room_code: Indexed(str, unique=True)
    title: str
    host_id: str            # ref: users
    status: MeetingStatus = MeetingStatus.scheduled
    started_at: datetime | None = None
    ended_at: datetime | None = None
    created_at: datetime
    updated_at: datetime

    class Settings:
        name = "meetings"
```

### 2.3 `participants`

```python
from beanie import Document, Indexed
from datetime import datetime

class Participant(Document):
    meeting_id: Indexed(str)  # ref: meetings
    user_id: str               # ref: users
    role: str                  # "host" | "participant"
    joined_at: datetime
    left_at: datetime | None = None

    class Settings:
        name = "participants"
```

### 2.4 `transcripts`

```python
from beanie import Document, Indexed
from datetime import datetime

class Transcript(Document):
    meeting_id: Indexed(str)   # ref: meetings
    speaker_id: str             # ref: users
    text: str
    start_time: float           # seconds from meeting start
    end_time: float
    created_at: datetime

    class Settings:
        name = "transcripts"
```

### 2.5 `chatMessages`

```python
from beanie import Document, Indexed
from datetime import datetime

class ChatMessage(Document):
    meeting_id: Indexed(str)   # ref: meetings
    sender_id: str
    message: str
    created_at: datetime

    class Settings:
        name = "chatMessages"
```

### 2.6 `summaries`

```python
from beanie import Document, Indexed
from pydantic import BaseModel
from datetime import datetime

class ActionItem(BaseModel):
    text: str
    owner: str | None = None
    status: str = "open"        # "open" | "done"

class Summary(Document):
    meeting_id: Indexed(str, unique=True)  # ref: meetings
    live_summary: str = ""
    final_summary: str | None = None
    action_items: list[ActionItem] = []
    decisions: list[str] = []
    updated_at: datetime

    class Settings:
        name = "summaries"
```

### 2.7 Database Relation Diagram

```mermaid
erDiagram
    USERS ||--o{ MEETINGS : hosts
    USERS ||--o{ PARTICIPANTS : joins
    MEETINGS ||--o{ PARTICIPANTS : has
    MEETINGS ||--o{ TRANSCRIPTS : produces
    MEETINGS ||--o{ CHATMESSAGES : contains
    MEETINGS ||--|| SUMMARIES : summarized_by
    USERS ||--o{ TRANSCRIPTS : speaks_in
    USERS ||--o{ CHATMESSAGES : sends
```

---

## 3. Qdrant

- **Collection name:** `roomly_transcripts`
- **Vector dimensions:** `384` (matching `all-MiniLM-L6-v2` output)
- **Distance metric:** Cosine similarity
- **Client:** `qdrant-client` (Python), used directly from the FastAPI server and from LangGraph nodes
- **Metadata (payload) stored per vector:**
  - `meetingId` (string) — used to scope retrieval to a specific meeting when needed
  - `speaker` (string)
  - `timestamp` (number, seconds from meeting start)
  - `text` (string) — the original chunk text, returned alongside search results

Collection creation (run once, typically via a setup script such as `app/scripts/init_qdrant.py`):

```python
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams

client = QdrantClient(url="http://localhost:6333")

client.recreate_collection(
    collection_name="roomly_transcripts",
    vectors_config=VectorParams(size=384, distance=Distance.COSINE),
)
```

**Similarity search flow:** a user query is embedded using the same `all-MiniLM-L6-v2` model (via `sentence-transformers`), then a top-k (typically k=5–8) cosine similarity search is run against `roomly_transcripts`, optionally filtered by `meetingId` when the user is asking within a single meeting rather than across all meeting history.

---

## 4. Folder Structure

```
/client
  /src
    /components      # Reusable UI components (buttons, cards, modals, etc.)
    /pages            # Route-level pages (Login, Dashboard, MeetingRoom, etc.)
    /features         # Feature-scoped modules (webrtc, chat, ai-assistant, auth)
    /services         # API clients, WebSocket client setup, http wrappers
    /hooks            # Shared React hooks (useWebRTC, useMeetingSocket, useAuth)
    /store            # Global state management
    /styles           # Tailwind config extensions, global styles

/server
  /app
    main.py           # FastAPI app instance, router registration, startup/shutdown events
    /api
      /routes         # FastAPI routers: auth.py, rooms.py, meetings.py, ai.py
      /deps.py        # Shared dependencies (get_current_user, get_db, etc.)
    /core
      config.py       # pydantic-settings based configuration
      security.py     # Password hashing, JWT creation/verification
    /websocket
      connection_manager.py   # Tracks active connections per room
      handlers.py              # Message routing (offer/answer/ice/chat/etc.)
    /ai
      /langgraph      # Graph definition and node functions
        graph.py
        nodes.py
        state.py
      /rag            # Chunking, retrieval, and grounded answer generation
        chunking.py
        retrieval.py
        answer.py
      /whisper        # Whisper integration for speech-to-text
        transcriber.py
    /db
      /models         # Beanie document models (user.py, meeting.py, etc.)
      /repositories    # Data access layer wrapping Beanie queries
    /schemas          # Pydantic request/response schemas (distinct from DB models)
    /middleware        # Auth middleware, error handlers, rate limiting
    /scripts           # One-off setup scripts (e.g., init_qdrant.py)
  requirements.txt
  .env
  Dockerfile
```

**Descriptions:**

- `client/src/features` — each real-time or AI capability (WebRTC calling, chat, AI assistant sidebar) is isolated into its own feature module with its own components, hooks, and local logic. Unchanged by the backend rewrite.
- `server/app/api/routes` — one FastAPI `APIRouter` per resource, registered on the main app in `main.py`.
- `server/app/websocket` — replaces the previous Socket.IO layer; `connection_manager.py` maintains a `dict[str, list[WebSocket]]` keyed by `room_code`, and `handlers.py` dispatches incoming messages by their `type` field.
- `server/app/ai/langgraph` — defines the `StateGraph`, the shared state schema, and each node described in section 1.5.
- `server/app/ai/rag` — implements chunking, embedding calls, Qdrant queries, and prompt construction for grounded answers.
- `server/app/ai/whisper` — wraps whatever Whisper execution path is chosen (hosted API or local model).
- `server/app/db/repositories` — abstracts MongoDB access so routers and AI nodes interact with repository functions rather than Beanie models directly.

---

## 5. APIs

All REST endpoints are implemented as FastAPI routers and are automatically documented at `/docs`. Resource paths are unchanged from the original design; only the implementation language and framework differ.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create a new user account |
| POST | `/api/auth/login` | Authenticate and receive a JWT |
| GET | `/api/auth/me` | Get the current authenticated user |
| POST | `/api/rooms` | Create a new meeting room |
| GET | `/api/rooms/{code}` | Get meeting room details by room code |
| POST | `/api/rooms/{code}/join` | Join an existing meeting room |
| GET | `/api/meetings/{id}/transcript` | Get the full transcript for a meeting |
| GET | `/api/meetings/{id}/summary` | Get the summary and action items for a meeting |
| GET | `/api/meetings/{id}/chat` | Get chat history for a meeting |
| POST | `/api/ai/ask` | Ask a natural-language question (RAG) across one or all meetings |
| GET | `/api/meetings` | List past meetings for the authenticated user |

Authentication uses FastAPI's dependency-injection system: protected routes declare a `current_user: User = Depends(get_current_user)` parameter, which validates the JWT from the `Authorization: Bearer` header.

---

## 6. WebSocket Events

Signaling, chat, and live AI streaming are consolidated onto a single WebSocket endpoint: **`/ws/{room_code}`** (authenticated via a `token` query parameter or an initial auth message). Each message is a JSON object with a `type` field, replacing the previous Socket.IO named-event model.

| `type` | Direction | Description |
|---|---|---|
| `join-room` | Client → Server | Client requests to join a meeting room over the WebSocket |
| `user-joined` | Server → Client | Broadcast when a new participant joins |
| `user-left` | Server → Client | Broadcast when a participant leaves |
| `offer` | Client ↔ Server | WebRTC SDP offer relay |
| `answer` | Client ↔ Server | WebRTC SDP answer relay |
| `ice-candidate` | Client ↔ Server | ICE candidate relay |
| `chat-message` | Client ↔ Server | Send/broadcast a chat message |
| `transcript-update` | Server → Client | Streamed live transcript segment |
| `summary-update` | Server → Client | Streamed live summary update |
| `participant-status` | Client ↔ Server | Mute/camera/screen-share status change |
| `meeting-ended` | Server → Client | Notifies all clients that the meeting has ended |

The server-side `ConnectionManager` is responsible for routing each incoming message to the correct room's other participants, and for cleaning up state on disconnect (`WebSocketDisconnect`).
