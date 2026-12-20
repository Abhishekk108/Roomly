# Roomly

AI-powered meeting platform that turns real-time conversations into searchable knowledge.

Roomly combines peer-to-peer video meetings (WebRTC) with live transcription, AI summaries, action-item extraction, and Retrieval-Augmented Generation (RAG), so you can ask questions about any meeting after it ends and get answers grounded in the transcript with timestamps.

**Status:** under active development. The backend (auth, rooms, WebSocket signaling, transcription, summaries, RAG) is implemented and covered by automated tests with a mocked database. The client app shell and meeting-room integration are in progress. Live-service integration, cross-network WebRTC verification, and deployment are not yet complete.

## Features

- Create and join meetings with shareable room codes
- Group video and audio, screen sharing, and in-meeting chat over WebRTC
- Live speech-to-text with speaker attribution and timestamps (Whisper)
- Live and final meeting summaries, action items, and decisions (Groq Llama 3.3)
- Ask AI: natural-language questions over one meeting or the full history, with source citations (Qdrant + RAG)
- JWT authentication and a meeting history dashboard

## Architecture

```mermaid
flowchart LR
    Client["React client<br/>WebRTC + WebSocket"] <-->|"REST + /ws/{room_code}"| Server["FastAPI server"]
    Server --> AI["LangGraph pipeline"]
    AI --> Whisper["Whisper"]
    AI --> Groq["Groq Llama 3.3"]
    AI --> Embed["all-MiniLM-L6-v2"]
    Server --> Mongo[("MongoDB")]
    AI --> Qdrant[("Qdrant")]
    Client <-->|"P2P media (STUN/TURN)"| Client
```

The server handles signaling only; audio and video flow directly between peers. Audio chunks are sent over the WebSocket, transcribed, chunked (500 to 800 characters), embedded (384-dim), and stored in the `roomly_transcripts` Qdrant collection with `meetingId`, `speaker`, `timestamp`, and `text` metadata. Questions are embedded, matched against that collection (optionally filtered by meeting), and answered by Llama 3.3 using only the retrieved context.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Realtime | WebRTC, WebSocket |
| Backend | Python, FastAPI, Uvicorn |
| Database | MongoDB (Beanie), Qdrant |
| AI | LangGraph, Whisper, Groq Llama 3.3, Sentence Transformers |
| Auth | JWT |

## Getting Started

**Prerequisites:** Python 3.11+, Node.js, Docker, MongoDB (local or Atlas), and API keys for the AI services.

```bash
git clone https://github.com/Abhishekk108/Roomly.git
cd Roomly
```

**Backend**

```bash
cd server
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

**Frontend**

```bash
cd client
npm install
```

**Environment variables**

`server/.env`

```env
PORT=8000
CLIENT_URL=http://localhost:5173
JWT_SECRET=your_secure_jwt_secret
ACCESS_TOKEN_EXPIRE_MINUTES=10080
MONGODB_URI=your_mongodb_connection_string
MONGODB_DATABASE=roomly
OPENAI_API_KEY=your_openai_api_key
WHISPER_MODEL=whisper-1
AUDIO_CHUNK_INTERVAL_SECONDS=5
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=llama-3.3-70b-versatile
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=
EMBEDDING_MODEL=all-MiniLM-L6-v2
PRELOAD_EMBEDDINGS=true
TURN_URL=
TURN_USERNAME=
TURN_CREDENTIAL=
```

`client/.env`

```env
VITE_API_URL=http://localhost:8000
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_URL=ws://localhost:8000
```

**Run**

```bash
# MongoDB and Qdrant
docker compose up -d

# Initialize the vector collection (safe to re-run)
cd server && python -m app.scripts.init_qdrant

# Backend
uvicorn app.main:app --reload --port 8000

# Frontend (in a second terminal)
cd client && npm run dev
```

App: `http://localhost:5173` | API docs: `http://localhost:8000/docs`

## API

REST endpoints are documented interactively at `/docs`. Main groups:

- `/api/auth`: register, login, current user
- `/api/rooms`: create, get, join
- `/api/meetings`: history, transcript, summary, chat
- `/api/ai/ask`: RAG question answering

Realtime signaling, chat, and live transcript/summary updates use `ws://<host>/ws/{room_code}`.

## Testing

```bash
cd server && python -m pytest -v
cd client && npm run lint && npm run build
```

Backend tests use a mocked MongoDB. Integration tests against live services are not yet included.

## Roadmap

- Finish client auth, dashboard, and meeting-room flows
- Verify live services and cross-network WebRTC with TURN
- AI pipeline hardening (retries, rate limits, failure isolation)
- CI with GitHub Actions, production deployment, monitoring
- Calendar integrations

## Contributing

Fork the repository, create a feature branch, test your changes, and open a pull request.

## License

MIT. See [LICENSE](./LICENSE).

Developed by [Abhishek Kalimath](https://github.com/Abhishekk108)