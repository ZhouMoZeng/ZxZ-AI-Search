import asyncio
import json
import os
import re
from collections.abc import AsyncIterator
from typing import Any

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langchain_tavily import TavilySearch

from app.config import Settings
from app.schemas import SearchResult, Source


SYSTEM_PROMPT = """You are ZxZ-ai-search, a careful AI research assistant.
Answer in the same language as the user's question.
Use only the provided search context for factual claims.
Every factual sentence that depends on the context must include source citations like [1] or [2].
If sources disagree or are weak, say so directly.
End with a concise synthesis, not a generic disclaimer."""


RELATED_PROMPT = """Based on the user's query, the final answer, and the sources,
generate 3 to 5 concise follow-up questions in the same language as the user.
Return JSON only in this shape: {"questions":["..."]}."""


class MissingConfigurationError(RuntimeError):
    pass


class SearchService:
    def __init__(self, settings: Settings):
        self.settings = settings

    async def search(self, query: str) -> list[SearchResult]:
        if not self.settings.tavily_api_key:
            raise MissingConfigurationError("Missing TAVILY_API_KEY. Add it to backend/.env.")

        os.environ["TAVILY_API_KEY"] = self.settings.tavily_api_key
        search_depths = [self.settings.tavily_search_depth]
        if self.settings.tavily_search_depth != "basic":
            search_depths.append("basic")

        last_error = ""
        for search_depth in search_depths:
            tool = TavilySearch(
                max_results=self.settings.tavily_max_results,
                topic="general",
                search_depth=search_depth,
                include_answer=False,
                include_raw_content=False,
            )
            response = await asyncio.to_thread(tool.invoke, {"query": query})
            if isinstance(response, dict) and response.get("error"):
                last_error = str(response["error"])
                continue
            results = self._normalize_results(response)
            if results:
                return results

        if last_error:
            raise RuntimeError(f"Tavily search failed: {last_error}")
        return []

    async def stream_answer(
        self, query: str, results: list[SearchResult]
    ) -> AsyncIterator[str]:
        if not self.settings.deepseek_api_key:
            raise MissingConfigurationError("Missing DEEPSEEK_API_KEY. Add it to backend/.env.")

        llm = ChatOpenAI(
            model=self.settings.deepseek_model,
            api_key=self.settings.deepseek_api_key,
            base_url=self.settings.deepseek_base_url,
            temperature=self.settings.deepseek_temperature,
            streaming=True,
        )
        async for chunk in llm.astream(self._answer_messages(query, results)):
            content = chunk.content
            if isinstance(content, str) and content:
                yield content

    async def complete_answer(self, query: str, results: list[SearchResult]) -> str:
        if not self.settings.deepseek_api_key:
            raise MissingConfigurationError("Missing DEEPSEEK_API_KEY. Add it to backend/.env.")

        llm = ChatOpenAI(
            model=self.settings.deepseek_model,
            api_key=self.settings.deepseek_api_key,
            base_url=self.settings.deepseek_base_url,
            temperature=self.settings.deepseek_temperature,
        )
        response = await llm.ainvoke(self._answer_messages(query, results))
        return response.content if isinstance(response.content, str) else ""

    async def related_questions(
        self, query: str, answer: str, results: list[SearchResult]
    ) -> list[str]:
        if not self.settings.deepseek_api_key:
            return self._fallback_related_questions(query)

        llm = ChatOpenAI(
            model=self.settings.deepseek_model,
            api_key=self.settings.deepseek_api_key,
            base_url=self.settings.deepseek_base_url,
            temperature=0.4,
        )
        messages = [
            SystemMessage(content=RELATED_PROMPT),
            HumanMessage(
                content=(
                    f"User query: {query}\n\n"
                    f"Answer:\n{answer}\n\n"
                    f"Sources:\n{self._build_context(results, max_chars_per_result=260)}"
                )
            ),
        ]
        response = await llm.ainvoke(messages)
        content = response.content if isinstance(response.content, str) else ""
        try:
            parsed = json.loads(self._strip_json_fence(content))
            questions = parsed.get("questions", [])
            return [str(item).strip() for item in questions if str(item).strip()][:5]
        except json.JSONDecodeError:
            return self._fallback_related_questions(query)

    @staticmethod
    def sources_from_results(results: list[SearchResult]) -> list[Source]:
        return [Source(id=item.id, title=item.title, url=item.url) for item in results]

    @staticmethod
    def cited_sources(answer: str, results: list[SearchResult]) -> list[Source]:
        cited_ids = {int(match) for match in re.findall(r"\[(\d+)\]", answer)}
        if not cited_ids:
            return SearchService.sources_from_results(results)
        return [
            Source(id=item.id, title=item.title, url=item.url)
            for item in results
            if item.id in cited_ids
        ]

    @staticmethod
    def chunk_text(text: str, size: int = 24) -> list[str]:
        return [text[index : index + size] for index in range(0, len(text), size)]

    @staticmethod
    def _fallback_related_questions(query: str) -> list[str]:
        return [
            f"What are the latest developments in {query}?",
            f"Which sources are most useful for researching {query} further?",
            f"What practical impact could {query} have for users?",
        ]

    @staticmethod
    def _normalize_results(response: Any) -> list[SearchResult]:
        raw_results = response.get("results", response) if isinstance(response, dict) else response
        if not isinstance(raw_results, list):
            return []

        results: list[SearchResult] = []
        for index, item in enumerate(raw_results, start=1):
            if not isinstance(item, dict):
                continue
            url = str(item.get("url") or "")
            if not url:
                continue
            results.append(
                SearchResult(
                    id=index,
                    title=str(item.get("title") or item.get("url") or f"Source {index}"),
                    url=url,
                    content=str(item.get("content") or item.get("raw_content") or ""),
                    score=item.get("score"),
                    published_date=item.get("published_date"),
                )
            )
        return results

    @staticmethod
    def _build_context(
        results: list[SearchResult], max_chars_per_result: int = 900
    ) -> str:
        blocks = []
        for item in results:
            content = item.content.replace("\n", " ").strip()
            if len(content) > max_chars_per_result:
                content = content[:max_chars_per_result].rstrip() + "..."
            blocks.append(
                f"[{item.id}] {item.title}\nURL: {item.url}\nContent: {content}"
            )
        return "\n\n".join(blocks)

    @staticmethod
    def _answer_messages(query: str, results: list[SearchResult]) -> list[SystemMessage | HumanMessage]:
        context = SearchService._build_context(results)
        return [
            SystemMessage(content=SYSTEM_PROMPT),
            HumanMessage(
                content=(
                    f"User question:\n{query}\n\n"
                    f"Search context:\n{context}\n\n"
                    "Write a clear answer with numbered citations."
                )
            ),
        ]

    @staticmethod
    def _strip_json_fence(content: str) -> str:
        stripped = content.strip()
        if stripped.startswith("```"):
            stripped = re.sub(r"^```(?:json)?\s*", "", stripped)
            stripped = re.sub(r"\s*```$", "", stripped)
        return stripped.strip()
