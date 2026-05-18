import json
from collections.abc import AsyncIterator

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse

from app.config import Settings, get_settings
from app.schemas import StreamError
from app.services.search_service import MissingConfigurationError, SearchService

router = APIRouter(prefix="/api")


def get_search_service(settings: Settings = Depends(get_settings)) -> SearchService:
    return SearchService(settings)


def sse_event(event: str, data: object) -> str:
    payload = json.dumps(data, ensure_ascii=False)
    return f"event: {event}\ndata: {payload}\n\n"


@router.get("/search/stream")
async def search_stream(
    query: str = Query(min_length=1, max_length=500),
    service: SearchService = Depends(get_search_service),
) -> StreamingResponse:
    async def generate() -> AsyncIterator[str]:
        try:
            results = await service.search(query)
            yield sse_event(
                "search",
                {"query": query, "results": [item.model_dump(mode="json") for item in results]},
            )

            answer_parts: list[str] = []
            try:
                async for token in service.stream_answer(query, results):
                    answer_parts.append(token)
                    yield sse_event("token", {"text": token})
            except Exception:
                answer_parts.clear()
                answer = await service.complete_answer(query, results)
                for token in service.chunk_text(answer):
                    answer_parts.append(token)
                    yield sse_event("token", {"text": token})

            answer = "".join(answer_parts)
            related = await service.related_questions(query, answer, results)
            yield sse_event("related", {"questions": related})
            yield sse_event(
                "done",
                {
                    "answer": answer,
                    "sources": [
                        item.model_dump(mode="json")
                        for item in service.cited_sources(answer, results)
                    ],
                    "related": related,
                },
            )
        except MissingConfigurationError as exc:
            yield sse_event("error", StreamError(message=str(exc)).model_dump())
        except Exception as exc:  # pragma: no cover - defensive SSE envelope
            yield sse_event(
                "error",
                StreamError(message=f"Search failed: {exc}").model_dump(),
            )

    headers = {
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
    }
    return StreamingResponse(generate(), media_type="text/event-stream", headers=headers)
