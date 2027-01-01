import type { AlbumGroup } from "../types/album";

const VIDEO_SRC_RE = /\.(mp4|webm|mov)$/i;

export function isVideoSrc(src: string): boolean {
  return VIDEO_SRC_RE.test(src);
}

export function countAlbumMedia(album: Pick<AlbumGroup, "photos">): {
  photos: number;
  videos: number;
  total: number;
  label: string;
} {
  const videos = album.photos.filter((photo) => isVideoSrc(photo.src)).length;
  const photos = album.photos.length - videos;
  const label = videos > 0 ? `${photos} 张 · ${videos} 视频` : `${photos} 张`;
  return {
    photos,
    videos,
    total: album.photos.length,
    label,
  };
}

export function buildPostHref(postSlug: string, postAnchor?: string): string {
  const cleanSlug = postSlug.replace(/^\/+|\/+$/g, "").replace(/^posts\//, "");
  const basePath = `/posts/${cleanSlug}/`;
  const cleanAnchor = postAnchor?.trim().replace(/^#+/, "");
  if (!cleanAnchor) return basePath;
  return `${basePath}#${encodeURIComponent(cleanAnchor)}`;
}

export function getAlbumsForPost(
  albums: AlbumGroup[],
  canonicalSlug: string,
): AlbumGroup[] {
  const normalizedSlug = canonicalSlug
    .replace(/^\/+|\/+$/g, "")
    .replace(/^posts\//, "");
  return albums
    .filter((album) => album.postSlug === normalizedSlug)
    .sort((left, right) => {
      const leftOrder = left.journey?.order;
      const rightOrder = right.journey?.order;
      if (
        leftOrder !== undefined &&
        rightOrder !== undefined &&
        leftOrder !== rightOrder
      ) {
        return leftOrder - rightOrder;
      }
      return left.date.localeCompare(right.date);
    });
}

export interface JourneyNeighbors {
  journeyId: string;
  journeyTitle: string;
  index: number;
  total: number;
  prev?: AlbumGroup;
  next?: AlbumGroup;
}

export function getJourneyNeighbors(
  albums: AlbumGroup[],
  current: AlbumGroup,
): JourneyNeighbors | null {
  if (!current.journey) return null;
  const { id, title } = current.journey;
  const stops = albums
    .filter((album) => album.journey?.id === id)
    .sort((left, right) => {
      const orderDiff =
        (left.journey?.order ?? 0) - (right.journey?.order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return left.date.localeCompare(right.date);
    });

  const idx = stops.findIndex((album) => album.id === current.id);
  if (idx === -1) return null;

  return {
    journeyId: id,
    journeyTitle: title,
    index: idx + 1,
    total: stops.length,
    prev: idx > 0 ? stops[idx - 1] : undefined,
    next: idx < stops.length - 1 ? stops[idx + 1] : undefined,
  };
}

export interface StandaloneAlbumNeighbors {
  index: number;
  total: number;
  prev?: AlbumGroup;
  next?: AlbumGroup;
}

export function getStandaloneAlbumNeighbors(
  albums: AlbumGroup[],
  current: AlbumGroup,
): StandaloneAlbumNeighbors | null {
  if (current.journey) return null;
  const standalone = albums
    .filter((album) => !album.journey)
    .sort((left, right) => right.date.localeCompare(left.date));
  const idx = standalone.findIndex((album) => album.id === current.id);
  if (idx === -1 || standalone.length <= 1) return null;

  return {
    index: idx + 1,
    total: standalone.length,
    prev: idx > 0 ? standalone[idx - 1] : undefined,
    next: idx < standalone.length - 1 ? standalone[idx + 1] : undefined,
  };
}
