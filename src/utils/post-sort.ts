import { getCanonicalPostSlug } from "./post-routes";

export type PostLike = {
  id: string;
  data: {
    title?: string;
    published: Date | string;
    pinned?: boolean;
    priority?: number;
    alias?: string;
    permalink?: string;
    prevSlug?: string;
    prevTitle?: string;
    nextSlug?: string;
    nextTitle?: string;
  };
};

function toTimestamp(value: Date | string): number {
  if (value instanceof Date) {
    return value.getTime();
  }
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

export function comparePostOrder(left: PostLike, right: PostLike): number {
  if (left.data.pinned && !right.data.pinned) return -1;
  if (!left.data.pinned && right.data.pinned) return 1;
  if (left.data.pinned && right.data.pinned) {
    const leftPriority = left.data.priority;
    const rightPriority = right.data.priority;
    if (leftPriority !== undefined && rightPriority !== undefined) {
      if (leftPriority !== rightPriority) {
        return leftPriority - rightPriority;
      }
    } else if (leftPriority !== undefined) {
      return -1;
    } else if (rightPriority !== undefined) {
      return 1;
    }
  }
  const timestampDiff =
    toTimestamp(right.data.published) - toTimestamp(left.data.published);
  if (timestampDiff !== 0) {
    return timestampDiff;
  }
  return 0;
}

export function sortPosts<T extends PostLike>(posts: T[]): T[] {
  return [...posts].sort(comparePostOrder);
}

export function assignAdjacentPosts<T extends PostLike>(posts: T[]): T[] {
  for (let index = 0; index < posts.length; index += 1) {
    const current = posts[index];
    const previous = posts[index + 1];
    const next = posts[index - 1];
    current.data.prevSlug = previous ? getCanonicalPostSlug(previous) : "";
    current.data.prevTitle = previous?.data.title || "";
    current.data.nextSlug = next ? getCanonicalPostSlug(next) : "";
    current.data.nextTitle = next?.data.title || "";
  }
  return posts;
}
