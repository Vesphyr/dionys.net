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

export function findActiveHeadingIndex(
  headings: HeadingElement[],
  offsetTop = 150,
): number {
  let left = 0;
  let right = headings.length - 1;
  let activeIndex = -1;

  while (left <= right) {
    const mid = (left + right) >> 1;
    if (headings[mid].getBoundingClientRect().top < offsetTop) {
      activeIndex = mid;
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }

  return activeIndex;
}

export function updateActiveHeading(
  headings: HeadingElement[],
  tocItems: HTMLElement[],
  _scrollY: number,
  offsetTop = 150,
): number {
  const activeIndex = findActiveHeadingIndex(headings, offsetTop);
  tocItems.forEach((item, index) => {
    const shouldBeActive = index === activeIndex;
    if (item.classList.contains("active") !== shouldBeActive) {
      item.classList.toggle("active", shouldBeActive);
    }
  });
  return activeIndex;
}
