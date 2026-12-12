<script lang="ts">
  import { onMount, tick } from "svelte";

  interface SearchHeading {
    text: string;
    slug: string;
  }

  interface SearchIndexItem {
    title: string;
    description: string;
    url: string;
    category: string;
    tags: string[];
    published: string;
    headings: SearchHeading[];
    content: string;
  }

  interface SearchResult {
    item: SearchIndexItem;
    href: string;
    matchedHeading?: string;
    snippet: string;
    score: number;
  }

  let isOpen = false;
  let query = "";
  let indexData: SearchIndexItem[] | null = null;
  let isLoading = false;
  let loadError = false;
  let activeIndex = 0;
  let inputEl: HTMLInputElement | undefined;

  async function ensureIndexLoaded() {
    if (indexData !== null || isLoading) return;
    isLoading = true;
    loadError = false;
    try {
      const res = await fetch("/search-index.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      indexData = (await res.json()) as SearchIndexItem[];
    } catch {
      loadError = true;
    } finally {
      isLoading = false;
    }
  }

  async function openModal() {
    isOpen = true;
    activeIndex = 0;
    ensureIndexLoaded();
    await tick();
    inputEl?.focus();
    inputEl?.select();
  }

  function closeModal() {
    isOpen = false;
  }

  function buildSnippet(content: string, term: string): string {
    if (!content) return "";
    const lower = content.toLowerCase();
    const pos = lower.indexOf(term);
    if (pos === -1) {
      return content.slice(0, 96) + (content.length > 96 ? "…" : "");
    }
    const start = Math.max(0, pos - 28);
    const end = Math.min(content.length, pos + term.length + 68);
    const prefix = start > 0 ? "…" : "";
    const suffix = end < content.length ? "…" : "";
    return `${prefix}${content.slice(start, end)}${suffix}`;
  }

  function searchItems(
    items: SearchIndexItem[] | null,
    rawQuery: string,
  ): SearchResult[] {
    if (!items) return [];
    const trimmed = rawQuery.trim().toLowerCase();
    if (!trimmed) {
      return items.map((item) => ({
        item,
        href: item.url,
        snippet: item.description || item.content.slice(0, 88),
        score: 0,
      }));
    }

    const terms = trimmed.split(/\s+/).filter(Boolean);
    const results: SearchResult[] = [];

    for (const item of items) {
      const titleLower = item.title.toLowerCase();
      const descLower = item.description.toLowerCase();
      const catLower = item.category.toLowerCase();
      const tagsLower = item.tags.join(" ").toLowerCase();
      const contentLower = item.content.toLowerCase();

      let score = 0;
      let allMatched = true;
      let matchedHeading: SearchHeading | undefined;

      for (const term of terms) {
        let termScore = 0;
        if (titleLower.includes(term)) termScore += 12;
        if (descLower.includes(term)) termScore += 6;
        if (catLower.includes(term) || tagsLower.includes(term)) termScore += 5;

        const headingHit = item.headings.find((h) =>
          h.text.toLowerCase().includes(term),
        );
        if (headingHit) {
          termScore += 8;
          if (!matchedHeading) matchedHeading = headingHit;
        }

        if (contentLower.includes(term)) {
          termScore += 3;
        }

        if (termScore === 0) {
          allMatched = false;
          break;
        }
        score += termScore;
      }

      if (!allMatched) continue;

      const href = matchedHeading
        ? `${item.url}#${matchedHeading.slug}`
        : item.url;
      results.push({
        item,
        href,
        matchedHeading: matchedHeading?.text,
        snippet: buildSnippet(item.content, terms[0]),
        score,
      });
    }

    return results.sort((a, b) => b.score - a.score);
  }

  $: results = searchItems(indexData, query);
  $: if (activeIndex >= results.length) {
    activeIndex = Math.max(0, results.length - 1);
  }

  function navigateTo(href: string) {
    closeModal();
    window.location.href = href;
  }

  function handleKeydown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (isOpen) {
        closeModal();
      } else {
        openModal();
      }
      return;
    }

    if (!isOpen) return;

    if (event.key === "Escape") {
      event.preventDefault();
      closeModal();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (results.length > 0) {
        activeIndex = (activeIndex + 1) % results.length;
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length > 0) {
        activeIndex = (activeIndex - 1 + results.length) % results.length;
      }
    } else if (event.key === "Enter" && results[activeIndex]) {
      event.preventDefault();
      navigateTo(results[activeIndex].href);
    }
  }

  onMount(() => {
    const handleOpenEvent = () => openModal();
    const handleDocumentClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (target?.closest("#navbar-search-btn")) {
        openModal();
      }
    };

    window.addEventListener("dionys:open-search", handleOpenEvent);
    window.addEventListener("keydown", handleKeydown);
    document.addEventListener("click", handleDocumentClick);

    return () => {
      window.removeEventListener("dionys:open-search", handleOpenEvent);
      window.removeEventListener("keydown", handleKeydown);
      document.removeEventListener("click", handleDocumentClick);
    };
  });
</script>

{#if isOpen}
  <div
    class="fixed inset-0 z-[80] flex items-start justify-center bg-black/55 backdrop-blur-sm px-4 pt-[12vh]"
    role="dialog"
    aria-modal="true"
    aria-label="站内搜索"
    on:click|self={closeModal}
    on:keydown={(e) => e.key === "Escape" && closeModal()}
  >
    <div
      class="w-full max-w-xl overflow-hidden rounded-2xl border border-[#c9a861]/25 shadow-2xl"
      style="background: var(--display-panel-bg); backdrop-filter: blur(22px) saturate(160%); -webkit-backdrop-filter: blur(22px) saturate(160%);"
    >
      <div
        class="flex items-center gap-3 border-b border-white/10 px-4 py-3.5"
        style="background: var(--panel-bg);"
      >
        <svg
          class="h-5 w-5 shrink-0 text-(--primary)"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" stroke-linecap="round" />
        </svg>
        <input
          bind:this={inputEl}
          bind:value={query}
          type="search"
          placeholder="搜索文章标题、章节或关键词…"
          class="w-full bg-transparent text-base text-90 placeholder:text-50 focus:outline-none"
          aria-label="搜索关键词"
        />
        <button
          type="button"
          on:click={closeModal}
          class="rounded-md border border-white/12 px-2 py-0.5 text-xs text-50 hover:text-90 transition-colors cursor-pointer"
          aria-label="关闭搜索"
        >
          ESC
        </button>
      </div>

      <div
        class="max-h-[58vh] overflow-y-auto p-2"
        style="background: var(--panel-bg);"
      >
        {#if isLoading}
          <div class="py-10 text-center text-sm text-50">正在加载索引…</div>
        {:else if loadError}
          <div class="py-10 text-center text-sm text-50">
            搜索索引加载失败，请稍后重试。
          </div>
        {:else if results.length === 0}
          <div class="py-10 text-center text-sm text-50">
            未找到与 “{query}” 匹配的内容
          </div>
        {:else}
          <ul class="space-y-1" role="listbox">
            {#each results as result, i}
              <li role="option" aria-selected={i === activeIndex}>
                <a
                  href={result.href}
                  on:click={() => closeModal()}
                  on:mouseenter={() => (activeIndex = i)}
                  class="block rounded-xl px-3.5 py-2.5 transition-colors"
                  class:bg-(--btn-plain-bg-hover)={i === activeIndex}
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-semibold text-90 truncate">
                      {result.item.title}
                    </span>
                    <span class="shrink-0 text-xs text-50">
                      {result.item.published}
                    </span>
                  </div>
                  {#if result.matchedHeading}
                    <div class="mt-0.5 text-xs text-(--primary-text) truncate">
                      # {result.matchedHeading}
                    </div>
                  {/if}
                  <p class="mt-1 line-clamp-2 text-xs leading-5 text-50">
                    {result.snippet}
                  </p>
                </a>
              </li>
            {/each}
          </ul>
        {/if}
      </div>

      <div
        class="flex items-center justify-between border-t border-white/10 px-4 py-2 text-[0.7rem] text-50"
        style="background: var(--panel-bg);"
      >
        <span>↑↓ 选择 · Enter 跳转 · ESC 关闭</span>
        <span>共 {results.length} 条结果</span>
      </div>
    </div>
  </div>
{/if}
