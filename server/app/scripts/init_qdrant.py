"""Initialize the Roomly transcript Qdrant collection."""

import asyncio

from app.ai.rag.retrieval import ensure_collection


async def main() -> None:
    if await ensure_collection():
        print("Qdrant collection 'roomly_transcripts' is ready.")
    else:
        print("Could not connect to Qdrant. Verify QDRANT_URL and the server.")


if __name__ == "__main__":
    asyncio.run(main())
