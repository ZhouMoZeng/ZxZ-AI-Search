import { computed, nextTick, onMounted, ref } from "vue";
import MarkdownIt from "markdown-it";
import hljs from "highlight.js";
import { ArrowUpRight, Clock3, ExternalLink, History, LoaderCircle, Moon, Search, Sparkles, Sun, X, } from "lucide-vue-next";
import DesktopPet from "./components/DesktopPet.vue";
const APP_NAME = "ZxZ-ai-search";
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
const HISTORY_KEY = "zxz-ai-search-history";
const THEME_KEY = "zxz-ai-search-theme";
const query = ref("");
const activeQuery = ref("");
const answer = ref("");
const results = ref([]);
const sources = ref([]);
const related = ref([]);
const history = ref([]);
const isSearching = ref(false);
const errorMessage = ref("");
const abortController = ref(null);
const answerPanel = ref(null);
const theme = ref("light");
const md = new MarkdownIt({
    html: false,
    linkify: true,
    breaks: true,
    highlight(code, language) {
        if (language && hljs.getLanguage(language)) {
            return hljs.highlight(code, { language }).value;
        }
        return hljs.highlightAuto(code).value;
    },
});
const renderedAnswer = computed(() => md.render(answer.value || ""));
const hasSearched = computed(() => Boolean(activeQuery.value || results.value.length));
const statusText = computed(() => {
    if (errorMessage.value)
        return "搜索遇到问题";
    if (isSearching.value && !results.value.length)
        return "正在联网搜索";
    if (isSearching.value)
        return "DeepSeek V4 正在分析";
    if (answer.value)
        return "回答已完成";
    return "准备搜索";
});
onMounted(() => {
    const saved = localStorage.getItem(HISTORY_KEY);
    if (saved) {
        try {
            history.value = JSON.parse(saved);
        }
        catch {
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
    if (!trimmed || isSearching.value)
        return;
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
    }
    catch (error) {
        if (error.name !== "AbortError") {
            errorMessage.value = error.message || "搜索失败，请稍后重试。";
        }
    }
    finally {
        isSearching.value = false;
        abortController.value = null;
    }
}
async function readSseStream(stream) {
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
        const { value, done } = await reader.read();
        if (done)
            break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() || "";
        for (const part of parts) {
            const message = parseSse(part);
            if (message)
                await handleSseMessage(message);
        }
    }
    if (buffer.trim()) {
        const message = parseSse(buffer);
        if (message)
            await handleSseMessage(message);
    }
}
function parseSse(chunk) {
    const lines = chunk.split(/\r?\n/);
    const event = lines.find((line) => line.startsWith("event: "))?.slice(7);
    const data = lines
        .filter((line) => line.startsWith("data: "))
        .map((line) => line.slice(6))
        .join("\n");
    if (!event || !data)
        return null;
    return { event, data: JSON.parse(data) };
}
async function handleSseMessage(message) {
    if (message.event === "search") {
        results.value = message.data.results || [];
    }
    if (message.event === "token") {
        answer.value += String(message.data.text || "");
        await nextTick();
        answerPanel.value?.scrollTo({ top: answerPanel.value.scrollHeight, behavior: "smooth" });
    }
    if (message.event === "related") {
        related.value = message.data.questions || [];
    }
    if (message.event === "done") {
        sources.value = message.data.sources || [];
        related.value = message.data.related || related.value;
    }
    if (message.event === "error") {
        errorMessage.value = String(message.data.message || "搜索失败，请检查后端配置。");
    }
}
function saveHistory(value) {
    history.value = [value, ...history.value.filter((item) => item !== value)].slice(0, 10);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.value));
}
function removeHistory(item) {
    history.value = history.value.filter((entry) => entry !== item);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.value));
}
function clearHistory() {
    history.value = [];
    localStorage.removeItem(HISTORY_KEY);
}
function setTheme(nextTheme) {
    theme.value = nextTheme;
    localStorage.setItem(THEME_KEY, nextTheme);
}
function stopSearch() {
    abortController.value?.abort();
    isSearching.value = false;
}
function hostName(url) {
    try {
        return new URL(url).hostname.replace(/^www\./, "");
    }
    catch {
        return url;
    }
}
debugger; /* PartiallyEnd: #3632/scriptSetup.vue */
const __VLS_ctx = {};
let __VLS_components;
let __VLS_directives;
__VLS_asFunctionalElement(__VLS_intrinsicElements.main, __VLS_intrinsicElements.main)({
    ...{ class: (['app-shell', `${__VLS_ctx.theme}-theme`, { 'results-mode': __VLS_ctx.hasSearched }]) },
});
__VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
    ...{ class: "theme-switch" },
    role: "group",
    'aria-label': "背景色切换",
});
__VLS_asFunctionalElement(__VLS_intrinsicElements.button, __VLS_intrinsicElements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.setTheme('light');
        } },
    ...{ class: ({ active: __VLS_ctx.theme === 'light' }) },
    'aria-pressed': (__VLS_ctx.theme === 'light'),
    title: "淡色背景",
});
const __VLS_0 = {}.Sun;
/** @type {[typeof __VLS_components.Sun, ]} */ ;
// @ts-ignore
const __VLS_1 = __VLS_asFunctionalComponent(__VLS_0, new __VLS_0({
    size: (16),
}));
const __VLS_2 = __VLS_1({
    size: (16),
}, ...__VLS_functionalComponentArgsRest(__VLS_1));
__VLS_asFunctionalElement(__VLS_intrinsicElements.button, __VLS_intrinsicElements.button)({
    ...{ onClick: (...[$event]) => {
            __VLS_ctx.setTheme('dark');
        } },
    ...{ class: ({ active: __VLS_ctx.theme === 'dark' }) },
    'aria-pressed': (__VLS_ctx.theme === 'dark'),
    title: "黑夜背景",
});
const __VLS_4 = {}.Moon;
/** @type {[typeof __VLS_components.Moon, ]} */ ;
// @ts-ignore
const __VLS_5 = __VLS_asFunctionalComponent(__VLS_4, new __VLS_4({
    size: (16),
}));
const __VLS_6 = __VLS_5({
    size: (16),
}, ...__VLS_functionalComponentArgsRest(__VLS_5));
/** @type {[typeof DesktopPet, ]} */ ;
// @ts-ignore
const __VLS_8 = __VLS_asFunctionalComponent(DesktopPet, new DesktopPet({}));
const __VLS_9 = __VLS_8({}, ...__VLS_functionalComponentArgsRest(__VLS_8));
if (!__VLS_ctx.hasSearched) {
    __VLS_asFunctionalElement(__VLS_intrinsicElements.section, __VLS_intrinsicElements.section)({
        ...{ class: "home-view" },
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
        ...{ class: "brand-mark" },
        'aria-hidden': "true",
    });
    const __VLS_11 = {}.Sparkles;
    /** @type {[typeof __VLS_components.Sparkles, ]} */ ;
    // @ts-ignore
    const __VLS_12 = __VLS_asFunctionalComponent(__VLS_11, new __VLS_11({
        size: (28),
    }));
    const __VLS_13 = __VLS_12({
        size: (28),
    }, ...__VLS_functionalComponentArgsRest(__VLS_12));
    __VLS_asFunctionalElement(__VLS_intrinsicElements.h1, __VLS_intrinsicElements.h1)({});
    (__VLS_ctx.APP_NAME);
    __VLS_asFunctionalElement(__VLS_intrinsicElements.p, __VLS_intrinsicElements.p)({
        ...{ class: "home-subtitle" },
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.form, __VLS_intrinsicElements.form)({
        ...{ onSubmit: (...[$event]) => {
                if (!(!__VLS_ctx.hasSearched))
                    return;
                __VLS_ctx.startSearch();
            } },
        ...{ class: "hero-search" },
    });
    const __VLS_15 = {}.Search;
    /** @type {[typeof __VLS_components.Search, ]} */ ;
    // @ts-ignore
    const __VLS_16 = __VLS_asFunctionalComponent(__VLS_15, new __VLS_15({
        ...{ class: "search-icon" },
        size: (22),
        'aria-hidden': "true",
    }));
    const __VLS_17 = __VLS_16({
        ...{ class: "search-icon" },
        size: (22),
        'aria-hidden': "true",
    }, ...__VLS_functionalComponentArgsRest(__VLS_16));
    __VLS_asFunctionalElement(__VLS_intrinsicElements.label, __VLS_intrinsicElements.label)({
        ...{ class: "sr-only" },
        for: "home-search",
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.textarea)({
        ...{ onKeydown: (...[$event]) => {
                if (!(!__VLS_ctx.hasSearched))
                    return;
                __VLS_ctx.startSearch();
            } },
        id: "home-search",
        value: (__VLS_ctx.query),
        rows: "1",
        placeholder: "问一个需要最新信息的问题...",
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.button, __VLS_intrinsicElements.button)({
        ...{ class: "icon-button primary" },
        disabled: (!__VLS_ctx.query.trim() || __VLS_ctx.isSearching),
        title: "开始搜索",
    });
    if (__VLS_ctx.isSearching) {
        const __VLS_19 = {}.LoaderCircle;
        /** @type {[typeof __VLS_components.LoaderCircle, ]} */ ;
        // @ts-ignore
        const __VLS_20 = __VLS_asFunctionalComponent(__VLS_19, new __VLS_19({
            ...{ class: "spin" },
            size: (20),
        }));
        const __VLS_21 = __VLS_20({
            ...{ class: "spin" },
            size: (20),
        }, ...__VLS_functionalComponentArgsRest(__VLS_20));
    }
    else {
        const __VLS_23 = {}.ArrowUpRight;
        /** @type {[typeof __VLS_components.ArrowUpRight, ]} */ ;
        // @ts-ignore
        const __VLS_24 = __VLS_asFunctionalComponent(__VLS_23, new __VLS_23({
            size: (20),
        }));
        const __VLS_25 = __VLS_24({
            size: (20),
        }, ...__VLS_functionalComponentArgsRest(__VLS_24));
    }
    if (__VLS_ctx.history.length) {
        __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
            ...{ class: "home-history-wrap" },
            'aria-label': "搜索历史",
        });
        __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
            ...{ class: "home-history" },
        });
        for (const [item] of __VLS_getVForSourceType((__VLS_ctx.history.slice(0, 5)))) {
            __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
                key: (item),
                ...{ class: "home-history-chip" },
            });
            __VLS_asFunctionalElement(__VLS_intrinsicElements.button, __VLS_intrinsicElements.button)({
                ...{ onClick: (...[$event]) => {
                        if (!(!__VLS_ctx.hasSearched))
                            return;
                        if (!(__VLS_ctx.history.length))
                            return;
                        __VLS_ctx.startSearch(item);
                    } },
                ...{ class: "home-history-search" },
                title: (`重新搜索：${item}`),
            });
            const __VLS_27 = {}.Clock3;
            /** @type {[typeof __VLS_components.Clock3, ]} */ ;
            // @ts-ignore
            const __VLS_28 = __VLS_asFunctionalComponent(__VLS_27, new __VLS_27({
                size: (15),
            }));
            const __VLS_29 = __VLS_28({
                size: (15),
            }, ...__VLS_functionalComponentArgsRest(__VLS_28));
            __VLS_asFunctionalElement(__VLS_intrinsicElements.span, __VLS_intrinsicElements.span)({});
            (item);
            __VLS_asFunctionalElement(__VLS_intrinsicElements.button, __VLS_intrinsicElements.button)({
                ...{ onClick: (...[$event]) => {
                        if (!(!__VLS_ctx.hasSearched))
                            return;
                        if (!(__VLS_ctx.history.length))
                            return;
                        __VLS_ctx.removeHistory(item);
                    } },
                ...{ class: "home-history-delete" },
                'aria-label': (`删除历史记录：${item}`),
                title: "删除记录",
            });
            const __VLS_31 = {}.X;
            /** @type {[typeof __VLS_components.X, ]} */ ;
            // @ts-ignore
            const __VLS_32 = __VLS_asFunctionalComponent(__VLS_31, new __VLS_31({
                size: (14),
            }));
            const __VLS_33 = __VLS_32({
                size: (14),
            }, ...__VLS_functionalComponentArgsRest(__VLS_32));
        }
        __VLS_asFunctionalElement(__VLS_intrinsicElements.button, __VLS_intrinsicElements.button)({
            ...{ onClick: (__VLS_ctx.clearHistory) },
            ...{ class: "home-history-clear" },
        });
    }
}
else {
    __VLS_asFunctionalElement(__VLS_intrinsicElements.section, __VLS_intrinsicElements.section)({
        ...{ class: "results-view" },
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.header, __VLS_intrinsicElements.header)({
        ...{ class: "topbar" },
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.button, __VLS_intrinsicElements.button)({
        ...{ onClick: (...[$event]) => {
                if (!!(!__VLS_ctx.hasSearched))
                    return;
                __VLS_ctx.activeQuery = '';
                __VLS_ctx.query = '';
            } },
        ...{ class: "wordmark" },
    });
    const __VLS_35 = {}.Sparkles;
    /** @type {[typeof __VLS_components.Sparkles, ]} */ ;
    // @ts-ignore
    const __VLS_36 = __VLS_asFunctionalComponent(__VLS_35, new __VLS_35({
        size: (20),
    }));
    const __VLS_37 = __VLS_36({
        size: (20),
    }, ...__VLS_functionalComponentArgsRest(__VLS_36));
    __VLS_asFunctionalElement(__VLS_intrinsicElements.span, __VLS_intrinsicElements.span)({});
    (__VLS_ctx.APP_NAME);
    __VLS_asFunctionalElement(__VLS_intrinsicElements.form, __VLS_intrinsicElements.form)({
        ...{ onSubmit: (...[$event]) => {
                if (!!(!__VLS_ctx.hasSearched))
                    return;
                __VLS_ctx.startSearch();
            } },
        ...{ class: "compact-search" },
    });
    const __VLS_39 = {}.Search;
    /** @type {[typeof __VLS_components.Search, ]} */ ;
    // @ts-ignore
    const __VLS_40 = __VLS_asFunctionalComponent(__VLS_39, new __VLS_39({
        size: (18),
        'aria-hidden': "true",
    }));
    const __VLS_41 = __VLS_40({
        size: (18),
        'aria-hidden': "true",
    }, ...__VLS_functionalComponentArgsRest(__VLS_40));
    __VLS_asFunctionalElement(__VLS_intrinsicElements.label, __VLS_intrinsicElements.label)({
        ...{ class: "sr-only" },
        for: "result-search",
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.input)({
        id: "result-search",
        placeholder: "继续搜索...",
    });
    (__VLS_ctx.query);
    __VLS_asFunctionalElement(__VLS_intrinsicElements.button, __VLS_intrinsicElements.button)({
        ...{ class: "icon-button primary" },
        disabled: (!__VLS_ctx.query.trim() || __VLS_ctx.isSearching),
        title: "搜索",
    });
    if (__VLS_ctx.isSearching) {
        const __VLS_43 = {}.LoaderCircle;
        /** @type {[typeof __VLS_components.LoaderCircle, ]} */ ;
        // @ts-ignore
        const __VLS_44 = __VLS_asFunctionalComponent(__VLS_43, new __VLS_43({
            ...{ class: "spin" },
            size: (18),
        }));
        const __VLS_45 = __VLS_44({
            ...{ class: "spin" },
            size: (18),
        }, ...__VLS_functionalComponentArgsRest(__VLS_44));
    }
    else {
        const __VLS_47 = {}.ArrowUpRight;
        /** @type {[typeof __VLS_components.ArrowUpRight, ]} */ ;
        // @ts-ignore
        const __VLS_48 = __VLS_asFunctionalComponent(__VLS_47, new __VLS_47({
            size: (18),
        }));
        const __VLS_49 = __VLS_48({
            size: (18),
        }, ...__VLS_functionalComponentArgsRest(__VLS_48));
    }
    __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
        ...{ class: "content-grid" },
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.article, __VLS_intrinsicElements.article)({
        ...{ class: "answer-column" },
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
        ...{ class: "query-row" },
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({});
    __VLS_asFunctionalElement(__VLS_intrinsicElements.p, __VLS_intrinsicElements.p)({
        ...{ class: "eyebrow" },
    });
    (__VLS_ctx.statusText);
    __VLS_asFunctionalElement(__VLS_intrinsicElements.h2, __VLS_intrinsicElements.h2)({});
    (__VLS_ctx.activeQuery);
    if (__VLS_ctx.isSearching) {
        __VLS_asFunctionalElement(__VLS_intrinsicElements.button, __VLS_intrinsicElements.button)({
            ...{ onClick: (__VLS_ctx.stopSearch) },
            ...{ class: "stop-button" },
        });
    }
    __VLS_asFunctionalElement(__VLS_intrinsicElements.section, __VLS_intrinsicElements.section)({
        ...{ class: "answer-panel" },
        ref: "answerPanel",
    });
    /** @type {typeof __VLS_ctx.answerPanel} */ ;
    if (!__VLS_ctx.answer && !__VLS_ctx.errorMessage) {
        __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
            ...{ class: "loading-answer" },
        });
        const __VLS_51 = {}.LoaderCircle;
        /** @type {[typeof __VLS_components.LoaderCircle, ]} */ ;
        // @ts-ignore
        const __VLS_52 = __VLS_asFunctionalComponent(__VLS_51, new __VLS_51({
            ...{ class: "spin" },
            size: (22),
        }));
        const __VLS_53 = __VLS_52({
            ...{ class: "spin" },
            size: (22),
        }, ...__VLS_functionalComponentArgsRest(__VLS_52));
        __VLS_asFunctionalElement(__VLS_intrinsicElements.span, __VLS_intrinsicElements.span)({});
        (__VLS_ctx.statusText);
    }
    if (__VLS_ctx.errorMessage) {
        __VLS_asFunctionalElement(__VLS_intrinsicElements.p, __VLS_intrinsicElements.p)({
            ...{ class: "error-message" },
        });
        (__VLS_ctx.errorMessage);
    }
    if (__VLS_ctx.answer) {
        __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
            ...{ class: "markdown-body" },
        });
        __VLS_asFunctionalDirective(__VLS_directives.vHtml)(null, { ...__VLS_directiveBindingRestFields, value: (__VLS_ctx.renderedAnswer) }, null, null);
    }
    if (__VLS_ctx.sources.length) {
        __VLS_asFunctionalElement(__VLS_intrinsicElements.section, __VLS_intrinsicElements.section)({
            ...{ class: "sources-section" },
        });
        __VLS_asFunctionalElement(__VLS_intrinsicElements.h3, __VLS_intrinsicElements.h3)({});
        for (const [source] of __VLS_getVForSourceType((__VLS_ctx.sources))) {
            __VLS_asFunctionalElement(__VLS_intrinsicElements.a, __VLS_intrinsicElements.a)({
                key: (source.id),
                href: (source.url),
                target: "_blank",
                rel: "noreferrer",
            });
            __VLS_asFunctionalElement(__VLS_intrinsicElements.span, __VLS_intrinsicElements.span)({
                ...{ class: "source-index" },
            });
            (source.id);
            __VLS_asFunctionalElement(__VLS_intrinsicElements.span, __VLS_intrinsicElements.span)({});
            (source.title);
            const __VLS_55 = {}.ExternalLink;
            /** @type {[typeof __VLS_components.ExternalLink, ]} */ ;
            // @ts-ignore
            const __VLS_56 = __VLS_asFunctionalComponent(__VLS_55, new __VLS_55({
                size: (15),
            }));
            const __VLS_57 = __VLS_56({
                size: (15),
            }, ...__VLS_functionalComponentArgsRest(__VLS_56));
        }
    }
    if (__VLS_ctx.related.length) {
        __VLS_asFunctionalElement(__VLS_intrinsicElements.section, __VLS_intrinsicElements.section)({
            ...{ class: "related-section" },
        });
        __VLS_asFunctionalElement(__VLS_intrinsicElements.h3, __VLS_intrinsicElements.h3)({});
        for (const [item] of __VLS_getVForSourceType((__VLS_ctx.related))) {
            __VLS_asFunctionalElement(__VLS_intrinsicElements.button, __VLS_intrinsicElements.button)({
                ...{ onClick: (...[$event]) => {
                        if (!!(!__VLS_ctx.hasSearched))
                            return;
                        if (!(__VLS_ctx.related.length))
                            return;
                        __VLS_ctx.startSearch(item);
                    } },
                key: (item),
            });
            (item);
        }
    }
    __VLS_asFunctionalElement(__VLS_intrinsicElements.section, __VLS_intrinsicElements.section)({
        ...{ class: "results-list" },
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.h3, __VLS_intrinsicElements.h3)({});
    for (const [result] of __VLS_getVForSourceType((__VLS_ctx.results))) {
        __VLS_asFunctionalElement(__VLS_intrinsicElements.article, __VLS_intrinsicElements.article)({
            key: (result.id),
            ...{ class: "result-item" },
        });
        __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
            ...{ class: "result-meta" },
        });
        __VLS_asFunctionalElement(__VLS_intrinsicElements.span, __VLS_intrinsicElements.span)({});
        (result.id);
        __VLS_asFunctionalElement(__VLS_intrinsicElements.span, __VLS_intrinsicElements.span)({});
        (__VLS_ctx.hostName(result.url));
        if (result.published_date) {
            __VLS_asFunctionalElement(__VLS_intrinsicElements.span, __VLS_intrinsicElements.span)({});
            (result.published_date);
        }
        __VLS_asFunctionalElement(__VLS_intrinsicElements.a, __VLS_intrinsicElements.a)({
            href: (result.url),
            target: "_blank",
            rel: "noreferrer",
        });
        (result.title);
        const __VLS_59 = {}.ExternalLink;
        /** @type {[typeof __VLS_components.ExternalLink, ]} */ ;
        // @ts-ignore
        const __VLS_60 = __VLS_asFunctionalComponent(__VLS_59, new __VLS_59({
            size: (15),
        }));
        const __VLS_61 = __VLS_60({
            size: (15),
        }, ...__VLS_functionalComponentArgsRest(__VLS_60));
        __VLS_asFunctionalElement(__VLS_intrinsicElements.p, __VLS_intrinsicElements.p)({});
        (result.content);
    }
    __VLS_asFunctionalElement(__VLS_intrinsicElements.aside, __VLS_intrinsicElements.aside)({
        ...{ class: "side-column" },
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.section, __VLS_intrinsicElements.section)({
        ...{ class: "side-panel" },
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
        ...{ class: "side-heading" },
    });
    const __VLS_63 = {}.History;
    /** @type {[typeof __VLS_components.History, ]} */ ;
    // @ts-ignore
    const __VLS_64 = __VLS_asFunctionalComponent(__VLS_63, new __VLS_63({
        size: (18),
    }));
    const __VLS_65 = __VLS_64({
        size: (18),
    }, ...__VLS_functionalComponentArgsRest(__VLS_64));
    __VLS_asFunctionalElement(__VLS_intrinsicElements.h3, __VLS_intrinsicElements.h3)({});
    if (__VLS_ctx.history.length) {
        __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
            ...{ class: "history-list" },
        });
        for (const [item] of __VLS_getVForSourceType((__VLS_ctx.history))) {
            __VLS_asFunctionalElement(__VLS_intrinsicElements.div, __VLS_intrinsicElements.div)({
                key: (item),
                ...{ class: "history-item" },
            });
            __VLS_asFunctionalElement(__VLS_intrinsicElements.button, __VLS_intrinsicElements.button)({
                ...{ onClick: (...[$event]) => {
                        if (!!(!__VLS_ctx.hasSearched))
                            return;
                        if (!(__VLS_ctx.history.length))
                            return;
                        __VLS_ctx.startSearch(item);
                    } },
            });
            (item);
            __VLS_asFunctionalElement(__VLS_intrinsicElements.button, __VLS_intrinsicElements.button)({
                ...{ onClick: (...[$event]) => {
                        if (!!(!__VLS_ctx.hasSearched))
                            return;
                        if (!(__VLS_ctx.history.length))
                            return;
                        __VLS_ctx.removeHistory(item);
                    } },
                ...{ class: "clear-item" },
                title: "删除历史",
            });
            const __VLS_67 = {}.X;
            /** @type {[typeof __VLS_components.X, ]} */ ;
            // @ts-ignore
            const __VLS_68 = __VLS_asFunctionalComponent(__VLS_67, new __VLS_67({
                size: (14),
            }));
            const __VLS_69 = __VLS_68({
                size: (14),
            }, ...__VLS_functionalComponentArgsRest(__VLS_68));
        }
    }
    else {
        __VLS_asFunctionalElement(__VLS_intrinsicElements.p, __VLS_intrinsicElements.p)({
            ...{ class: "muted" },
        });
    }
    __VLS_asFunctionalElement(__VLS_intrinsicElements.section, __VLS_intrinsicElements.section)({
        ...{ class: "side-panel compact-sources" },
    });
    __VLS_asFunctionalElement(__VLS_intrinsicElements.h3, __VLS_intrinsicElements.h3)({});
    for (const [result] of __VLS_getVForSourceType((__VLS_ctx.results.slice(0, 8)))) {
        __VLS_asFunctionalElement(__VLS_intrinsicElements.a, __VLS_intrinsicElements.a)({
            key: (result.id),
            href: (result.url),
            target: "_blank",
            rel: "noreferrer",
        });
        __VLS_asFunctionalElement(__VLS_intrinsicElements.span, __VLS_intrinsicElements.span)({});
        (result.id);
        __VLS_asFunctionalElement(__VLS_intrinsicElements.strong, __VLS_intrinsicElements.strong)({});
        (__VLS_ctx.hostName(result.url));
    }
}
/** @type {__VLS_StyleScopedClasses['theme-switch']} */ ;
/** @type {__VLS_StyleScopedClasses['home-view']} */ ;
/** @type {__VLS_StyleScopedClasses['brand-mark']} */ ;
/** @type {__VLS_StyleScopedClasses['home-subtitle']} */ ;
/** @type {__VLS_StyleScopedClasses['hero-search']} */ ;
/** @type {__VLS_StyleScopedClasses['search-icon']} */ ;
/** @type {__VLS_StyleScopedClasses['sr-only']} */ ;
/** @type {__VLS_StyleScopedClasses['icon-button']} */ ;
/** @type {__VLS_StyleScopedClasses['primary']} */ ;
/** @type {__VLS_StyleScopedClasses['spin']} */ ;
/** @type {__VLS_StyleScopedClasses['home-history-wrap']} */ ;
/** @type {__VLS_StyleScopedClasses['home-history']} */ ;
/** @type {__VLS_StyleScopedClasses['home-history-chip']} */ ;
/** @type {__VLS_StyleScopedClasses['home-history-search']} */ ;
/** @type {__VLS_StyleScopedClasses['home-history-delete']} */ ;
/** @type {__VLS_StyleScopedClasses['home-history-clear']} */ ;
/** @type {__VLS_StyleScopedClasses['results-view']} */ ;
/** @type {__VLS_StyleScopedClasses['topbar']} */ ;
/** @type {__VLS_StyleScopedClasses['wordmark']} */ ;
/** @type {__VLS_StyleScopedClasses['compact-search']} */ ;
/** @type {__VLS_StyleScopedClasses['sr-only']} */ ;
/** @type {__VLS_StyleScopedClasses['icon-button']} */ ;
/** @type {__VLS_StyleScopedClasses['primary']} */ ;
/** @type {__VLS_StyleScopedClasses['spin']} */ ;
/** @type {__VLS_StyleScopedClasses['content-grid']} */ ;
/** @type {__VLS_StyleScopedClasses['answer-column']} */ ;
/** @type {__VLS_StyleScopedClasses['query-row']} */ ;
/** @type {__VLS_StyleScopedClasses['eyebrow']} */ ;
/** @type {__VLS_StyleScopedClasses['stop-button']} */ ;
/** @type {__VLS_StyleScopedClasses['answer-panel']} */ ;
/** @type {__VLS_StyleScopedClasses['loading-answer']} */ ;
/** @type {__VLS_StyleScopedClasses['spin']} */ ;
/** @type {__VLS_StyleScopedClasses['error-message']} */ ;
/** @type {__VLS_StyleScopedClasses['markdown-body']} */ ;
/** @type {__VLS_StyleScopedClasses['sources-section']} */ ;
/** @type {__VLS_StyleScopedClasses['source-index']} */ ;
/** @type {__VLS_StyleScopedClasses['related-section']} */ ;
/** @type {__VLS_StyleScopedClasses['results-list']} */ ;
/** @type {__VLS_StyleScopedClasses['result-item']} */ ;
/** @type {__VLS_StyleScopedClasses['result-meta']} */ ;
/** @type {__VLS_StyleScopedClasses['side-column']} */ ;
/** @type {__VLS_StyleScopedClasses['side-panel']} */ ;
/** @type {__VLS_StyleScopedClasses['side-heading']} */ ;
/** @type {__VLS_StyleScopedClasses['history-list']} */ ;
/** @type {__VLS_StyleScopedClasses['history-item']} */ ;
/** @type {__VLS_StyleScopedClasses['clear-item']} */ ;
/** @type {__VLS_StyleScopedClasses['muted']} */ ;
/** @type {__VLS_StyleScopedClasses['side-panel']} */ ;
/** @type {__VLS_StyleScopedClasses['compact-sources']} */ ;
var __VLS_dollars;
const __VLS_self = (await import('vue')).defineComponent({
    setup() {
        return {
            ArrowUpRight: ArrowUpRight,
            Clock3: Clock3,
            ExternalLink: ExternalLink,
            History: History,
            LoaderCircle: LoaderCircle,
            Moon: Moon,
            Search: Search,
            Sparkles: Sparkles,
            Sun: Sun,
            X: X,
            DesktopPet: DesktopPet,
            APP_NAME: APP_NAME,
            query: query,
            activeQuery: activeQuery,
            answer: answer,
            results: results,
            sources: sources,
            related: related,
            history: history,
            isSearching: isSearching,
            errorMessage: errorMessage,
            answerPanel: answerPanel,
            theme: theme,
            renderedAnswer: renderedAnswer,
            hasSearched: hasSearched,
            statusText: statusText,
            startSearch: startSearch,
            removeHistory: removeHistory,
            clearHistory: clearHistory,
            setTheme: setTheme,
            stopSearch: stopSearch,
            hostName: hostName,
        };
    },
});
export default (await import('vue')).defineComponent({
    setup() {
        return {};
    },
});
; /* PartiallyEnd: #4569/main.vue */
