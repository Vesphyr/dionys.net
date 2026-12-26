import { registerPageScript } from "./page-lifecycle.ts";

const ARCHIVE_PANEL_SELECTOR = "#archive-panel";
const ARCHIVE_GROUP_SELECTOR = "[data-archive-group]";
const ARCHIVE_POST_SELECTOR = "[data-archive-post]";
const ARCHIVE_COUNT_SELECTOR = "[data-archive-count]";
const ARCHIVE_EMPTY_SELECTOR = "[data-archive-empty]";
const ARCHIVE_FILTER_BAR_SELECTOR = "[data-archive-filter-bar]";
const ARCHIVE_FILTER_LABEL_SELECTOR = "[data-archive-filter-label]";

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
) {
  const hasAnyFilter =
    selectedCategories.length > 0 ||
    selectedTags.length > 0 ||
    showUncategorized;
  const links = panel.querySelectorAll<HTMLAnchorElement>(
    ARCHIVE_CATEGORY_LINK_SELECTOR,
  );
  links.forEach((link) => {
    const linkCategory = link.dataset.archiveCategoryLink ?? "";
    const isActive =
      linkCategory === ""
        ? !hasAnyFilter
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

  emptyState?.classList.add("hidden");
  panel
    .querySelector<HTMLElement>(ARCHIVE_FILTER_BAR_SELECTOR)
    ?.classList.add("hidden");
  syncActiveCategoryLinks(panel, [], [], false);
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
    const selectedCategories = getSelectedCategories(searchParams);
    const selectedTags = getSelectedTags(searchParams);
    const showUncategorized = searchParams.get("uncategorized") !== null;
    const hasFilters =
      selectedCategories.length > 0 ||
      selectedTags.length > 0 ||
      showUncategorized;

    if (!hasFilters) {
      restoreArchivePanel(panel);
      return () => {
        restoreArchivePanel(panel);
      };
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
          selectedCategories,
          selectedTags,
          showUncategorized,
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
      selectedCategories,
      selectedTags,
      showUncategorized,
    );

    const filterBar = panel.querySelector<HTMLElement>(
      ARCHIVE_FILTER_BAR_SELECTOR,
    );
    const filterLabel = panel.querySelector<HTMLElement>(
      ARCHIVE_FILTER_LABEL_SELECTOR,
    );
    if (filterBar && filterLabel) {
      const labels = [
        ...selectedCategories,
        ...selectedTags.map((tag) => `#${tag}`),
      ];
      if (showUncategorized) {
        labels.push("未分类");
      }
      filterLabel.textContent = labels.join(" / ");
      filterBar.classList.remove("hidden");
    }

    return () => {
      restoreArchivePanel(panel);
    };
  },
});
