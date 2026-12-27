import { registerPageScript } from "./page-lifecycle.ts";

const ARCHIVE_PANEL_SELECTOR = "#archive-panel";
const ARCHIVE_GROUP_SELECTOR = "[data-archive-group]";
const ARCHIVE_POST_SELECTOR = "[data-archive-post]";
const ARCHIVE_COUNT_SELECTOR = "[data-archive-count]";
const ARCHIVE_EMPTY_SELECTOR = "[data-archive-empty]";
const ARCHIVE_FILTER_BAR_SELECTOR = "[data-archive-filter-bar]";
const ARCHIVE_FILTER_LABEL_SELECTOR = "[data-archive-filter-label]";
const ARCHIVE_SEARCH_FORM_SELECTOR = "[data-archive-search-form]";
const ARCHIVE_SEARCH_INPUT_SELECTOR = "[data-archive-search-input]";
const ARCHIVE_SEARCH_CLEAR_SELECTOR = "[data-archive-search-clear]";
const ARCHIVE_RESET_LINK_SELECTOR = "[data-archive-reset-link]";

export interface ArchiveFilterState {
  selectedCategories: string[];
  selectedTags: string[];
  showUncategorized: boolean;
  searchQuery: string;
}

export function matchesArchiveSearch(
  searchText: string,
  query: string,
): boolean {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;
  const haystack = searchText.toLowerCase();
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  return tokens.every((token) => haystack.includes(token));
}

export function parseUncategorizedParam(value: string | null): boolean {
  if (value === null) return false;
  const normalized = value.trim().toLowerCase();
  return normalized !== "false" && normalized !== "0";
}

function getCountText(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function getSelectedCategories(searchParams: URLSearchParams) {
  return searchParams
    .getAll("category")
    .map((category) => category.trim())
    .filter((category) => category !== "");
}

function getSelectedTags(searchParams: URLSearchParams) {
  return searchParams
    .getAll("tag")
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");
}

function getPostTags(postElement: HTMLElement): string[] {
  const raw = postElement.dataset.tags;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((item) => String(item).trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

function shouldShowPost(
  postElement: HTMLElement,
  selectedCategories: string[],
  selectedTags: string[],
  showUncategorized: boolean,
  searchQuery: string,
) {
  const category = postElement.dataset.category?.trim() ?? "";
  const isUncategorized = postElement.dataset.uncategorized === "true";

  let isVisible = true;

  if (selectedCategories.length > 0) {
    isVisible = category !== "" && selectedCategories.includes(category);
  }

  if (selectedTags.length > 0) {
    const lowerPostTags = getPostTags(postElement).map((t) => t.toLowerCase());
    isVisible =
      isVisible &&
      selectedTags.every((tag) => lowerPostTags.includes(tag.toLowerCase()));
  }

  if (showUncategorized) {
    isVisible = isVisible && isUncategorized;
  }

  if (isVisible && searchQuery.trim() !== "") {
    const searchText =
      postElement.dataset.searchText ?? postElement.textContent ?? "";
    isVisible = matchesArchiveSearch(searchText, searchQuery);
  }

  return isVisible;
}

const ARCHIVE_CATEGORY_LINK_SELECTOR = "[data-archive-category-link]";
const ACTIVE_CATEGORY_CLASSES = [
  "border-(--primary)",
  "text-(--primary-text)",
  "font-semibold",
];

function syncActiveCategoryLinks(
  panel: HTMLElement,
  selectedCategories: string[],
  selectedTags: string[],
  showUncategorized: boolean,
  searchQuery: string,
) {
  const hasAnyFilter =
    selectedCategories.length > 0 ||
    selectedTags.length > 0 ||
    showUncategorized ||
    searchQuery.trim() !== "";
  const links = panel.querySelectorAll<HTMLAnchorElement>(
    ARCHIVE_CATEGORY_LINK_SELECTOR,
  );
  links.forEach((link) => {
    const linkCategory = link.dataset.archiveCategoryLink ?? "";
    const isActive =
      linkCategory === ""
        ? !hasAnyFilter
        : linkCategory === "__uncategorized__"
          ? showUncategorized &&
            selectedCategories.length === 0 &&
            selectedTags.length === 0
          : selectedCategories.includes(linkCategory) &&
            selectedTags.length === 0 &&
            !showUncategorized;
    if (isActive) {
      link.setAttribute("aria-current", "page");
      link.classList.add(...ACTIVE_CATEGORY_CLASSES);
    } else {
      link.removeAttribute("aria-current");
      link.classList.remove(...ACTIVE_CATEGORY_CLASSES);
    }
  });
}

function restoreArchivePanel(panel: HTMLElement) {
  const singular = panel.dataset.postCountLabel ?? "post";
  const plural = panel.dataset.postsCountLabel ?? "posts";
  const emptyState = panel.querySelector<HTMLElement>(ARCHIVE_EMPTY_SELECTOR);
  const groups = panel.querySelectorAll<HTMLElement>(ARCHIVE_GROUP_SELECTOR);
  const clearBtn = panel.querySelector<HTMLButtonElement>(
    ARCHIVE_SEARCH_CLEAR_SELECTOR,
  );

  groups.forEach((group) => {
    const posts = group.querySelectorAll<HTMLElement>(ARCHIVE_POST_SELECTOR);
    const countElement = group.querySelector<HTMLElement>(
      ARCHIVE_COUNT_SELECTOR,
    );

    group.classList.remove("hidden");
    posts.forEach((post) => {
      post.classList.remove("hidden");
    });

    if (countElement) {
      countElement.textContent = getCountText(posts.length, singular, plural);
    }
  });

  clearBtn?.classList.add("hidden");
  emptyState?.classList.add("hidden");
  panel
    .querySelector<HTMLElement>(ARCHIVE_FILTER_BAR_SELECTOR)
    ?.classList.add("hidden");
  syncActiveCategoryLinks(panel, [], [], false, "");
}

function applyArchiveFilters(panel: HTMLElement, state: ArchiveFilterState) {
  const trimmedQuery = state.searchQuery.trim();
  const clearBtn = panel.querySelector<HTMLButtonElement>(
    ARCHIVE_SEARCH_CLEAR_SELECTOR,
  );
  clearBtn?.classList.toggle("hidden", trimmedQuery === "");

  const hasFilters =
    state.selectedCategories.length > 0 ||
    state.selectedTags.length > 0 ||
    state.showUncategorized ||
    trimmedQuery !== "";

  if (!hasFilters) {
    restoreArchivePanel(panel);
    return;
  }

  const singular = panel.dataset.postCountLabel ?? "post";
  const plural = panel.dataset.postsCountLabel ?? "posts";
  const emptyState = panel.querySelector<HTMLElement>(ARCHIVE_EMPTY_SELECTOR);
  const groups = panel.querySelectorAll<HTMLElement>(ARCHIVE_GROUP_SELECTOR);

  let visibleGroupCount = 0;

  groups.forEach((group) => {
    const posts = group.querySelectorAll<HTMLElement>(ARCHIVE_POST_SELECTOR);
    const countElement = group.querySelector<HTMLElement>(
      ARCHIVE_COUNT_SELECTOR,
    );

    let visiblePostCount = 0;

    posts.forEach((post) => {
      const isVisible = shouldShowPost(
        post,
        state.selectedCategories,
        state.selectedTags,
        state.showUncategorized,
        trimmedQuery,
      );

      post.classList.toggle("hidden", !isVisible);

      if (isVisible) {
        visiblePostCount += 1;
      }
    });

    if (countElement) {
      countElement.textContent = getCountText(
        visiblePostCount,
        singular,
        plural,
      );
    }

    const showGroup = visiblePostCount > 0;
    group.classList.toggle("hidden", !showGroup);

    if (showGroup) {
      visibleGroupCount += 1;
    }
  });

  emptyState?.classList.toggle("hidden", visibleGroupCount > 0);
  syncActiveCategoryLinks(
    panel,
    state.selectedCategories,
    state.selectedTags,
    state.showUncategorized,
    trimmedQuery,
  );

  const filterBar = panel.querySelector<HTMLElement>(
    ARCHIVE_FILTER_BAR_SELECTOR,
  );
  const filterLabel = panel.querySelector<HTMLElement>(
    ARCHIVE_FILTER_LABEL_SELECTOR,
  );
  if (filterBar && filterLabel) {
    const labels = [
      ...state.selectedCategories,
      ...state.selectedTags.map((tag) => `#${tag}`),
    ];
    if (state.showUncategorized) {
      labels.push("未分类");
    }
    if (trimmedQuery !== "") {
      labels.push(`关键词「${trimmedQuery}」`);
    }
    filterLabel.textContent = labels.join(" / ");
    filterBar.classList.remove("hidden");
  }
}

function syncQueryParam(query: string): void {
  const url = new URL(window.location.href);
  const trimmed = query.trim();
  if (trimmed) {
    url.searchParams.set("q", trimmed);
  } else {
    url.searchParams.delete("q");
  }
  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState(window.history.state, "", nextUrl);
}

registerPageScript("archive-panel", {
  shouldRun() {
    return document.querySelector(ARCHIVE_PANEL_SELECTOR) !== null;
  },
  init() {
    const panel = document.querySelector<HTMLElement>(ARCHIVE_PANEL_SELECTOR);

    if (!panel) {
      return;
    }

    const searchParams = new URLSearchParams(window.location.search);
    const state: ArchiveFilterState = {
      selectedCategories: getSelectedCategories(searchParams),
      selectedTags: getSelectedTags(searchParams),
      showUncategorized: parseUncategorizedParam(
        searchParams.get("uncategorized"),
      ),
      searchQuery: searchParams.get("q") ?? "",
    };

    const searchForm = panel.querySelector<HTMLFormElement>(
      ARCHIVE_SEARCH_FORM_SELECTOR,
    );
    const searchInput = panel.querySelector<HTMLInputElement>(
      ARCHIVE_SEARCH_INPUT_SELECTOR,
    );
    const clearBtn = panel.querySelector<HTMLButtonElement>(
      ARCHIVE_SEARCH_CLEAR_SELECTOR,
    );
    const resetLink = panel.querySelector<HTMLAnchorElement>(
      ARCHIVE_RESET_LINK_SELECTOR,
    );

    if (searchInput) {
      searchInput.value = state.searchQuery;
    }

    applyArchiveFilters(panel, state);

    const onInput = () => {
      state.searchQuery = searchInput?.value ?? "";
      syncQueryParam(state.searchQuery);
      applyArchiveFilters(panel, state);
    };

    const onSubmit = (event: SubmitEvent) => {
      event.preventDefault();
      state.searchQuery = searchInput?.value ?? "";
      syncQueryParam(state.searchQuery);
      applyArchiveFilters(panel, state);
    };

    const onClear = () => {
      state.searchQuery = "";
      if (searchInput) {
        searchInput.value = "";
      }
      syncQueryParam("");
      applyArchiveFilters(panel, state);
      searchInput?.focus();
    };

    const onResetClick = (event: MouseEvent) => {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      event.preventDefault();
      state.selectedCategories = [];
      state.selectedTags = [];
      state.showUncategorized = false;
      state.searchQuery = "";
      if (searchInput) {
        searchInput.value = "";
      }
      const cleanUrl = `${window.location.pathname}${window.location.hash}`;
      window.history.replaceState(window.history.state, "", cleanUrl);
      applyArchiveFilters(panel, state);
    };

    searchInput?.addEventListener("input", onInput);
    searchForm?.addEventListener("submit", onSubmit);
    clearBtn?.addEventListener("click", onClear);
    resetLink?.addEventListener("click", onResetClick);

    return () => {
      searchInput?.removeEventListener("input", onInput);
      searchForm?.removeEventListener("submit", onSubmit);
      clearBtn?.removeEventListener("click", onClear);
      resetLink?.removeEventListener("click", onResetClick);
      restoreArchivePanel(panel);
    };
  },
});
