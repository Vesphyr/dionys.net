import type { AlbumGroup } from "../types/album";
import { buildPostHref, countAlbumMedia } from "./album-relations";

export interface FootprintPoint {
  x: number;
  y: number;
}

export interface FootprintLabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FootprintNode {
  id: string;
  title: string;
  shortLabel: string;
  order?: number;
  orderLabel?: string;
  region: string;
  location: string;
  date: string;
  coords: [number, number];
  coordsLabel: string;
  mediaLabel: string;
  journeyId?: string;
  journeyTitle?: string;
  albumHref: string;
  postHref?: string;
  postLabel?: string;
  rawX: number;
  rawY: number;
  x: number;
  y: number;
  labelX: number;
  labelY: number;
  textAnchor: "start" | "middle" | "end";
  labelBox: FootprintLabelBox;
  leaderLine?: { x1: number; y1: number; x2: number; y2: number };
}

export interface FootprintTick {
  pos: number;
  label: string;
}

export interface FootprintLocatorBox {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  accent: "primary" | "steel";
}

export interface FootprintPlate {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  width: number;
  height: number;
  plotBounds: { left: number; right: number; top: number; bottom: number };
  lonTicks: FootprintTick[];
  latTicks: FootprintTick[];
  nodes: FootprintNode[];
  routePoints: FootprintPoint[];
  locator?: {
    frame: { x: number; y: number; width: number; height: number };
    boxes: FootprintLocatorBox[];
  };
}

export interface FootprintFilterChip {
  key: string;
  type: "all" | "journey" | "region";
  value: string;
  label: string;
  count: number;
}

export interface FootprintStopPayload {
  id: string;
  title: string;
  shortLabel: string;
  stamp: string;
  region: string;
  journeyId: string;
  location: string;
  date: string;
  coordsLabel: string;
  mediaLabel: string;
  albumHref: string;
  postHref?: string;
  postLabel?: string;
}

export interface FootprintMapData {
  journeyPlate: FootprintPlate | null;
  standalonePlate: FootprintPlate | null;
  filters: FootprintFilterChip[];
  stops: FootprintStopPayload[];
  summary: {
    albumCount: number;
    regionCount: number;
    journeyCount: number;
    mediaCount: number;
  };
}

interface PlateLayoutConfig {
  width: number;
  height: number;
  padding: { left: number; right: number; top: number; bottom: number };
  minNodeDistance: number;
  nodeRadius: number;
  fontSize: number;
  forbiddenBoxes?: FootprintLabelBox[];
  preferredLabelDir?: Record<string, number>;
}

function formatCoordsLabel([lon, lat]: [number, number]): string {
  const lonDir = lon >= 0 ? "E" : "W";
  const latDir = lat >= 0 ? "N" : "S";
  return `${lonDir} ${Math.abs(lon).toFixed(2)}° · ${latDir} ${Math.abs(lat).toFixed(2)}°`;
}

function estimateTextWidth(text: string, fontSize: number): number {
  let units = 0;
  for (const ch of text) {
    if (ch.charCodeAt(0) > 127) {
      units += 1.02;
    } else if (/[A-Z0-9]/.test(ch)) {
      units += 0.6;
    } else if (ch === " " || ch === "·") {
      units += 0.4;
    } else {
      units += 0.54;
    }
  }
  return Math.max(fontSize * 1.5, units * fontSize);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function boxesOverlap(
  a: FootprintLabelBox,
  b: FootprintLabelBox,
  pad = 2,
): boolean {
  return !(
    a.x + a.width + pad < b.x ||
    b.x + b.width + pad < a.x ||
    a.y + a.height + pad < b.y ||
    b.y + b.height + pad < a.y
  );
}

function computeGeoBounds(coordsList: [number, number][]) {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (const [lon, lat] of coordsList) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  const lonSpan = Math.max(0.6, maxLon - minLon);
  const latSpan = Math.max(0.5, maxLat - minLat);
  const padLon = lonSpan * 0.14;
  const padLat = latSpan * 0.16;

  return {
    minLon: minLon - padLon,
    maxLon: maxLon + padLon,
    minLat: minLat - padLat,
    maxLat: maxLat + padLat,
  };
}

function buildProjector(
  bounds: { minLon: number; maxLon: number; minLat: number; maxLat: number },
  plotBounds: { left: number; right: number; top: number; bottom: number },
) {
  const midLatRad = (((bounds.minLat + bounds.maxLat) / 2) * Math.PI) / 180;
  const cosLat = Math.cos(midLatRad);
  const geoW = (bounds.maxLon - bounds.minLon) * cosLat;
  const geoH = bounds.maxLat - bounds.minLat;
  const innerW = plotBounds.right - plotBounds.left;
  const innerH = plotBounds.bottom - plotBounds.top;
  const scale = Math.min(innerW / geoW, innerH / geoH);
  const drawnW = geoW * scale;
  const drawnH = geoH * scale;
  const offsetX = plotBounds.left + (innerW - drawnW) / 2;
  const offsetY = plotBounds.top + (innerH - drawnH) / 2;

  return {
    project: ([lon, lat]: [number, number]): FootprintPoint => ({
      x: round1(offsetX + (lon - bounds.minLon) * cosLat * scale),
      y: round1(offsetY + (bounds.maxLat - lat) * scale),
    }),
    drawnBounds: {
      left: offsetX,
      right: offsetX + drawnW,
      top: offsetY,
      bottom: offsetY + drawnH,
    },
    bounds,
    cosLat,
    scale,
  };
}

function relaxNodePositions(
  nodes: Array<{ x: number; y: number; rawX: number; rawY: number }>,
  minDist: number,
  plotBounds: { left: number; right: number; top: number; bottom: number },
) {
  const clampPad = 14;
  const minX = plotBounds.left + clampPad;
  const maxX = plotBounds.right - clampPad;
  const minY = plotBounds.top + clampPad;
  const maxY = plotBounds.bottom - clampPad;

  for (let iter = 0; iter < 85; iter++) {
    let moved = false;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        if (dist < 0.001) {
          dx = 1;
          dy = -0.35;
          dist = Math.hypot(dx, dy);
        }
        if (dist < minDist) {
          const push = (minDist - dist) * 0.55;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          moved = true;
        }
      }
    }

    // Gentle anchor pull toward true geographic position after repulsion
    for (const node of nodes) {
      node.x += (node.rawX - node.x) * 0.03;
      node.y += (node.rawY - node.y) * 0.03;
      node.x = Math.min(maxX, Math.max(minX, node.x));
      node.y = Math.min(maxY, Math.max(minY, node.y));
    }

    if (!moved && iter > 10) break;
  }

  // Final deterministic hard separation pass
  for (let iter = 0; iter < 40; iter++) {
    let adjusted = false;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.5 + 0.4;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x = Math.min(maxX, Math.max(minX, a.x - nx * push));
          a.y = Math.min(maxY, Math.max(minY, a.y - ny * push));
          b.x = Math.min(maxX, Math.max(minX, b.x + nx * push));
          b.y = Math.min(maxY, Math.max(minY, b.y + ny * push));
          adjusted = true;
        }
      }
    }
    if (!adjusted) break;
  }

  for (const node of nodes) {
    node.x = round1(node.x);
    node.y = round1(node.y);
  }
}

function buildLabelCandidate(
  nodeX: number,
  nodeY: number,
  width: number,
  height: number,
  dx: number,
  dy: number,
  textAnchor: "start" | "middle" | "end",
): {
  labelX: number;
  labelY: number;
  textAnchor: "start" | "middle" | "end";
  box: FootprintLabelBox;
  needsLeader: boolean;
} {
  const labelX = round1(nodeX + dx);
  const labelY = round1(nodeY + dy);
  let boxX = labelX;
  if (textAnchor === "end") boxX = labelX - width;
  if (textAnchor === "middle") boxX = labelX - width / 2;
  const boxY = labelY - height * 0.78;
  return {
    labelX,
    labelY,
    textAnchor,
    box: {
      x: round1(boxX),
      y: round1(boxY),
      width: round1(width),
      height: round1(height),
    },
    needsLeader: Math.hypot(dx, dy) > 22,
  };
}

function placeNodeLabels(
  nodes: FootprintNode[],
  config: PlateLayoutConfig,
  plotBounds: { left: number; right: number; top: number; bottom: number },
) {
  const nodeObstacles: FootprintLabelBox[] = nodes.map((node) => ({
    x: node.x - config.nodeRadius - 2,
    y: node.y - config.nodeRadius - 2,
    width: (config.nodeRadius + 2) * 2,
    height: (config.nodeRadius + 2) * 2,
  }));

  const placedBoxes: FootprintLabelBox[] = [...(config.forbiddenBoxes ?? [])];
  const labelHeight = config.fontSize + 4;

  // Place tightly clustered nodes first so they get first pick of unobstructed space
  const orderIndices = nodes
    .map((_, index) => index)
    .sort((a, b) => {
      const nearest = (idx: number) => {
        let best = Infinity;
        for (let k = 0; k < nodes.length; k++) {
          if (k === idx) continue;
          const d = Math.hypot(
            nodes[k].x - nodes[idx].x,
            nodes[k].y - nodes[idx].y,
          );
          if (d < best) best = d;
        }
        return best;
      };
      return nearest(a) - nearest(b);
    });

  for (const idx of orderIndices) {
    const node = nodes[idx];
    const displayLabel = node.orderLabel
      ? `${node.orderLabel} ${node.shortLabel}`
      : node.shortLabel;
    const width = estimateTextWidth(displayLabel, config.fontSize) + 4;
    const gap = config.nodeRadius + 6;
    const farGap = config.nodeRadius + 20;

    const candidates = [
      buildLabelCandidate(node.x, node.y, width, labelHeight, gap, 4, "start"),
      buildLabelCandidate(node.x, node.y, width, labelHeight, -gap, 4, "end"),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        0,
        -gap - 2,
        "middle",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        0,
        gap + labelHeight * 0.72,
        "middle",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        gap + 2,
        -gap + 2,
        "start",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        -gap - 2,
        -gap + 2,
        "end",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        gap + 2,
        gap + 8,
        "start",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        -gap - 2,
        gap + 8,
        "end",
      ),
      // Extended leader-line fallback candidates for dense clusters
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        farGap + 10,
        -12,
        "start",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        -farGap - 10,
        -12,
        "end",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        farGap + 10,
        18,
        "start",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        -farGap - 10,
        18,
        "end",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        0,
        -farGap - 12,
        "middle",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        0,
        farGap + 18,
        "middle",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        farGap + 24,
        -28,
        "start",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        -farGap - 24,
        -28,
        "end",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        farGap + 28,
        34,
        "start",
      ),
      buildLabelCandidate(
        node.x,
        node.y,
        width,
        labelHeight,
        -farGap - 28,
        34,
        "end",
      ),
    ];

    const preferredIdx = config.preferredLabelDir?.[node.id];
    const plateMinX = 8;
    const plateMaxX = config.width - 8;
    const plateMinY = 26;
    const plateMaxY = config.height - 16;

    let bestCandidate = candidates[0];
    let bestScore = Infinity;

    for (let cIdx = 0; cIdx < candidates.length; cIdx++) {
      const candidate = candidates[cIdx];
      let score = cIdx * 0.5;
      if (preferredIdx !== undefined && cIdx === preferredIdx) {
        score -= 4;
      }

      if (
        candidate.box.x < plateMinX ||
        candidate.box.x + candidate.box.width > plateMaxX ||
        candidate.box.y < plateMinY ||
        candidate.box.y + candidate.box.height > plateMaxY
      ) {
        score += 1000;
      }

      // Slightly discourage going outside plot area ticks, though acceptable if needed
      if (
        candidate.box.x < plotBounds.left - 24 ||
        candidate.box.x + candidate.box.width > plotBounds.right + 28
      ) {
        score += 18;
      }

      for (const box of placedBoxes) {
        if (boxesOverlap(candidate.box, box, 3)) {
          score += 500;
        }
      }

      for (let nIdx = 0; nIdx < nodeObstacles.length; nIdx++) {
        if (boxesOverlap(candidate.box, nodeObstacles[nIdx], 2)) {
          score += nIdx === idx ? 400 : 250;
        }
      }

      if (score < bestScore) {
        bestScore = score;
        bestCandidate = candidate;
      }
    }

    node.labelX = bestCandidate.labelX;
    node.labelY = bestCandidate.labelY;
    node.textAnchor = bestCandidate.textAnchor;
    node.labelBox = bestCandidate.box;
    if (bestCandidate.needsLeader) {
      const targetX =
        bestCandidate.textAnchor === "start"
          ? bestCandidate.box.x - 2
          : bestCandidate.textAnchor === "end"
            ? bestCandidate.box.x + bestCandidate.box.width + 2
            : bestCandidate.box.x + bestCandidate.box.width / 2;
      const targetY = round1(
        bestCandidate.box.y + bestCandidate.box.height / 2,
      );
      node.leaderLine = {
        x1: node.x,
        y1: node.y,
        x2: round1(targetX),
        y2: targetY,
      };
    }
    placedBoxes.push(bestCandidate.box);
  }
}

function buildTicks(
  bounds: { minLon: number; maxLon: number; minLat: number; maxLat: number },
  project: (coords: [number, number]) => FootprintPoint,
): { lonTicks: FootprintTick[]; latTicks: FootprintTick[] } {
  const lonTicks: FootprintTick[] = [];
  const latTicks: FootprintTick[] = [];
  const midLat = (bounds.minLat + bounds.maxLat) / 2;
  const midLon = (bounds.minLon + bounds.maxLon) / 2;

  for (let i = 0; i < 3; i++) {
    const lon =
      bounds.minLon + ((bounds.maxLon - bounds.minLon) * (i + 0.5)) / 3;
    const lat =
      bounds.minLat + ((bounds.maxLat - bounds.minLat) * (i + 0.5)) / 3;
    lonTicks.push({
      pos: project([lon, midLat]).x,
      label: `${lon.toFixed(1)}°E`,
    });
    latTicks.push({
      pos: project([midLon, lat]).y,
      label: `${lat.toFixed(1)}°N`,
    });
  }

  return { lonTicks, latTicks };
}

function buildNodeBase(album: AlbumGroup): FootprintNode {
  const coords = album.coords as [number, number];
  const media = countAlbumMedia(album);
  const order = album.journey?.order;
  const orderLabel =
    order !== undefined ? String(order).padStart(2, "0") : undefined;
  const shortLabel =
    album.journey?.shortLabel ||
    album.location ||
    album.title.replace(/（.*?）/, "").slice(0, 6);

  return {
    id: album.id,
    title: album.title,
    shortLabel,
    order,
    orderLabel,
    region: album.region || "",
    location: album.location || album.region || "",
    date: album.date,
    coords,
    coordsLabel: formatCoordsLabel(coords),
    mediaLabel: media.label,
    journeyId: album.journey?.id,
    journeyTitle: album.journey?.title,
    albumHref: `/albums/${album.id}/`,
    postHref: album.postSlug
      ? buildPostHref(album.postSlug, album.postAnchor)
      : undefined,
    postLabel: album.postAnchor
      ? `阅读「${shortLabel}」章节`
      : album.postSlug
        ? "阅读对应文章"
        : undefined,
    rawX: 0,
    rawY: 0,
    x: 0,
    y: 0,
    labelX: 0,
    labelY: 0,
    textAnchor: "start",
    labelBox: { x: 0, y: 0, width: 0, height: 0 },
  };
}

function buildPlate(
  meta: { id: string; code: string; title: string; subtitle: string },
  albums: AlbumGroup[],
  config: PlateLayoutConfig,
  connectRoute: boolean,
): FootprintPlate | null {
  if (albums.length === 0) return null;

  const plotBounds = {
    left: config.padding.left,
    right: config.width - config.padding.right,
    top: config.padding.top,
    bottom: config.height - config.padding.bottom,
  };

  const bounds = computeGeoBounds(
    albums.map((album) => album.coords as [number, number]),
  );
  const { project } = buildProjector(bounds, plotBounds);
  const nodes = albums.map((album) => {
    const node = buildNodeBase(album);
    const pt = project(node.coords);
    node.rawX = pt.x;
    node.rawY = pt.y;
    node.x = pt.x;
    node.y = pt.y;
    return node;
  });

  relaxNodePositions(nodes, config.minNodeDistance, plotBounds);
  placeNodeLabels(nodes, config, plotBounds);
  const { lonTicks, latTicks } = buildTicks(bounds, project);

  return {
    id: meta.id,
    code: meta.code,
    title: meta.title,
    subtitle: meta.subtitle,
    width: config.width,
    height: config.height,
    plotBounds,
    lonTicks,
    latTicks,
    nodes,
    routePoints: connectRoute ? nodes.map((n) => ({ x: n.x, y: n.y })) : [],
  };
}

const REGION_SHORT_NAMES: Record<string, string> = {
  北京: "京",
  天津: "津",
  河北: "冀",
  山西: "晋",
  内蒙古: "蒙",
  辽宁: "辽",
  吉林: "吉",
  黑龙江: "黑",
  上海: "沪",
  江苏: "苏",
  浙江: "浙",
  安徽: "皖",
  福建: "闽",
  江西: "赣",
  山东: "鲁",
  河南: "豫",
  湖北: "鄂",
  湖南: "湘",
  广东: "粤",
  广西: "桂",
  海南: "琼",
  重庆: "渝",
  四川: "川",
  贵州: "黔",
  云南: "滇",
  西藏: "藏",
  陕西: "陕",
  甘肃: "甘",
  青海: "青",
  宁夏: "宁",
  新疆: "新",
  台湾: "台",
  香港: "港",
  澳门: "澳",
};

function formatRegionsLabel(albums: AlbumGroup[]): string {
  const seen: string[] = [];
  for (const album of albums) {
    const region = album.region?.trim();
    if (!region) continue;
    const short = REGION_SHORT_NAMES[region] ?? region.slice(0, 2);
    if (!seen.includes(short)) {
      seen.push(short);
    }
  }
  if (seen.length === 0) return "足迹";
  if (seen.length > 4) return `${seen.slice(0, 4).join("")}等`;
  return seen.join("");
}

function buildLocator(
  journeyAlbums: AlbumGroup[],
  standaloneAlbums: AlbumGroup[],
  frame: { x: number; y: number; width: number; height: number },
) {
  const allCoords = [...journeyAlbums, ...standaloneAlbums]
    .map((a) => a.coords)
    .filter((c): c is [number, number] => Array.isArray(c) && c.length === 2);

  let minAllLon =
    allCoords.length > 0 ? Math.min(...allCoords.map((c) => c[0])) : 95;
  let maxAllLon =
    allCoords.length > 0 ? Math.max(...allCoords.map((c) => c[0])) : 121;
  let minAllLat =
    allCoords.length > 0 ? Math.min(...allCoords.map((c) => c[1])) : 17.5;
  let maxAllLat =
    allCoords.length > 0 ? Math.max(...allCoords.map((c) => c[1])) : 33.5;

  const lonPad = Math.max(3.5, (maxAllLon - minAllLon) * 0.16);
  const latPad = Math.max(3.0, (maxAllLat - minAllLat) * 0.25);
  minAllLon -= lonPad;
  maxAllLon += lonPad;
  minAllLat -= latPad;
  maxAllLat += latPad;

  const spanLon = Math.max(8, maxAllLon - minAllLon);
  const spanLat = Math.max(6, maxAllLat - minAllLat);
  const centerLon = (minAllLon + maxAllLon) / 2;
  const centerLat = (minAllLat + maxAllLat) / 2;

  const mapBounds = {
    minLon: centerLon - spanLon / 2,
    maxLon: centerLon + spanLon / 2,
    minLat: centerLat - spanLat / 2,
    maxLat: centerLat + spanLat / 2,
  };

  const project = ([lon, lat]: [number, number]) => ({
    x:
      frame.x +
      ((lon - mapBounds.minLon) / (mapBounds.maxLon - mapBounds.minLon)) *
        frame.width,
    y:
      frame.y +
      ((mapBounds.maxLat - lat) / (mapBounds.maxLat - mapBounds.minLat)) *
        frame.height,
  });

  const makeBox = (
    albums: AlbumGroup[],
    label: string,
    accent: "primary" | "steel",
  ): FootprintLocatorBox | null => {
    if (albums.length === 0) return null;
    const coords = albums.map((a) => a.coords as [number, number]);
    const minLon = Math.min(...coords.map((c) => c[0])) - 0.6;
    const maxLon = Math.max(...coords.map((c) => c[0])) + 0.6;
    const minLat = Math.min(...coords.map((c) => c[1])) - 0.6;
    const maxLat = Math.max(...coords.map((c) => c[1])) + 0.6;
    const tl = project([minLon, maxLat]);
    const br = project([maxLon, minLat]);
    return {
      x: round1(tl.x),
      y: round1(tl.y),
      width: round1(Math.max(12, br.x - tl.x)),
      height: round1(Math.max(12, br.y - tl.y)),
      label,
      accent,
    };
  };

  const journeyLabel = formatRegionsLabel(journeyAlbums);
  const standaloneLabel = formatRegionsLabel(standaloneAlbums);
  const boxes = [
    makeBox(journeyAlbums, journeyLabel, "primary"),
    makeBox(standaloneAlbums, standaloneLabel, "steel"),
  ].filter((box): box is FootprintLocatorBox => box !== null);

  return { frame, boxes };
}

export function buildFootprintMapData(albums: AlbumGroup[]): FootprintMapData {
  const mappable = albums.filter(
    (album): album is AlbumGroup & { coords: [number, number] } =>
      Array.isArray(album.coords) && album.coords.length === 2,
  );

  const journeyAlbums = mappable
    .filter((album) => Boolean(album.journey))
    .sort((left, right) => {
      const orderDiff =
        (left.journey?.order ?? 0) - (right.journey?.order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return left.date.localeCompare(right.date);
    });

  const standaloneAlbums = mappable
    .filter((album) => !album.journey)
    .sort((left, right) => left.date.localeCompare(right.date));

  const journeyTitle = journeyAlbums[0]?.journey?.title || "2026 滇川行";
  const journeyPlate = buildPlate(
    {
      id: journeyAlbums[0]?.journey?.id || "journey",
      code: "PLATE 01",
      title: journeyTitle,
      subtitle: `${String(1).padStart(2, "0")}-${String(journeyAlbums.length).padStart(2, "0")} 站`,
    },
    journeyAlbums,
    {
      width: 540,
      height: 290,
      padding: { left: 48, right: 54, top: 44, bottom: 38 },
      minNodeDistance: 36,
      nodeRadius: 8,
      fontSize: 11,
    },
    true,
  );

  const locatorFrame = { x: 218, y: 186, width: 126, height: 68 };
  const standaloneRegionsLabel = formatRegionsLabel(standaloneAlbums);
  const standalonePlate = buildPlate(
    {
      id: "standalone",
      code: "PLATE 02",
      title: `${standaloneRegionsLabel}足迹`,
      subtitle: `${standaloneAlbums.length} 组随拍`,
    },
    standaloneAlbums,
    {
      width: 360,
      height: 290,
      padding: { left: 66, right: 118, top: 44, bottom: 52 },
      minNodeDistance: 44,
      nodeRadius: 8,
      fontSize: 11,
      forbiddenBoxes: [
        {
          x: locatorFrame.x - 6,
          y: locatorFrame.y - 18,
          width: locatorFrame.width + 12,
          height: locatorFrame.height + 24,
        },
      ],
    },
    false,
  );

  if (standalonePlate) {
    standalonePlate.locator = buildLocator(
      journeyAlbums,
      standaloneAlbums,
      locatorFrame,
    );
  }

  // Filter chips: 全部, each journey, then regions sorted by count desc
  const journeyCounts = new Map<string, { title: string; count: number }>();
  const regionCounts = new Map<string, number>();

  for (const album of albums) {
    if (album.journey) {
      const prev = journeyCounts.get(album.journey.id);
      journeyCounts.set(album.journey.id, {
        title: album.journey.title,
        count: (prev?.count ?? 0) + 1,
      });
    }
    if (album.region) {
      regionCounts.set(album.region, (regionCounts.get(album.region) ?? 0) + 1);
    }
  }

  const filters: FootprintFilterChip[] = [
    {
      key: "all",
      type: "all",
      value: "all",
      label: "全部",
      count: albums.length,
    },
    ...Array.from(journeyCounts.entries()).map(([id, info]) => ({
      key: `journey:${id}`,
      type: "journey" as const,
      value: id,
      label: info.title,
      count: info.count,
    })),
    ...Array.from(regionCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"))
      .map(([region, count]) => ({
        key: `region:${region}`,
        type: "region" as const,
        value: region,
        label: region,
        count,
      })),
  ];

  // Stop payloads follow the album list order for predictable default selection
  const stops: FootprintStopPayload[] = albums.map((album) => {
    const media = countAlbumMedia(album);
    const shortLabel =
      album.journey?.shortLabel ||
      album.location ||
      album.title.replace(/（.*?）/, "");
    const stamp = album.journey
      ? `${album.journey.title} · 第 ${String(album.journey.order).padStart(2, "0")} 站`
      : `${album.region || "随拍"} · 独立相册`;

    return {
      id: album.id,
      title: album.title,
      shortLabel,
      stamp,
      region: album.region || "",
      journeyId: album.journey?.id || "",
      location: album.location || album.region || "",
      date: album.date.replace(/-/g, "/"),
      coordsLabel: album.coords ? formatCoordsLabel(album.coords) : "",
      mediaLabel: media.label,
      albumHref: `/albums/${album.id}/`,
      postHref: album.postSlug
        ? buildPostHref(album.postSlug, album.postAnchor)
        : undefined,
      postLabel: album.postAnchor
        ? "阅读对应章节"
        : album.postSlug
          ? "阅读对应文章"
          : undefined,
    };
  });

  return {
    journeyPlate,
    standalonePlate,
    filters,
    stops,
    summary: {
      albumCount: albums.length,
      regionCount: regionCounts.size,
      journeyCount: journeyCounts.size,
      mediaCount: albums.reduce((sum, album) => sum + album.photos.length, 0),
    },
  };
}
