export interface MasonryItemPosition {
  left: number;
  top: number;
  column: 0 | 1;
}

export interface MasonryLayoutResult {
  positions: MasonryItemPosition[];
  totalHeight: number;
}

/**
 * Compute 2-column shortest-column masonry positions while preserving
 * the original DOM order of items (for Fancybox sequencing and accessibility).
 */
export function computeTwoColumnMasonry(
  heights: readonly number[],
  colWidth: number,
  gap: number,
): MasonryLayoutResult {
  const safeGap = Number.isFinite(gap) && gap >= 0 ? gap : 0;
  const safeColWidth = Number.isFinite(colWidth) && colWidth > 0 ? colWidth : 0;
  const colHeights: [number, number] = [0, 0];
  const positions: MasonryItemPosition[] = [];

  for (const rawHeight of heights) {
    const h = Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : 0;
    // Tie-break prefers column 0 (left) so rows start left-to-right.
    const column: 0 | 1 = colHeights[0] <= colHeights[1] ? 0 : 1;
    const top = colHeights[column];
    const left = column === 0 ? 0 : safeColWidth + safeGap;
    positions.push({ left, top, column });

    if (h > 0) {
      colHeights[column] = top + h + safeGap;
    }
  }

  const tallest = Math.max(colHeights[0], colHeights[1]);
  const totalHeight = tallest > 0 ? Math.max(0, tallest - safeGap) : 0;
  return { positions, totalHeight };
}

interface GridBinding {
  layout: () => void;
  dispose: () => void;
}

declare global {
  interface Window {
    __mediaMasonryNavBound?: boolean;
  }
}

const activeBindings = new Map<HTMLElement, GridBinding>();

function getGridGapPx(grid: HTMLElement): number {
  const parsed = Number.parseFloat(getComputedStyle(grid).columnGap);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  const rootFontSize =
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize) ||
    16;
  return window.matchMedia("(min-width: 768px)").matches
    ? rootFontSize * 0.9
    : rootFontSize * 0.75;
}

function disposeAllBindings(): void {
  for (const binding of activeBindings.values()) {
    binding.dispose();
  }
  activeBindings.clear();
}

function pruneDetachedBindings(): void {
  for (const [grid, binding] of activeBindings) {
    if (!grid.isConnected) {
      binding.dispose();
      activeBindings.delete(grid);
    }
  }
}

function bindMediaGrid(grid: HTMLElement): GridBinding {
  let rafId = 0;
  let lastWidth = -1;
  let disposed = false;
  const cleanupListeners: Array<() => void> = [];

  const layout = (): void => {
    if (disposed || !grid.isConnected) return;

    const items = Array.from(grid.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement &&
        child.classList.contains("md-media-item"),
    );
    if (items.length < 2) return;

    const containerWidth = grid.clientWidth;
    if (containerWidth <= 0) return;

    const gap = getGridGapPx(grid);
    const colWidth = (containerWidth - gap) / 2;
    if (colWidth <= 0) return;

    grid.classList.add("is-masonry");

    // Batch 1: apply uniform column width so height measurements reflect final aspect ratios.
    for (const item of items) {
      item.style.width = `${colWidth}px`;
    }

    // Batch 2: read all rendered heights in a single reflow.
    const heights = items.map((item) => item.getBoundingClientRect().height);

    // Batch 3: position each item into the currently shorter column.
    const { positions, totalHeight } = computeTwoColumnMasonry(
      heights,
      colWidth,
      gap,
    );
    for (let i = 0; i < items.length; i += 1) {
      items[i].style.left = `${positions[i].left}px`;
      items[i].style.top = `${positions[i].top}px`;
    }
    grid.style.height = `${totalHeight}px`;
    lastWidth = containerWidth;
  };

  const scheduleLayout = (): void => {
    if (disposed || rafId !== 0) return;
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      layout();
    });
  };

  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(() => {
      if (disposed) return;
      const currentWidth = grid.clientWidth;
      if (currentWidth > 0 && Math.abs(currentWidth - lastWidth) > 0.5) {
        scheduleLayout();
      }
    });
    observer.observe(grid);
    cleanupListeners.push(() => observer.disconnect());
  }

  for (const img of grid.querySelectorAll<HTMLImageElement>("img")) {
    if (!img.complete || img.naturalWidth === 0) {
      const onDone = () => scheduleLayout();
      img.addEventListener("load", onDone, { once: true });
      img.addEventListener("error", onDone, { once: true });
      cleanupListeners.push(() => {
        img.removeEventListener("load", onDone);
        img.removeEventListener("error", onDone);
      });
    }
  }

  for (const video of grid.querySelectorAll<HTMLVideoElement>("video")) {
    const onResize = () => scheduleLayout();
    video.addEventListener("loadedmetadata", onResize);
    video.addEventListener("loadeddata", onResize);
    video.addEventListener("resize", onResize);
    cleanupListeners.push(() => {
      video.removeEventListener("loadedmetadata", onResize);
      video.removeEventListener("loadeddata", onResize);
      video.removeEventListener("resize", onResize);
    });
  }

  layout();

  const dispose = (): void => {
    disposed = true;
    if (rafId !== 0) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    for (const fn of cleanupListeners) {
      fn();
    }
    cleanupListeners.length = 0;
  };

  return { layout, dispose };
}

export function initMediaMasonry(): void {
  if (!window.__mediaMasonryNavBound) {
    window.__mediaMasonryNavBound = true;
    document.addEventListener("astro:before-swap", disposeAllBindings);
  }

  pruneDetachedBindings();

  const grids = document.querySelectorAll<HTMLElement>(
    ".custom-md .md-media-grid",
  );
  for (const grid of grids) {
    const existing = activeBindings.get(grid);
    if (existing) {
      existing.layout();
      continue;
    }
    activeBindings.set(grid, bindMediaGrid(grid));
  }
}
