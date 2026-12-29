export interface Photo {
  id?: string;
  src: string;
  alt?: string;
  title?: string;
  thumbnail?: string;
  thumbnailAvif?: string;
  thumbnailSmAvif?: string;
  thumbnailXsAvif?: string;
  tags?: string[];
  description?: string;
  date?: string;
  location?: string;
  width?: number;
  height?: number;
}

export interface AlbumJourney {
  id: string;
  title: string;
  order: number;
  shortLabel?: string;
}

export interface AlbumGroup {
  id: string;
  title: string;
  description?: string;
  cover: string;
  coverThumb?: string;
  coverThumbAvif?: string;
  coverThumbSmAvif?: string;
  coverThumbXsAvif?: string;
  date: string;
  location?: string;
  tags?: string[];
  layout?: "grid" | "masonry";
  columns?: number;
  postSlug?: string;
  postAnchor?: string;
  region?: string;
  coords?: [number, number];
  journey?: AlbumJourney;
  notes?: string[];
  photos: Photo[];
}
