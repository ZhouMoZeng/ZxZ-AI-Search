from pydantic import BaseModel, Field, HttpUrl


class SearchResult(BaseModel):
    id: int
    title: str
    url: HttpUrl | str
    content: str = ""
    score: float | None = None
    published_date: str | None = None


class Source(BaseModel):
    id: int
    title: str
    url: HttpUrl | str


class SearchPayload(BaseModel):
    query: str = Field(min_length=1, max_length=500)


class StreamError(BaseModel):
    message: str

