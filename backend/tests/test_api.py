import json

import pytest
from httpx import ASGITransport, AsyncClient

from app.api import get_search_service, sse_event
from app.main import app
from app.schemas import SearchResult, Source
from app.services.search_service import SearchService


class FakeSearchService:
    async def search(self, query: str) -> list[SearchResult]:
        return [
            SearchResult(
                id=1,
                title="Example",
                url="https://example.com",
                content=f"Result for {query}",
                score=0.9,
            )
        ]

    async def stream_answer(self, query: str, results: list[SearchResult]):
        yield "Hello "
        yield "with citation [1]."

    async def related_questions(
        self, query: str, answer: str, results: list[SearchResult]
    ) -> list[str]:
        return [f"What about {query}?"]

    @staticmethod
    def sources_from_results(results: list[SearchResult]):
        return [Source(id=item.id, title=item.title, url=item.url) for item in results]

    @staticmethod
    def cited_sources(answer: str, results: list[SearchResult]):
        return [Source(id=item.id, title=item.title, url=item.url) for item in results]


@pytest.mark.anyio
async def test_health():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


@pytest.mark.anyio
async def test_search_stream_events():
    app.dependency_overrides[get_search_service] = lambda: FakeSearchService()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/api/search/stream", params={"query": "test"})
    app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.text
    assert "event: search" in body
    assert "event: token" in body
    assert "event: related" in body
    assert "event: done" in body


def test_sse_event_format():
    event = sse_event("token", {"text": "hi"})
    assert event.startswith("event: token\n")
    data_line = event.split("data: ", 1)[1].strip()
    assert json.loads(data_line)["text"] == "hi"


def test_cited_sources_only_include_used_references():
    results = [
        SearchResult(id=1, title="One", url="https://one.example", content="one"),
        SearchResult(id=2, title="Two", url="https://two.example", content="two"),
    ]
    sources = SearchService.cited_sources("Answer cites [2].", results)
    assert [source.id for source in sources] == [2]
