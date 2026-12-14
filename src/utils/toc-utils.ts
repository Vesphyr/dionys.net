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

export function updateActiveHeading(
  headings: HeadingElement[],
  tocItems: HTMLElement[],
  scrollY: number,
  offsetTop = 150,
): number {
  let activeIndex = -1;
  for (let i = 0; i < headings.length; i++) {
    const heading = headings[i];
    if (heading.getBoundingClientRect().top + scrollY < scrollY + offsetTop) {
      activeIndex = i;
    } else {
      break;
    }
  }
  tocItems.forEach((item, index) => {
    item.classList.toggle("active", index === activeIndex);
  });
  return activeIndex;
}
