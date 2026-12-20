<script lang="ts">
  import Icon from "../misc/Icon.svelte";
  import { onMount, tick } from "svelte";

  interface HeadingEntry {
    text: string;
    slug: string;
  }

  interface PostIndexItem {
    title: string;
    url: string;
    category: string;
    tags: string[];
    published: string;
    description: string;
    headings: HeadingEntry[];
    excerpt: string;
  }

  interface AlbumIndexItem {
    title: string;
    url: string;
    location: string;
    tags: string[];
    date: string;
    description: string;
    count: number;
  }

  interface SearchIndex {
    posts: PostIndexItem[];
    albums: AlbumIndexItem[];
  }

  interface SearchResultItem {
    id: string;
    type: "post" | "heading" | "album";
    title: string;
    subtitle: string;
    meta: string;
    url: string;
    score: number;
  }

  let isOpen = false;
  let query = "";
  let isLoading = false;
  let loadError = false;
  let activeIndex = 0;
  let searchIndex: SearchIndex | null = null;
  let fetchPromise: Promise<SearchIndex | null> | null = null;

  let inputEl: HTMLInputElement | undefined;
  let resultsContainer: HTMLElement | undefined;
  let lastFocusedEl: HTMLElement | null = null;

  function ensureIndex(): Promise<SearchIndex | null> {
    if (searchIndex) return Promise.resolve(searchIndex);
    if (fetchPromise) return fetchPromise;

    isLoading = true;
    loadError = false;
    fetchPromise = fetch("/search-index.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<SearchIndex>;
      })
      .then((data) => {
        searchIndex = data;
        return data;
      })
      .catch(() => {
        loadError = true;
        fetchPromise = null;
        return null;
      })
      .finally(() => {
        isLoading = false;
      });
    return fetchPromise;
  }

  function makeSnippet(text: string, token: string): string {
    const clean = text.trim();
    if (!clean) return "";
    const lower = clean.toLowerCase();
    const idx = lower.indexOf(token);
    if (idx < 0) return clean.slice(0, 72);
    const start = Math.max(0, idx - 22);
    const end = Math.min(clean.length, idx + token.length + 46);
    const prefix = start > 0 ? "…" : "";
    const suffix = end < clean.length ? "…" : "";
    return `${prefix}${clean.slice(start, end)}${suffix}`;
  }

  function runSearch(index: SearchIndex | null, rawQuery: string): SearchResultItem[] {
    if (!index) return [];
    const trimmed = rawQuery.trim();
    const tokens = trimmed
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    if (tokens.length === 0) {
      const recentPosts: SearchResultItem[] = index.posts.slice(0, 6).map((post) => ({
        id: `post:${post.url}`,
        type: "post",
        title: post.title,
        subtitle: post.description || post.excerpt.slice(0, 68),
        meta: `${post.category} · ${post.published}`,
        url: post.url,
        score: 1,
      }));
      const featuredAlbums: SearchResultItem[] = index.albums.slice(0, 3).map((album) => ({
        id: `album:${album.url}`,
        type: "album",
        title: album.title,
        subtitle: album.description || album.location,
        meta: `相册 · ${album.count} 项`,
        url: album.url,
        score: 0.5,
      }));
      return [...recentPosts, ...featuredAlbums];
    }

    const matches: SearchResultItem[] = [];

    for (const post of index.posts) {
      const titleLower = post.title.toLowerCase();
      const catLower = post.category.toLowerCase();
      const tagsLower = post.tags.map((t) => t.toLowerCase()).join(" ");
      const descLower = post.description.toLowerCase();
      const excerptLower = post.excerpt.toLowerCase();

      const allMatchPost = tokens.every(
        (tok) =>
          titleLower.includes(tok) ||
          catLower.includes(tok) ||
          tagsLower.includes(tok) ||
          descLower.includes(tok) ||
          excerptLower.includes(tok),
      );

      if (allMatchPost) {
        let score = 10;
        let snippet = post.description;
        for (const tok of tokens) {
          if (titleLower.includes(tok)) score += 30;
          if (tagsLower.includes(tok)) score += 16;
          if (catLower.includes(tok)) score += 10;
          if (descLower.includes(tok)) score += 10;
          if (excerptLower.includes(tok)) {
            score += 4;
            if (!descLower.includes(tok) && !titleLower.includes(tok)) {
              snippet = makeSnippet(post.excerpt, tok);
            }
          }
        }
        matches.push({
          id: `post:${post.url}`,
          type: "post",
          title: post.title,
          subtitle: snippet || post.excerpt.slice(0, 72),
          meta: `${post.category} · ${post.published}`,
          url: post.url,
          score,
        });
      }

      let headingHits = 0;
      for (const heading of post.headings) {
        if (headingHits >= 4) break;
        const headingLower = heading.text.toLowerCase();
        const matchesHeading = tokens.every(
          (tok) => headingLower.includes(tok) || titleLower.includes(tok),
        );
        const directHit = tokens.some((tok) => headingLower.includes(tok));
        if (matchesHeading && directHit) {
          headingHits += 1;
          matches.push({
            id: `heading:${post.url}#${heading.slug}`,
            type: "heading",
            title: heading.text,
            subtitle: post.title,
            meta: "章节直达",
            url: `${post.url}#${heading.slug}`,
            score: 26,
          });
        }
      }
    }

    for (const album of index.albums) {
      const titleLower = album.title.toLowerCase();
      const locLower = album.location.toLowerCase();
      const tagsLower = album.tags.map((t) => t.toLowerCase()).join(" ");
      const descLower = album.description.toLowerCase();

      const allMatch = tokens.every(
        (tok) =>
          titleLower.includes(tok) ||
          locLower.includes(tok) ||
          tagsLower.includes(tok) ||
          descLower.includes(tok),
      );
      if (!allMatch) continue;

      let score = 8;
      for (const tok of tokens) {
        if (titleLower.includes(tok)) score += 22;
        if (locLower.includes(tok)) score += 14;
        if (tagsLower.includes(tok)) score += 12;
        if (descLower.includes(tok)) score += 6;
      }
      matches.push({
        id: `album:${album.url}`,
        type: "album",
        title: album.title,
        subtitle: album.description || album.location,
        meta: `相册 · ${album.count} 项`,
        url: album.url,
        score,
      });
    }

    return matches.sort((a, b) => b.score - a.score).slice(0, 18);
  }

  $: results = runSearch(searchIndex, query);
  $: if (activeIndex >= results.length) activeIndex = Math.max(0, results.length - 1);

  async function openSearch() {
    if (isOpen) {
      inputEl?.focus();
      return;
    }
    lastFocusedEl =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    window.dispatchEvent(
      new CustomEvent("dionys:overlay-open", {
        detail: { source: "search" },
      }),
    );
    isOpen = true;
    activeIndex = 0;
    document.body.style.overflow = "hidden";
    void ensureIndex();
    await tick();
    inputEl?.focus();
  }

  function closeSearch(restoreFocus = true) {
    if (!isOpen) return;
    isOpen = false;
    document.body.style.overflow = "";
    if (restoreFocus && lastFocusedEl?.isConnected) {
      lastFocusedEl.focus();
    }
    lastFocusedEl = null;
  }

  function scrollActiveIntoView() {
    tick().then(() => {
      const el = resultsContainer?.querySelector<HTMLElement>(
        `[data-search-index="${activeIndex}"]`,
      );
      el?.scrollIntoView({ block: "nearest" });
    });
  }

  function handleInputKeydown(event: KeyboardEvent) {
    if (event.key === "ArrowDown") {
      if (results.length === 0) return;
      event.preventDefault();
      activeIndex = (activeIndex + 1) % results.length;
      scrollActiveIntoView();
    } else if (event.key === "ArrowUp") {
      if (results.length === 0) return;
      event.preventDefault();
      activeIndex = (activeIndex - 1 + results.length) % results.length;
      scrollActiveIntoView();
    } else if (event.key === "Enter") {
      if (results.length === 0) return;
      event.preventDefault();
      const targetLink = resultsContainer?.querySelector<HTMLAnchorElement>(
        `a[data-search-index="${activeIndex}"]`,
      );
      targetLink?.click();
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeSearch();
    }
  }

  function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      target.isContentEditable
    );
  }

  onMount(() => {
    const handleGlobalKeydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (isOpen) closeSearch();
        else void openSearch();
        return;
      }
      if (
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !isOpen &&
        !isEditableTarget(event.target)
      ) {
        event.preventDefault();
        void openSearch();
        return;
      }
      if (event.key === "Escape" && isOpen) {
        event.preventDefault();
        closeSearch();
      }
    };

    const handleOpenEvent = () => {
      void openSearch();
    };

    const handleOverlayOpen = (event: Event) => {
      const source = (event as CustomEvent<{ source?: string }>).detail?.source;
      if (source !== "search" && isOpen) {
        closeSearch(false);
      }
    };

    const handleBeforePrep = () => {
      if (isOpen) closeSearch(false);
    };

    window.addEventListener("keydown", handleGlobalKeydown);
    window.addEventListener("dionys:open-search", handleOpenEvent);
    window.addEventListener("dionys:overlay-open", handleOverlayOpen);
    document.addEventListener("astro:before-preparation", handleBeforePrep);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleGlobalKeydown);
      window.removeEventListener("dionys:open-search", handleOpenEvent);
      window.removeEventListener("dionys:overlay-open", handleOverlayOpen);
      document.removeEventListener("astro:before-preparation", handleBeforePrep);
    };
  });
</script>

{#if isOpen}
  <div
    class="search-modal-backdrop"
    role="presentation"
    on:click|self={() => closeSearch()}
  >
    <div
      class="search-modal-panel"
      role="dialog"
      aria-modal="true"
      aria-label="站内搜索"
    >
      <div class="search-modal-header">
        <Icon
          icon="material-symbols:search-rounded"
          class="text-xl text-(--primary) shrink-0"
        />
        <input
          bind:this={inputEl}
          bind:value={query}
          on:keydown={handleInputKeydown}
          type="search"
          class="search-modal-input"
          placeholder="搜索文章、章节或相册（支持多关键词）…"
          autocomplete="off"
          spellcheck="false"
        />
        <button
          type="button"
          class="search-close-btn"
          aria-label="关闭搜索"
          on:click={() => closeSearch()}
        >
          <Icon icon="material-symbols:close" class="text-lg" />
        </button>
      </div>

      <div class="search-modal-body" bind:this={resultsContainer}>
        {#if isLoading}
          <div class="search-state-msg">正在加载搜索索引…</div>
        {:else if loadError}
          <div class="search-state-msg">
            搜索索引加载失败，请稍后重试。
          </div>
        {:else if results.length === 0}
          <div class="search-state-msg">未找到与「{query.trim()}」匹配的内容。</div>
        {:else}
          <div class="search-section-label">
            {query.trim() ? `共 ${results.length} 条结果` : "最近文章与相册"}
          </div>
          {#each results as item, i (item.id)}
            <a
              href={item.url}
              data-search-index={i}
              class="search-result-item"
              class:is-active={i === activeIndex}
              on:mouseenter={() => {
                activeIndex = i;
              }}
              on:click={() => closeSearch(false)}
            >
              <span class="search-result-icon" aria-hidden="true">
                {#if item.type === "heading"}
                  <Icon icon="material-symbols:toc-rounded" class="text-base" />
                {:else if item.type === "album"}
                  <Icon icon="material-symbols:photo-library" class="text-base" />
                {:else}
                  <Icon
                    icon="material-symbols:article-outline-rounded"
                    class="text-base"
                  />
                {/if}
              </span>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="search-result-title truncate">{item.title}</span>
                  <span class="search-result-meta shrink-0 tabular-nums">
                    {item.meta}
                  </span>
                </div>
                {#if item.subtitle}
                  <div class="search-result-sub truncate">{item.subtitle}</div>
                {/if}
              </div>
            </a>
          {/each}
        {/if}
      </div>

      <div class="search-modal-footer">
        <span>↑↓ 选择</span>
        <span>Enter 跳转</span>
        <span>Esc 关闭</span>
      </div>
    </div>
  </div>
{/if}

<style>
  .search-modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 90;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: clamp(3.5rem, 11vh, 7.5rem) 1rem 2rem;
    background: rgba(2, 4, 10, 0.78);
  }

  .search-modal-panel {
    width: 100%;
    max-width: 38rem;
    max-height: min(74vh, 36rem);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-radius: 0.9rem;
    background: var(--display-panel-bg);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    border: 1px solid var(--control-surface-border);
    box-shadow:
      0 28px 64px -20px rgba(0, 0, 0, 0.92),
      inset 0 1px 0 color-mix(in oklch, var(--primary-text) 16%, transparent);
  }

  .search-modal-header {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    padding: 0.9rem 1rem;
    border-bottom: 1px solid var(--editorial-rule);
  }

  .search-modal-input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    outline: none;
    color: #ffffff;
    font-size: 1rem;
    line-height: 1.5;
  }

  .search-modal-input::placeholder {
    color: rgba(255, 255, 255, 0.45);
  }

  .search-modal-input::-webkit-search-cancel-button {
    display: none;
  }

  .search-close-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.45rem;
    color: rgba(255, 255, 255, 0.65);
    cursor: pointer;
    transition:
      color 0.16s ease,
      background-color 0.16s ease;
  }

  .search-close-btn:hover {
    color: #ffffff;
    background: color-mix(in oklch, var(--primary) 14%, transparent);
  }

  .search-modal-body {
    flex: 1;
    overflow-y: auto;
    padding: 0.55rem 0.5rem 0.65rem;
  }

  .search-section-label {
    padding: 0.25rem 0.65rem 0.4rem;
    font-size: 0.72rem;
    letter-spacing: 0.08em;
    color: rgba(255, 255, 255, 0.48);
  }

  .search-state-msg {
    padding: 2.2rem 1rem;
    text-align: center;
    font-size: 0.92rem;
    color: rgba(255, 255, 255, 0.6);
  }

  .search-result-item {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    padding: 0.65rem 0.7rem;
    border-radius: 0.55rem;
    border-left: 2px solid transparent;
    text-decoration: none;
    transition:
      background-color 0.14s ease,
      border-color 0.14s ease;
  }

  .search-result-item.is-active,
  .search-result-item:hover {
    background: color-mix(in oklch, var(--primary) 12%, transparent);
    border-left-color: var(--style-rule-solid);
  }

  .search-result-icon {
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.4rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--primary);
    background: rgba(255, 255, 255, 0.04);
    flex-shrink: 0;
  }

  .search-result-title {
    font-size: 0.94rem;
    font-weight: 600;
    color: rgba(255, 255, 255, 0.95);
  }

  .search-result-meta {
    font-size: 0.72rem;
    color: rgba(255, 255, 255, 0.48);
  }

  .search-result-sub {
    margin-top: 0.15rem;
    font-size: 0.78rem;
    color: rgba(255, 255, 255, 0.58);
  }

  .search-modal-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 1rem;
    padding: 0.55rem 1rem;
    border-top: 1px solid var(--editorial-rule);
    font-size: 0.72rem;
    color: rgba(255, 255, 255, 0.46);
  }

  :global(html[data-art-style="neoclassicism"]) .search-modal-panel {
    border-radius: 4px;
    border-top: 2px solid rgba(244, 220, 168, 0.72);
    border-color: rgba(232, 206, 152, 0.4);
  }

  :global(html[data-art-style="neoclassicism"]) .search-result-item,
  :global(html[data-art-style="neoclassicism"]) .search-result-icon,
  :global(html[data-art-style="neoclassicism"]) .search-close-btn {
    border-radius: 3px;
  }

  :global(html[data-art-style="constructivism"]) .search-modal-panel {
    border-radius: 0 !important;
    box-shadow: none !important;
    background: #100f0f;
    border-color: rgba(239, 229, 208, 0.44);
    border-top: 2px solid #e83625;
  }

  :global(html[data-art-style="constructivism"]) .search-result-item,
  :global(html[data-art-style="constructivism"]) .search-result-icon,
  :global(html[data-art-style="constructivism"]) .search-close-btn {
    border-radius: 0 !important;
  }

  :global(html[data-art-style="constructivism"]) .search-result-item.is-active,
  :global(html[data-art-style="constructivism"]) .search-result-item:hover {
    background: rgba(232, 54, 37, 0.16);
    border-left-color: #e83625;
  }

  :global(html[data-art-style="romanticism"]) .search-modal-panel {
    border-color: rgba(255, 174, 92, 0.4);
  }
</style>
