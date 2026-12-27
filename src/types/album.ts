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
  photos: Photo[];
}
