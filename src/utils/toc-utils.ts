export type HeadingElement = Element & {
  id: string;
  tagName: string;
  textContent: string | null;
  depth?: number;
  getBoundingClientRect(): DOMRect;
};

export type HeadingData = {
  depth: number;
  slug: string;
  text: string;
};

export type HeadingLike = HeadingElement | HeadingData;

export function getMinLevel(headings: HeadingLike[]): number {
  let minLevel = 6;
  headings.forEach((heading) => {
    const level =
      "depth" in heading && typeof heading.depth === "number"
        ? heading.depth
        : parseInt((heading as HeadingElement).tagName[1]);
    if (level < minLevel) minLevel = level;
  });
  return minLevel;
}

function getTopLevelContentSection(heading: HeadingElement): Element | null {
  if (typeof heading.closest !== "function") return null;
  let current: Element | null = heading.closest("section");
  while (current) {
    const parent = current.parentElement;
    if (parent?.classList?.contains("custom-md")) {
      return current;
    }
    current = parent ? parent.closest("section") : null;
  }
  return null;
}

export function findActiveHeadingIndex(
  headings: HeadingElement[],
  offsetTop = 150,
): number {
  let left = 0;
  let right = headings.length - 1;
  let activeIndex = -1;

  while (left <= right) {
    const mid = (left + right) >> 1;
    const heading = headings[mid];
    const topSection = getTopLevelContentSection(heading);
    if (topSection) {
      const secRect = topSection.getBoundingClientRect();
      if (secRect.top >= offsetTop) {
        right = mid - 1;
        continue;
      }
      if (secRect.bottom <= offsetTop) {
        activeIndex = mid;
        left = mid + 1;
        continue;
      }
    }
    if (heading.getBoundingClientRect().top < offsetTop) {
      activeIndex = mid;
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }

  return activeIndex;
}
