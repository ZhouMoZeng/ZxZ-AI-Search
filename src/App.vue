<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import MarkdownIt from "markdown-it";
import hljs from "highlight.js";
import {
  ArrowUpRight,
  Clock3,
  ExternalLink,
  History,
  LoaderCircle,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from "lucide-vue-next";
import DesktopPet from "./components/DesktopPet.vue";

type SearchResult = {
  id: number;
  title: string;
  url: string;
  content: string;
  score?: number | null;
  published_date?: string | null;
};

type Source = {
  id: number;
  title: string;
  url: string;
};

type SseMessage = {
  event: string;
  data: Record<string, unknown>;
};

const APP_NAME = "ZxZ-ai-search";
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
const HISTORY_KEY = "zxz-ai-search-history";
const THEME_KEY = "zxz-ai-search-theme";

const query = ref("");
const activeQuery = ref("");
const answer = ref("");
const results = ref<SearchResult[]>([]);
const sources = ref<Source[]>([]);
const related = ref<string[]>([]);
const history = ref<string[]>([]);
const isSearching = ref(false);
const errorMessage = ref("");
const abortController = ref<AbortController | null>(null);
const answerPanel = ref<HTMLElement | null>(null);
const theme = ref<"light" | "dark">("light");

const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  highlight(code: string, language: string) {
    if (language && hljs.getLanguage(language)) {
      return hljs.highlight(code, { language }).value;
    }
    return hljs.highlightAuto(code).value;
  },
});

const renderedAnswer = computed(() => md.render(answer.value || ""));
const hasSearched = computed(() => Boolean(activeQuery.value || results.value.length));
const statusText = computed(() => {
  if (errorMessage.value) return "搜索遇到问题";
  if (isSearching.value && !results.value.length) return "正在联网搜索";
  if (isSearching.value) return "DeepSeek V4 正在分析";
  if (answer.value) return "回答已完成";
  return "准备搜索";
});

onMounted(() => {
  const saved = localStorage.getItem(HISTORY_KEY);
  if (saved) {
    try {
      history.value = JSON.parse(saved);
    } catch {
      history.value = [];
    }
  }

  const savedTheme = localStorage.getItem(THEME_KEY);
  if (savedTheme === "dark" || savedTheme === "light") {
    theme.value = savedTheme;
  }
});

async function startSearch(nextQuery = query.value) {
  const trimmed = nextQuery.trim();
  if (!trimmed || isSearching.value) return;

  abortController.value?.abort();
  abortController.value = new AbortController();
  query.value = trimmed;
  activeQuery.value = trimmed;
  answer.value = "";
  results.value = [];
  sources.value = [];
  related.value = [];
  errorMessage.value = "";
  isSearching.value = true;
  saveHistory(trimmed);

  try {
    const url = `${API_BASE_URL}/api/search/stream?query=${encodeURIComponent(trimmed)}`;
    const response = await fetch(url, {
      signal: abortController.value.signal,
      headers: { Accept: "text/event-stream" },
    });

    if (!response.ok || !response.body) {
      throw new Error(`请求失败：${response.status}`);
    }

    await readSseStream(response.body);
  } catch (error) {
    if ((error as Error).name !== "AbortError") {
      errorMessage.value = (error as Error).message || "搜索失败，请稍后重试。";
    }
  } finally {
    isSearching.value = false;
    abortController.value = null;
  }
}

async function readSseStream(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split("\n\n");
    buffer = parts.pop() || "";
    for (const part of parts) {
      const message = parseSse(part);
      if (message) await handleSseMessage(message);
    }
  }

  if (buffer.trim()) {
    const message = parseSse(buffer);
    if (message) await handleSseMessage(message);
  }
}

function parseSse(chunk: string): SseMessage | null {
  const lines = chunk.split(/\r?\n/);
  const event = lines.find((line) => line.startsWith("event: "))?.slice(7);
  const data = lines
    .filter((line) => line.startsWith("data: "))
    .map((line) => line.slice(6))
    .join("\n");

  if (!event || !data) return null;
  return { event, data: JSON.parse(data) };
}

async function handleSseMessage(message: SseMessage) {
  if (message.event === "search") {
    results.value = (message.data.results as SearchResult[]) || [];
  }

  if (message.event === "token") {
    answer.value += String(message.data.text || "");
    await nextTick();
    answerPanel.value?.scrollTo({ top: answerPanel.value.scrollHeight, behavior: "smooth" });
  }

  if (message.event === "related") {
    related.value = (message.data.questions as string[]) || [];
  }

  if (message.event === "done") {
    sources.value = (message.data.sources as Source[]) || [];
    related.value = (message.data.related as string[]) || related.value;
  }

  if (message.event === "error") {
    errorMessage.value = String(message.data.message || "搜索失败，请检查后端配置。");
  }
}

function saveHistory(value: string) {
  history.value = [value, ...history.value.filter((item) => item !== value)].slice(0, 10);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history.value));
}

function removeHistory(item: string) {
  history.value = history.value.filter((entry) => entry !== item);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history.value));
}

function clearHistory() {
  history.value = [];
  localStorage.removeItem(HISTORY_KEY);
}

function setTheme(nextTheme: "light" | "dark") {
  theme.value = nextTheme;
  localStorage.setItem(THEME_KEY, nextTheme);
}

function stopSearch() {
  abortController.value?.abort();
  isSearching.value = false;
}

function hostName(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
</script>

<template>
  <main :class="['app-shell', `${theme}-theme`, { 'results-mode': hasSearched }]">
    <div class="theme-switch" role="group" aria-label="背景色切换">
      <button
        :class="{ active: theme === 'light' }"
        :aria-pressed="theme === 'light'"
        title="淡色背景"
        @click="setTheme('light')"
      >
        <Sun :size="16" />
      </button>
      <button
        :class="{ active: theme === 'dark' }"
        :aria-pressed="theme === 'dark'"
        title="黑夜背景"
        @click="setTheme('dark')"
      >
        <Moon :size="16" />
      </button>
    </div>
    <DesktopPet />

    <section v-if="!hasSearched" class="home-view">
      <div class="brand-mark" aria-hidden="true">
        <Sparkles :size="28" />
      </div>
      <h1>{{ APP_NAME }}</h1>
      <p class="home-subtitle">联网搜索最新信息，再由 DeepSeek V4 生成带引用的答案。</p>

      <form class="hero-search" @submit.prevent="startSearch()">
        <Search class="search-icon" :size="22" aria-hidden="true" />
        <label class="sr-only" for="home-search">输入你的问题</label>
        <textarea
          id="home-search"
          v-model="query"
          rows="1"
          placeholder="问一个需要最新信息的问题..."
          @keydown.enter.exact.prevent="startSearch()"
        />
        <button class="icon-button primary" :disabled="!query.trim() || isSearching" title="开始搜索">
          <LoaderCircle v-if="isSearching" class="spin" :size="20" />
          <ArrowUpRight v-else :size="20" />
        </button>
      </form>

      <div v-if="history.length" class="home-history-wrap" aria-label="搜索历史">
        <div class="home-history">
          <div v-for="item in history.slice(0, 5)" :key="item" class="home-history-chip">
            <button class="home-history-search" :title="`重新搜索：${item}`" @click="startSearch(item)">
              <Clock3 :size="15" />
              <span>{{ item }}</span>
            </button>
            <button class="home-history-delete" :aria-label="`删除历史记录：${item}`" title="删除记录" @click="removeHistory(item)">
              <X :size="14" />
            </button>
          </div>
        </div>
        <button class="home-history-clear" @click="clearHistory">清空记录</button>
      </div>
    </section>

    <section v-else class="results-view">
      <header class="topbar">
        <button class="wordmark" @click="activeQuery = ''; query = ''">
          <Sparkles :size="20" />
          <span>{{ APP_NAME }}</span>
        </button>
        <form class="compact-search" @submit.prevent="startSearch()">
          <Search :size="18" aria-hidden="true" />
          <label class="sr-only" for="result-search">继续搜索</label>
          <input id="result-search" v-model="query" placeholder="继续搜索..." />
          <button class="icon-button primary" :disabled="!query.trim() || isSearching" title="搜索">
            <LoaderCircle v-if="isSearching" class="spin" :size="18" />
            <ArrowUpRight v-else :size="18" />
          </button>
        </form>
      </header>

      <div class="content-grid">
        <article class="answer-column">
          <div class="query-row">
            <div>
              <p class="eyebrow">{{ statusText }}</p>
              <h2>{{ activeQuery }}</h2>
            </div>
            <button v-if="isSearching" class="stop-button" @click="stopSearch">停止</button>
          </div>

          <section class="answer-panel" ref="answerPanel">
            <div v-if="!answer && !errorMessage" class="loading-answer">
              <LoaderCircle class="spin" :size="22" />
              <span>{{ statusText }}...</span>
            </div>
            <p v-if="errorMessage" class="error-message">{{ errorMessage }}</p>
            <div v-if="answer" class="markdown-body" v-html="renderedAnswer"></div>
          </section>

          <section v-if="sources.length" class="sources-section">
            <h3>引用来源</h3>
            <a v-for="source in sources" :key="source.id" :href="source.url" target="_blank" rel="noreferrer">
              <span class="source-index">[{{ source.id }}]</span>
              <span>{{ source.title }}</span>
              <ExternalLink :size="15" />
            </a>
          </section>

          <section v-if="related.length" class="related-section">
            <h3>相关问题</h3>
            <button v-for="item in related" :key="item" @click="startSearch(item)">
              {{ item }}
            </button>
          </section>

          <section class="results-list">
            <h3>搜索结果</h3>
            <article v-for="result in results" :key="result.id" class="result-item">
              <div class="result-meta">
                <span>{{ result.id }}</span>
                <span>{{ hostName(result.url) }}</span>
                <span v-if="result.published_date">{{ result.published_date }}</span>
              </div>
              <a :href="result.url" target="_blank" rel="noreferrer">
                {{ result.title }}
                <ExternalLink :size="15" />
              </a>
              <p>{{ result.content }}</p>
            </article>
          </section>
        </article>

        <aside class="side-column">
          <section class="side-panel">
            <div class="side-heading">
              <History :size="18" />
              <h3>搜索历史</h3>
            </div>
            <div v-if="history.length" class="history-list">
              <div v-for="item in history" :key="item" class="history-item">
                <button @click="startSearch(item)">{{ item }}</button>
                <button class="clear-item" title="删除历史" @click="removeHistory(item)">
                  <X :size="14" />
                </button>
              </div>
            </div>
            <p v-else class="muted">暂无历史记录</p>
          </section>

          <section class="side-panel compact-sources">
            <h3>本次来源</h3>
            <a v-for="result in results.slice(0, 8)" :key="result.id" :href="result.url" target="_blank" rel="noreferrer">
              <span>{{ result.id }}</span>
              <strong>{{ hostName(result.url) }}</strong>
            </a>
          </section>
        </aside>
      </div>
    </section>
  </main>
</template>
