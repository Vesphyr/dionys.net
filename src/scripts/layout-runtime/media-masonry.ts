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
  setLastWidth: (width: number) => void;
}

const activeBindings = new Map<HTMLElement, GridBinding>();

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

interface MasonryMeasure {
  grid: HTMLElement;
  items: HTMLElement[];
  colWidth: number;
  gap: number;
  containerWidth: number;
}

function layoutGrids(
  grids: readonly HTMLElement[],
  onWidthMeasured?: (grid: HTMLElement, width: number) => void,
): void {
  const connected = grids.filter((grid) => grid.isConnected);
  if (connected.length === 0) return;

  const rootFontSize =
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize) ||
    16;
  const isDesktop = window.matchMedia("(min-width: 768px)").matches;
  const fallbackGap = isDesktop ? rootFontSize * 0.9 : rootFontSize * 0.75;

  // Phase 1: read container widths & gaps for all grids before any style writes.
  const measures: MasonryMeasure[] = [];
  for (const grid of connected) {
    const items = Array.from(grid.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement &&
        child.classList.contains("md-media-item"),
    );
    if (items.length < 2) continue;

    const containerWidth = grid.clientWidth;
    if (containerWidth <= 0) continue;

    const parsedGap = Number.parseFloat(getComputedStyle(grid).columnGap);
    const gap =
      Number.isFinite(parsedGap) && parsedGap > 0 ? parsedGap : fallbackGap;
    const colWidth = (containerWidth - gap) / 2;
    if (colWidth <= 0) continue;

    measures.push({ grid, items, colWidth, gap, containerWidth });
  }
  if (measures.length === 0) return;

  // Phase 2: apply masonry class & column widths across all grids.
  for (const m of measures) {
    m.grid.classList.add("is-masonry");
    for (const item of m.items) {
      item.style.width = `${m.colWidth}px`;
    }
  }

  // Phase 3: read all item heights in a single reflow across all grids.
  const allHeights = measures.map((m) =>
    m.items.map((item) => item.getBoundingClientRect().height),
  );

  // Phase 4: write final absolute coordinates & container heights.
  for (let g = 0; g < measures.length; g += 1) {
    const m = measures[g];
    const { positions, totalHeight } = computeTwoColumnMasonry(
      allHeights[g],
      m.colWidth,
      m.gap,
    );
    for (let i = 0; i < m.items.length; i += 1) {
      m.items[i].style.left = `${positions[i].left}px`;
      m.items[i].style.top = `${positions[i].top}px`;
    }
    m.grid.style.height = `${totalHeight}px`;
    onWidthMeasured?.(m.grid, m.containerWidth);
  }
}

function bindMediaGrid(grid: HTMLElement): GridBinding {
  let rafId = 0;
  let lastWidth = -1;
  let disposed = false;
  const cleanupListeners: Array<() => void> = [];

  const setLastWidth = (width: number) => {
    lastWidth = width;
  };

  const layout = (): void => {
    if (disposed || !grid.isConnected) return;
    layoutGrids([grid], (_g, width) => {
      lastWidth = width;
    });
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

  return {
    layout,
    dispose,
    setLastWidth,
  };
}

export function initMediaMasonry(): () => void {
  pruneDetachedBindings();

  const grids = Array.from(
    document.querySelectorAll<HTMLElement>(".custom-md .md-media-grid"),
  );
  for (const grid of grids) {
    if (!activeBindings.has(grid)) {
      activeBindings.set(grid, bindMediaGrid(grid));
    }
  }

  layoutGrids(grids, (grid, width) => {
    activeBindings.get(grid)?.setLastWidth(width);
  });

  return disposeAllBindings;
}
