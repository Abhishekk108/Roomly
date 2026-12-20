<div align="center">

# Roomly

### Real-time meetings. Intelligent insights.

[![License](https://img.shields.io/badge/license-MIT-6366F1)](#license)
[![Python](https://img.shields.io/badge/python-3.11%2B-3B82F6)](#installation)
[![FastAPI](https://img.shields.io/badge/backend-FastAPI-22C55E)](#tech-stack)
[![LangGraph](https://img.shields.io/badge/AI-LangGraph%20%2B%20RAG-818CF8)](#ai-workflow)

</div>

---

## Overview

**Roomly** is an AI-powered real-time meeting platform that combines **WebRTC** video calling with a **LangGraph-orchestrated AI pipeline**, built on a **Python FastAPI** backend, to turn every conversation into searchable, structured knowledge.

Roomly doesn't just host your meeting — it transcribes it live, summarizes it, extracts action items and decisions, and lets you ask natural-language questions about any past meeting using Retrieval-Augmented Generation (RAG), with answers grounded in the actual transcript and cited with timestamps.

> "What did we decide about authentication?" — and Roomly answers, with sources.

## Features

- 🔒 Secure, shareable meeting rooms
- 🎥 One-to-one and group video calls via WebRTC
- 🖥️ Screen sharing and real-time in-call chat
- 📝 Live speech-to-text transcription with speaker attribution
- 🧠 AI-generated live and final meeting summaries
- ✅ Automatic action item and decision extraction
- 🔍 Semantic search across a single meeting or your entire meeting history
- 💬 Conversational "Ask AI" interface grounded in your real meeting data

## Architecture Overview

Roomly's server is a single **FastAPI** application (served by Uvicorn) that handles authentication, room management, and WebRTC signaling over a native WebSocket endpoint, while media flows peer-to-peer between clients. Meeting audio is processed through a LangGraph pipeline — Whisper for transcription, chunking and embedding via `all-MiniLM-L6-v2`, storage in Qdrant, and grounded answer generation via Groq's Llama 3.3. Because LangGraph, Whisper, and the Qdrant client are all Python-native, the entire AI pipeline runs in-process with the rest of the backend.

```mermaid
flowchart LR
    Client[React Client] <-->|WebSocket: Signaling and Events| Server[FastAPI + Uvicorn]
    Client <-->|P2P Media| Client
    Server --> Mongo[(MongoDB)]
    Server --> AI[LangGraph AI Pipeline]
    AI --> Whisper[Whisper STT]
    AI --> Qdrant[(Qdrant Vector DB)]
    AI --> Groq[Groq Llama 3.3]
```

Full system design, database schemas, and API/WebSocket references live in [`ARCHITECTURE.md`](./ARCHITECTURE.md).

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, TypeScript, Tailwind CSS, native WebSocket client, WebRTC |
| Backend | Python, FastAPI, Uvicorn, native WebSockets, Beanie (MongoDB ODM) |
| AI | LangGraph, Whisper (STT), Groq Llama 3.3, all-MiniLM-L6-v2 (Embeddings), Qdrant (Vector DB) |

## Screenshots

> Screenshots coming soon.

| Meeting Room | Live Transcript & AI Summary | Ask AI |
|---|---|---|
| `screenshot-meeting-room.png` | `screenshot-ai-summary.png` | `screenshot-ask-ai.png` |

## Folder Structure

```
/client
  /src
    /components
    /pages
    /features
    /services
/server
  /app
    main.py
    /api
      /routes
    /core
    /websocket
    /ai
      /langgraph
      /rag
      /whisper
    /db
      /models
      /repositories
    /schemas
    /scripts
  requirements.txt
```

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the full annotated folder structure.

## Installation

```bash
# Clone the repository
git clone https://github.com/your-org/roomly.git
cd roomly

# Set up the Python backend
cd server
python -m venv venv
source venv/bin/activate      # On Windows: venv\Scripts\activate
pip install -r requirements.txt

# Set up the client
cd ../client
npm install
```


## Environment Variables

Create a `.env` file in `/server` with the following:

```env
# Server
PORT=8000
CLIENT_URL=http://localhost:5173

# Auth
JWT_SECRET=your_jwt_secret
ACCESS_TOKEN_EXPIRE_MINUTES=10080

# Database
MONGODB_URI=your_mongodb_connection_string

# WebRTC
TURN_URL=your_turn_server_url
TURN_USERNAME=your_turn_username
TURN_CREDENTIAL=your_turn_credential

# AI - Transcription
OPENAI_API_KEY=your_openai_or_whisper_api_key

# AI - LLM
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=llama-3.3-70b-versatile

# AI - Vector Store
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=your_qdrant_api_key
```

Create a `.env` file in `/client` with:

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_URL=ws://localhost:8000
```

## Running Locally

```bash
# Start Qdrant (required for AI search)
docker run -p 6333:6333 qdrant/qdrant

# One-time: initialize the Qdrant collection
cd server
source venv/bin/activate
python -m app.scripts.init_qdrant

# Start the FastAPI server
uvicorn app.main:app --reload --port 8000

# Start the client (in a separate terminal)
cd client
npm run dev
```

The client will be available at `http://localhost:5173`, the server at `http://localhost:8000`, and interactive API docs at `http://localhost:8000/docs`.

## AI Workflow

Roomly models its AI processing as an explicit **LangGraph** graph, rather than a single opaque prompt — a natural fit given LangGraph's Python-native design:

```mermaid
flowchart LR
    A[Transcribe Audio] --> B[Chunk Transcript]
    B --> C[Generate Embeddings]
    C --> D[Store in Qdrant]
    A --> E[Update Live Summary]
    E --> F[Extract Action Items]
```

Each node — transcription, chunking, embedding, storage, summarization, and extraction — is defined as an independent Python function on a shared `StateGraph`, making the pipeline testable and observable in isolation.

## RAG Explanation

When a user asks a question, Roomly does not answer from general knowledge. It:

1. Embeds the query using `all-MiniLM-L6-v2` (`sentence-transformers`)
2. Performs a vector similarity search against Qdrant via `qdrant-client` (optionally scoped to a specific meeting)
3. Passes the retrieved transcript chunks — with their `meetingId`, `speaker`, and `timestamp` metadata — to Groq's Llama 3.3
4. Generates an answer that is **grounded strictly in retrieved context**, returned alongside its source citations

```mermaid
flowchart TB
    Q[User Query] --> E[Embed Query]
    E --> R[Retrieve from Qdrant]
    R --> L[Groq Llama 3.3]
    L --> A[Grounded Answer + Citations]
```

## Future Improvements

- Calendar integrations (Google Calendar, Outlook)
- Multi-language transcription and translation
- Native mobile apps
- Enterprise SSO and role-based access control
- Meeting analytics dashboard
- Slack/Jira/Linear integration for action-item syncing

## Contributors

| Name | Role |
|---|---|
| — | Maintainer |

Contributions are welcome — please open an issue or pull request.

## License

This project is licensed under the [MIT License](./LICENSE).
