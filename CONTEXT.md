# CONTEXT.md

## Introduction

Roomly is an AI-powered real-time meeting platform that combines peer-to-peer video communication (WebRTC) with an AI knowledge layer built on LangGraph, Whisper, Groq's Llama 3.3, and a Qdrant-backed Retrieval-Augmented Generation (RAG) pipeline. Roomly does not simply connect people over audio and video — it listens, transcribes, summarizes, and remembers, so that the knowledge generated inside a meeting outlives the meeting itself.

The product experience is designed to feel like a fusion of **Linear** (speed, precision, clean UI), **Notion** (structured knowledge, searchability), and **Google Meet** (frictionless real-time communication).

## Vision

Every meeting produces information — decisions, commitments, context — that is almost always lost the moment the call ends. Roomly's vision is to make meetings a durable, queryable knowledge base rather than a disposable event. A user should be able to ask, weeks later, "What did we decide about authentication?" and get a grounded, timestamped answer pulled directly from what was actually said.

Roomly aims to be the meeting layer for teams who treat their conversations as an asset, not an afterthought.

## Problem Statement

People spend a significant portion of their work week in online meetings, yet very little of what is discussed is retained in a structured, retrievable way. Today, users are forced to:

- Take manual notes while trying to stay present in the conversation
- Rely on memory to recall what was decided
- Manually track and redistribute action items after the call
- Scrub through long recordings to find a specific moment
- Re-explain context in follow-up meetings because nothing was captured

This creates lost productivity, repeated discussions, missed commitments, and knowledge that lives only in the heads of whoever happened to be paying attention.

## Why Existing Solutions Fail

| Category | Examples | Limitation |
|---|---|---|
| Video conferencing tools | Zoom, Google Meet, Microsoft Teams | Excellent at real-time communication, but treat the meeting as ephemeral. No structured memory of what was said or decided. |
| Note-taking tools | Notion, Google Docs | Require manual effort during the call, which competes with actually participating in the discussion. |
| Transcription-only tools | Otter.ai, Fireflies | Produce a transcript, but offer weak reasoning over it — no true cross-meeting semantic search, limited action-item structuring, and are bolted onto the call rather than built around it. |
| Generic AI chat tools | ChatGPT, Claude (standalone) | Not connected to the meeting itself; require manual copy-pasting of transcripts and have no persistent, per-organization meeting memory. |

None of these combine **real-time infrastructure** and **AI-native knowledge retrieval** into a single, cohesive product. Roomly is built to close that gap from the ground up rather than as an add-on.

## Proposed Solution

Roomly unifies two layers that are usually separate products:

1. **A real-time communication layer** — secure WebRTC-based video/audio rooms with chat and screen sharing, built for reliability and low latency.
2. **An AI knowledge layer** — a LangGraph-orchestrated pipeline that transcribes speech as it happens, generates rolling summaries, extracts action items and decisions, and indexes everything into a vector store so it can be semantically searched and questioned later using RAG.

The result is a meeting platform where the artifact you leave with isn't a video recording nobody rewatches — it's a structured, searchable, answerable record of what happened.

## Objectives

- Provide secure, reliable, low-latency real-time video/audio meetings
- Automatically transcribe every meeting with speaker attribution
- Generate live and post-meeting AI summaries without manual effort
- Automatically extract action items and key decisions
- Allow natural-language queries across a single meeting or an entire meeting history
- Ground every AI answer in retrievable source text with timestamps, avoiding hallucinated claims
- Deliver a premium, fast, distraction-free interface
- Build an architecture that scales from a two-person call to team-wide adoption

## Target Users

- **Software development teams** — standups, sprint planning, and technical discussions that need traceable decisions
- **Remote startups** — distributed teams that rely on async catch-up and can't afford lost context
- **Students & project groups** — group work and study sessions that benefit from searchable notes
- **Product managers** — stakeholder syncs where decisions and requirements must be tracked precisely
- **HR & interview panels** — structured interview notes and consistent post-interview review
- **Client meeting teams** — agencies and consultancies that need accurate records of client commitments

## Key Features

### Real-Time Collaboration
- Secure, access-controlled meeting rooms
- One-to-one and group video calls
- Audio/video device controls (mute, camera toggle, device switching)
- Screen sharing
- Real-time in-call chat
- Participant management (host controls, waiting room, removal)

### AI Features
- Live speech-to-text transcription during the call
- AI-generated meeting summaries (rolling and final)
- Automatic action item extraction with owners where identifiable
- Decision detection and logging
- Speaker attribution on all transcript segments
- Semantic search across a single meeting or across all past meetings
- Conversational "Ask AI" interface over meeting history

## AI Capabilities

Roomly's AI layer is built as an explicit, inspectable **LangGraph** workflow rather than a single opaque prompt. Each responsibility — transcription, chunking, embedding, storage, summarization, extraction, retrieval, and answer generation — is a distinct node in the graph, which makes the system debuggable, extensible, and resilient to partial failure.

The RAG pipeline ensures that when a user asks a question like:

> "What did we decide about authentication?"

the system does not guess from general knowledge. It retrieves the actual relevant transcript chunks from Qdrant (filtered by meeting, speaker, or time range where applicable), and asks Groq's Llama 3.3 to answer **only** using that retrieved context, returning the answer alongside the timestamp(s) and meeting(s) it came from.

## Expected Outcome

A production-quality meeting platform where:

- Teams no longer need a dedicated note-taker
- Action items are never lost in someone's personal notes
- Any past decision can be recalled in seconds with a source reference
- Onboarding a new team member includes handing them searchable access to relevant historical meetings
- Meeting time is spent on discussion, not documentation

## Future Scope

- Calendar integrations (Google Calendar, Outlook) for automatic meeting creation and scheduling
- Multi-language transcription and translation for cross-lingual teams
- Native mobile apps (iOS/Android)
- Enterprise SSO and role-based access control
- Meeting analytics dashboard (talk-time distribution, sentiment trends, recurring topics)
- Integrations with Slack, Jira, and Linear for automatic action-item syncing
- Speaker diarization improvements using dedicated voice-fingerprinting models
- Org-wide knowledge graph connecting decisions and action items across meetings over time
- Offline/local-first meeting recording with background sync
