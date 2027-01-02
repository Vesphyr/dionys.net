import {
  buildProunTowerGeometry,
  computeTowerLayout,
  FRAME_CORNER_PAD,
  renderProunCoreDynamic,
  renderTowerBackBucket,
  renderTowerBackLayer,
  renderTowerFrontLayer,
  TOWER_TILT_RAD,
  type TowerPalette,
  type TowerSceneGeometry,
} from "./proun-tower-3d";
import type { SceneRenderer } from "./types";

type ConstructPalette = TowerPalette & {
  wedgeAlphaDesktop: number;
  wedgeAlphaMobile: number;
  rayLightAlpha: number;
  arcLightAlphaScale: number;
  topLineAlpha: number;
  cornerAlpha: number;
};

// 构成主义 A0（真 3D 轴测 Proun 双层桁架塔 + 未来主义塔尖广播，炭灰夜版 / 骨白海报昼版无缝切换）
// - 塔体由 proun-tower-3d.ts 在统一右手 3D 坐标与远摄透视相机下实时建构，严格背面剔除与 9 桶拓扑遮挡
// - 含双层空间钢桁架核心、仰视朱红工字钢悬臂梁、哑光黑阶梯夹板、四层悬挑信号观测台、
//   悬浮正交方管线框立方体（内芯双轴慢速自转 + 滚动惯性）与八面体广播塔尖
// - 叠加极简外框、四角套印标、悬索信号脉冲与稀疏硬边版画微尘
const NIGHT_PALETTE: ConstructPalette = {
  isNight: true,
  vermilion: "218, 52, 35",
  vermilionHi: "238, 76, 56",
  vermilionLo: "146, 28, 20",
  line: "239, 229, 208", // #EFE5D0 骨白排线（广播 / 外框）
  ink: "12, 11, 12", // 深炭墨结构描边
  wire: "226, 216, 196", // 悬索与细框线
  rim: "234, 224, 204", // 哑光黑配重台 / 夹板高光棱
  steelHi: "158, 172, 188", // 受光钢灰
  steel: "128, 142, 158", // 标准结构钢
  steelDark: "88, 98, 114", // 背光深钢
  steelBack: "66, 76, 92", // 后层与内芯双层桁架暗钢
  white: "239, 230, 209",
  black: "38, 38, 44", // 哑光石墨（与 #0a0909 炭黑底保持层次）
  wedgeAlphaDesktop: 0.095,
  wedgeAlphaMobile: 0.055,
  rayLightAlpha: 0.18,
  arcLightAlphaScale: 1.15,
  topLineAlpha: 0.2,
  cornerAlpha: 0.62,
};

const DAY_PALETTE: ConstructPalette = {
  isNight: false,
  vermilion: "204, 42, 26", // 活版朱红（更高饱和度，避免纸底发灰）
  vermilionHi: "224, 54, 34",
  vermilionLo: "138, 26, 18",
  line: "20, 18, 18", // 炭墨排线
  ink: "16, 14, 14",
  wire: "20, 18, 18",
  rim: "249, 244, 232", // 象牙亮高光棱
  steelHi: "122, 134, 148",
  steel: "88, 100, 114",
  steelDark: "52, 60, 72",
  steelBack: "32, 38, 48",
  white: "249, 244, 232", // #f9f4e8 亮象牙纸面（与 #efe5d0 底纸拉开层次）
  black: "20, 18, 20", // 哑光深墨
  wedgeAlphaDesktop: 0.075,
  wedgeAlphaMobile: 0.045,
  rayLightAlpha: 0.22,
  arcLightAlphaScale: 1.2,
  topLineAlpha: 0.22,
  cornerAlpha: 0.74,
};

function readPalette(): ConstructPalette {
  if (typeof document === "undefined") return NIGHT_PALETTE;
  return document.documentElement.getAttribute("data-theme") === "day"
    ? DAY_PALETTE
    : NIGHT_PALETTE;
}

const ASSEMBLY_DURATION_MS = 1200;

let assemblyGeneration = 0;
let cachedMaxScroll: number | null = null;
let scrollMetricsBound = false;

function refreshMaxScroll(): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    cachedMaxScroll = 0;
    return;
  }
  cachedMaxScroll = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight,
  );
}

function bindScrollMetrics(): void {
  if (
    scrollMetricsBound ||
    typeof window === "undefined" ||
    typeof document === "undefined"
  ) {
    return;
  }
  scrollMetricsBound = true;
  refreshMaxScroll();
  window.addEventListener("resize", refreshMaxScroll, { passive: true });
  document.addEventListener("astro:page-load", refreshMaxScroll);
  if (typeof ResizeObserver !== "undefined" && document.documentElement) {
    const observer = new ResizeObserver(() => refreshMaxScroll());
    observer.observe(document.documentElement);
  }
}

export function triggerConstructivismAssembly(): void {
  assemblyGeneration += 1;
  refreshMaxScroll();
}

function readScrollProgress(): number {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return 0;
  }
  bindScrollMetrics();
  if (cachedMaxScroll === null) {
    refreshMaxScroll();
  }
  const maxScroll = cachedMaxScroll ?? 0;
  if (maxScroll <= 1) return 0;
  return Math.min(1, Math.max(0, window.scrollY / maxScroll));
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function easeMechOut(p: number): number {
  const c = Math.min(1, Math.max(0, p));
  return 1 - Math.pow(1 - c, 3.2);
}

function ensureCanvasSize(
  canvas: HTMLCanvasElement,
  targetW: number,
  targetH: number,
): void {
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
}

function prepareOffscreen(
  canvas: HTMLCanvasElement,
  targetW: number,
  targetH: number,
  dpr: number,
): CanvasRenderingContext2D | null {
  ensureCanvasSize(canvas, targetW, targetH);
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, targetW, targetH);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return c;
}

declare global {
  interface Window {
    __constructPointerBound?: boolean;
  }
}

let sharedPtrTargetX = 0;
let sharedPtrTargetY = 0;

function bindFinePointer(): void {
  if (
    typeof window === "undefined" ||
    window.__constructPointerBound ||
    !window.matchMedia?.("(pointer: fine)").matches
  ) {
    return;
  }
  window.__constructPointerBound = true;
  window.addEventListener(
    "pointermove",
    (event) => {
      if (prefersReducedMotion()) {
        sharedPtrTargetX = 0;
        sharedPtrTargetY = 0;
        return;
      }
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      sharedPtrTargetX = Math.min(1, Math.max(-1, (event.clientX / w) * 2 - 1));
      sharedPtrTargetY = Math.min(1, Math.max(-1, (event.clientY / h) * 2 - 1));
    },
    { passive: true },
  );
  const resetPtr = () => {
    sharedPtrTargetX = 0;
    sharedPtrTargetY = 0;
  };
  document.addEventListener("pointerleave", resetPtr);
  window.addEventListener("blur", resetPtr);
}

type DustGlyph = {
  xNorm: number;
  yNorm: number;
  speed: number;
  size: number;
  kind: 0 | 1 | 2 | 3; // 0: +, 1: hollow □, 2: 23.5° tick /, 3: vermilion ▪
  layer: 0 | 1;
  alpha: number;
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildDustGlyphs(w: number, h: number): DustGlyph[] {
  const isMobile = w < 768;
  const count = isMobile ? 16 : 30;
  const cols = isMobile ? 4 : 6;
  const rows = Math.ceil(count / cols);
  const rand = mulberry32((w * 73856093) ^ (h * 19349663) ^ 0x51a7c3);
  const out: DustGlyph[] = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const xNorm = (col + 0.14 + rand() * 0.72) / cols;
    const yNorm = (row + 0.14 + rand() * 0.72) / rows;
    const layer: 0 | 1 = rand() < 0.58 ? 0 : 1;
    const rKind = rand();
    const kind: 0 | 1 | 2 | 3 =
      rKind < 0.34 ? 0 : rKind < 0.62 ? 1 : rKind < 0.84 ? 2 : 3;
    const size = layer === 0 ? 2.6 + rand() * 1.4 : 3.4 + rand() * 2.0;
    const speed = layer === 0 ? 10 + rand() * 8 : 19 + rand() * 12;
    const alpha =
      kind === 3
        ? layer === 0
          ? 0.48 + rand() * 0.16
          : 0.58 + rand() * 0.2
        : layer === 0
          ? 0.22 + rand() * 0.12
          : 0.3 + rand() * 0.16;
    out.push({ xNorm, yNorm, speed, size, kind, layer, alpha });
  }
  return out;
}

export function createConstructivismScene(): SceneRenderer {
  bindFinePointer();
  let smoothedScroll = readScrollProgress();
  let lastTargetScroll = smoothedScroll;
  let scrollMomentum = 0;
  let smoothedPtrX = 0;
  let smoothedPtrY = 0;
  let transmittingLevel = 0;
  let coreSpinAngle = 0;
  let wavePhase = 0;
  let coreFloatPhase = 0;
  let beaconPhase = 0;
  let pulsePhase = 0;
  let dustTime = 0;
  let dustGlyphs: DustGlyph[] = [];
  let dustKey = "";
  let seenGeneration = assemblyGeneration;
  let assemblyStartMs: number | null = null;
  const isMobileInit =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(pointer: coarse)").matches ||
      window.innerWidth < 768);
  let assemblyDone = prefersReducedMotion() || isMobileInit;

  let cachedGeom: TowerSceneGeometry | null = null;
  let geomKey = "";
  let cacheKey = "";

  let backdropStaticCanvas: HTMLCanvasElement | null = null;
  let towerBackCanvas: HTMLCanvasElement | null = null;
  let towerFrontCanvas: HTMLCanvasElement | null = null;
  let frameStaticCanvas: HTMLCanvasElement | null = null;
  let bakeKey = "";
  let bakeStage = 0;
  let bakeBackCursor = 0;

  const resize = (_w: number, _h: number) => {
    geomKey = "";
    dustKey = "";
    cacheKey = "";
    bakeKey = "";
    bakeStage = 0;
    bakeBackCursor = 0;
  };

  const ensureGeometry = (w: number, h: number): TowerSceneGeometry => {
    const nextGeomKey = `${w}x${h}`;
    if (!cachedGeom || geomKey !== nextGeomKey) {
      cachedGeom = buildProunTowerGeometry(w, h);
      geomKey = nextGeomKey;
      cacheKey = "";
      bakeKey = "";
      bakeStage = 0;
      bakeBackCursor = 0;
    }
    return cachedGeom;
  };

  const ensureDust = (w: number, h: number): DustGlyph[] => {
    const nextDustKey = `${w}x${h}`;
    if (dustKey !== nextDustKey) {
      dustGlyphs = buildDustGlyphs(w, h);
      dustKey = nextDustKey;
    }
    return dustGlyphs;
  };

  const prewarmStep = (w: number, h: number, dpr: number): boolean => {
    if (typeof document === "undefined" || w <= 0 || h <= 0) return false;
    const nextGeomKey = `${w}x${h}`;
    if (!cachedGeom || geomKey !== nextGeomKey) {
      ensureGeometry(w, h);
      return true;
    }

    const pal = readPalette();
    const themeTag = pal.isNight ? "night" : "day";
    const nextCacheKey = `${w}x${h}@${dpr}:${themeTag}`;
    if (cacheKey === nextCacheKey) return false;

    if (bakeKey !== nextCacheKey) {
      bakeKey = nextCacheKey;
      bakeStage = 0;
      bakeBackCursor = 0;
    }

    const geom = cachedGeom;
    const layout = geom.layout ?? computeTowerLayout(w, h);
    const isMobile = w < 768;
    const alphaScale = isMobile ? (pal.isNight ? 0.78 : 0.86) : 1;
    const targetW = Math.max(1, Math.round(w * dpr));
    const targetH = Math.max(1, Math.round(h * dpr));

    if (bakeStage === 0) {
      backdropStaticCanvas ??= document.createElement("canvas");
      frameStaticCanvas ??= document.createElement("canvas");
      const bctx = prepareOffscreen(
        backdropStaticCanvas,
        targetW,
        targetH,
        dpr,
      );
      const fctx = prepareOffscreen(frameStaticCanvas, targetW, targetH, dpr);
      if (bctx && fctx) {
        drawFuturistBroadcastStatic(
          bctx,
          pal,
          w,
          h,
          layout.apexX,
          layout.apexY,
          1,
        );
        drawMinimalFrame(fctx, pal, w, h);
      }
      bakeStage = 1;
      bakeBackCursor = 0;
      return true;
    }

    if (bakeStage === 1) {
      towerBackCanvas ??= document.createElement("canvas");
      let tbctx: CanvasRenderingContext2D | null;
      if (bakeBackCursor === 0) {
        tbctx = prepareOffscreen(towerBackCanvas, targetW, targetH, dpr);
      } else {
        tbctx = towerBackCanvas.getContext("2d");
        tbctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      const step = isMobile ? 1 : 2;
      const end = Math.min(geom.backBuckets.length, bakeBackCursor + step);
      if (tbctx) {
        for (let i = bakeBackCursor; i < end; i++) {
          renderTowerBackBucket(tbctx, geom, pal, i, alphaScale);
        }
      }
      bakeBackCursor = end;
      if (bakeBackCursor >= geom.backBuckets.length) {
        bakeStage = 2;
      }
      return true;
    }

    towerFrontCanvas ??= document.createElement("canvas");
    const tfctx = prepareOffscreen(towerFrontCanvas, targetW, targetH, dpr);
    if (tfctx) {
      renderTowerFrontLayer(tfctx, geom, pal, alphaScale);
    }
    bakeStage = 3;
    cacheKey = nextCacheKey;
    return false;
  };

  /* 未来主义塔尖广播静态底（1 道极淡红楔 + 5 条透视放射力线，移动端 3） */
  const drawFuturistBroadcastStatic = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    ox: number,
    oy: number,
    ease: number,
  ) => {
    const isMobile = w < 768;
    const alphaScale =
      (isMobile ? (pal.isNight ? 0.72 : 0.78) : 1) * (0.25 + 0.75 * ease);
    ctx.save();

    const rLen0 = Math.hypot(w, h) * 1.15;
    ctx.fillStyle = `rgba(${pal.vermilion}, ${(isMobile ? pal.wedgeAlphaMobile : pal.wedgeAlphaDesktop) * ease})`;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(
      ox + Math.cos((144 * Math.PI) / 180) * rLen0,
      oy + Math.sin((144 * Math.PI) / 180) * rLen0,
    );
    ctx.lineTo(
      ox + Math.cos((154 * Math.PI) / 180) * rLen0,
      oy + Math.sin((154 * Math.PI) / 180) * rLen0,
    );
    ctx.closePath();
    ctx.fill();

    const rays = isMobile ? [134, 152, 170] : [128, 140, 152, 164, 176];
    for (let idx = 0; idx < rays.length; idx++) {
      const rad = (rays[idx] * Math.PI) / 180;
      const isRed = idx % 2 === 0;
      ctx.strokeStyle = isRed
        ? `rgba(${pal.vermilion}, ${(0.28 * alphaScale).toFixed(3)})`
        : `rgba(${pal.line}, ${(pal.rayLightAlpha * alphaScale).toFixed(3)})`;
      ctx.lineWidth = isRed ? 1.25 : 0.85;
      if (!isRed && idx === 3) ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(rad) * 28, oy + Math.sin(rad) * 28);
      ctx.lineTo(ox + Math.cos(rad) * rLen0, oy + Math.sin(rad) * rLen0);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  };

  /* 未来主义塔尖广播动态波弧（摩斯短波虚线 + 放射力线测距游标；播放音乐时柔和提速提亮） */
  const drawFuturistBroadcastArcs = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    ox: number,
    oy: number,
    waveTravel: number,
    transmitting: number,
    ease: number,
  ) => {
    const isMobile = w < 768;
    const alphaScale =
      (isMobile ? (pal.isNight ? 0.72 : 0.78) : 1) *
      (0.25 + 0.75 * ease) *
      (1 + 0.36 * transmitting);
    ctx.save();

    const arcCount = isMobile ? 4 : 6;
    const arcGap = isMobile ? 96 : 92;
    const rMin = 56;
    const rMax = rMin + arcCount * arcGap;
    const cycleIdx = Math.floor(waveTravel / arcGap);
    const waveShift = waveTravel % arcGap;

    for (let i = 0; i < arcCount; i++) {
      const radius = rMin + i * arcGap + waveShift;
      const waveId = i - cycleIdx;
      const isCrimson = ((waveId % 2) + 2) % 2 === 0;
      const fadeIn = Math.min(
        1,
        Math.max(0, (radius - rMin) / (arcGap * 0.55)),
      );
      const fadeOut = Math.min(
        1,
        Math.max(0, (rMax - radius) / (arcGap * 0.78)),
      );
      const env = fadeIn * fadeOut;
      if (env <= 0.01) continue;

      const normIdx = (radius - rMin) / arcGap;
      const baseAlpha = isCrimson
        ? Math.max(0.26, 0.54 - normIdx * 0.045)
        : Math.max(0.18, 0.36 - normIdx * 0.025) * pal.arcLightAlphaScale;
      const finalAlpha = Math.min(0.85, baseAlpha * env * alphaScale);

      const parity = ((waveId % 3) + 3) % 3;
      const aStart = (118 + (isCrimson ? 0 : 5)) * (Math.PI / 180);
      const aEnd = (182 - parity * 4) * (Math.PI / 180);

      ctx.strokeStyle = isCrimson
        ? `rgba(${pal.vermilion}, ${finalAlpha.toFixed(3)})`
        : `rgba(${pal.line}, ${finalAlpha.toFixed(3)})`;
      ctx.lineWidth = isCrimson ? 1.75 : 1.1;
      if (!isCrimson) ctx.setLineDash([14, 6, 4, 6]);
      ctx.beginPath();
      ctx.arc(ox, oy, radius, aStart, aEnd);
      ctx.stroke();
      ctx.setLineDash([]);

      if (isCrimson) {
        ctx.beginPath();
        for (let d = 132; d <= 172; d += 20) {
          const dr = (d * Math.PI) / 180;
          ctx.moveTo(
            ox + Math.cos(dr) * (radius - 4.5),
            oy + Math.sin(dr) * (radius - 4.5),
          );
          ctx.lineTo(
            ox + Math.cos(dr) * (radius + 4.5),
            oy + Math.sin(dr) * (radius + 4.5),
          );
        }
        ctx.stroke();
      }
    }

    // 放射力线测距游标（沿既有透视力线向外匀速滑行的硬边小菱标/卡尺）
    const rays = isMobile ? [134, 152, 170] : [128, 140, 152, 164, 176];
    const raySpan = Math.min(Math.hypot(w, h) * 0.92, isMobile ? 540 : 980);
    for (let idx = 0; idx < rays.length; idx++) {
      const rad = (rays[idx] * Math.PI) / 180;
      const cosR = Math.cos(rad);
      const sinR = Math.sin(rad);
      const t =
        (((waveTravel * (0.0011 + (idx % 2) * 0.00028) + idx * 0.27) % 1) + 1) %
        1;
      const dist = 54 + t * raySpan;
      const env = Math.sin(t * Math.PI);
      if (env <= 0.04) continue;
      const cx = ox + cosR * dist;
      const cy = oy + sinR * dist;
      if (cx < -20 || cx > w + 20 || cy < -20 || cy > h + 20) continue;

      const isRed = idx % 2 === 0;
      const curAlpha = Math.min(0.88, (isRed ? 0.62 : 0.44) * env * alphaScale);
      const nx = -sinR;
      const ny = cosR;

      ctx.strokeStyle = isRed
        ? `rgba(${pal.vermilion}, ${curAlpha.toFixed(3)})`
        : `rgba(${pal.line}, ${curAlpha.toFixed(3)})`;
      ctx.lineWidth = isRed ? 1.25 : 1.0;
      // 垂直小卡尺
      const halfTick = isRed ? 4.8 : 3.6;
      ctx.beginPath();
      ctx.moveTo(cx - nx * halfTick, cy - ny * halfTick);
      ctx.lineTo(cx + nx * halfTick, cy + ny * halfTick);
      ctx.stroke();

      // 中心硬边菱形指示点
      const rDia = isRed ? 2.8 : 2.1;
      ctx.fillStyle = isRed
        ? `rgba(${pal.vermilion}, ${Math.min(0.95, curAlpha * 1.15).toFixed(3)})`
        : `rgba(${pal.line}, ${curAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy - rDia);
      ctx.lineTo(cx + rDia, cy);
      ctx.lineTo(cx, cy + rDia);
      ctx.lineTo(cx - rDia, cy);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  };

  /* 悬索与主轴信号脉冲流（从悬臂/底座向上攀升汇入塔冠） */
  const drawSignalPulses = (
    ctx: CanvasRenderingContext2D,
    geom: TowerSceneGeometry,
    pal: ConstructPalette,
    pulsePhaseVal: number,
    transmitting: number,
    alphaScale: number,
    ease: number,
  ) => {
    const paths = geom.signalPaths;
    if (!paths.length) return;
    ctx.save();
    const pulsesPerPath = transmitting > 0.2 ? 2 : 1;
    const baseMul = alphaScale * ease * (1 + 0.3 * transmitting);

    for (let i = 0; i < paths.length; i++) {
      const seg = paths[i];
      const dx = seg.to[0] - seg.from[0];
      const dy = seg.to[1] - seg.from[1];
      const len = Math.hypot(dx, dy);
      if (len < 12) continue;
      const ux = dx / len;
      const uy = dy / len;
      const isMast = seg.kind === "mast";

      for (let k = 0; k < pulsesPerPath; k++) {
        const speedMul = isMast ? 0.92 : 1.0 + (i % 2) * 0.14;
        const offset = i * 0.23 + k * 0.5;
        const t = (((pulsePhaseVal * speedMul + offset) % 1) + 1) % 1;
        const env = Math.sin(t * Math.PI);
        if (env <= 0.03) continue;

        const hx = seg.from[0] + dx * t;
        const hy = seg.from[1] + dy * t;
        const tailLen = Math.min(len * 0.16, isMast ? 32 : 24);
        const tailStart = Math.max(0, t * len - tailLen);
        const tx = seg.from[0] + ux * tailStart;
        const ty = seg.from[1] + uy * tailStart;

        const alpha = Math.min(0.95, (isMast ? 0.72 : 0.64) * env * baseMul);
        ctx.strokeStyle = isMast
          ? `rgba(${pal.vermilion}, ${alpha.toFixed(3)})`
          : `rgba(${pal.line}, ${(alpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = isMast ? 1.7 : 1.3;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        const r = isMast ? 3.2 : 2.6;
        ctx.fillStyle = `rgba(${pal.vermilion}, ${Math.min(0.98, alpha * 1.15).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(hx, hy - r);
        ctx.lineTo(hx + r, hy);
        ctx.lineTo(hx, hy + r);
        ctx.lineTo(hx - r, hy);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  };

  /* 稀疏硬边版画几何微尘（沿 23.5° 塔轴斜向缓慢漂移，含双层鼠标与滚动视差） */
  const drawConstructDust = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    targetLayer: 0 | 1,
    dustT: number,
    scroll: number,
    ptrX: number,
    ptrY: number,
    transmitting: number,
    ease: number,
    isReadingDim: boolean,
  ) => {
    const glyphs = ensureDust(w, h);
    const isMobile = w < 768;
    const pad = 24;
    const wrapW = w + pad * 2;
    const wrapH = h + pad * 2;
    const dirX = Math.sin(TOWER_TILT_RAD);
    const dirY = -Math.cos(TOWER_TILT_RAD);
    const parallaxScale = isMobile ? 0 : 1;
    const pX = (targetLayer === 0 ? 7 : 18) * ptrX * parallaxScale;
    const pY = (targetLayer === 0 ? 7 : 18) * ptrY * parallaxScale;
    const sY = (targetLayer === 0 ? -14 : -36) * (scroll - 0.5);
    const dimMul =
      (isMobile || isReadingDim ? 0.72 : 1) *
      (0.35 + 0.65 * ease) *
      (1 + 0.22 * transmitting);
    const tickCos = Math.sin(TOWER_TILT_RAD);
    const tickSin = -Math.cos(TOWER_TILT_RAD);

    ctx.save();
    for (let i = 0; i < glyphs.length; i++) {
      const g = glyphs[i];
      if (g.layer !== targetLayer) continue;

      const travel = dustT * g.speed;
      const rawX = g.xNorm * wrapW + dirX * travel + pX;
      const rawY = g.yNorm * wrapH + dirY * travel + pY + sY;
      const x = (((rawX % wrapW) + wrapW) % wrapW) - pad;
      const y = (((rawY % wrapH) + wrapH) % wrapH) - pad;
      const alpha = Math.min(0.88, g.alpha * dimMul);
      const s = g.size;

      if (g.kind === 3) {
        ctx.fillStyle = `rgba(${pal.vermilion}, ${alpha.toFixed(3)})`;
        const side = Math.max(2, s * 0.9);
        ctx.fillRect(x - side * 0.5, y - side * 0.5, side, side);
      } else {
        ctx.strokeStyle = `rgba(${pal.line}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = targetLayer === 0 ? 0.95 : 1.1;
        if (g.kind === 0) {
          ctx.beginPath();
          ctx.moveTo(x - s, y);
          ctx.lineTo(x + s, y);
          ctx.moveTo(x, y - s);
          ctx.lineTo(x, y + s);
          ctx.stroke();
        } else if (g.kind === 1) {
          const side = s * 1.4;
          ctx.strokeRect(x - side * 0.5, y - side * 0.5, side, side);
        } else {
          ctx.beginPath();
          ctx.moveTo(x - tickCos * s, y - tickSin * s);
          ctx.lineTo(x + tickCos * s, y + tickSin * s);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  };

  /* 极简外框：顶部水平细线 + 四角 L 形套印标（移动端仅保留顶部细线） */
  const drawMinimalFrame = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
  ) => {
    const isMobile = w < 768;
    const topLineY = Math.round(h * 0.09) + 0.5;

    ctx.save();
    ctx.strokeStyle = `rgba(${pal.line}, ${pal.topLineAlpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, topLineY);
    ctx.lineTo(w, topLineY);
    ctx.stroke();

    if (!isMobile) {
      const arm = 22;
      const pad = FRAME_CORNER_PAD;
      ctx.strokeStyle = `rgba(${pal.line}, ${pal.cornerAlpha})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(pad, pad + arm);
      ctx.lineTo(pad, pad);
      ctx.lineTo(pad + arm, pad);
      ctx.moveTo(w - pad - arm, pad);
      ctx.lineTo(w - pad, pad);
      ctx.lineTo(w - pad, pad + arm);
      ctx.moveTo(pad, h - pad - arm);
      ctx.lineTo(pad, h - pad);
      ctx.lineTo(pad + arm, h - pad);
      ctx.moveTo(w - pad - arm, h - pad);
      ctx.lineTo(w - pad, h - pad);
      ctx.lineTo(w - pad, h - pad - arm);
      ctx.stroke();
    }
    ctx.restore();
  };

  const render = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    dt: number,
    advance: boolean,
  ) => {
    const pal = readPalette();
    const targetScroll = readScrollProgress();
    const isMusicPlaying =
      typeof document !== "undefined" &&
      document.documentElement.getAttribute("data-music-playing") === "true";
    const isReadingDim =
      typeof document !== "undefined" &&
      (document.documentElement.getAttribute("data-reading-dim") === "true" ||
        document.body?.classList.contains("is-post-page"));
    const targetTransmitting = isMusicPlaying ? 1 : 0;
    const isFineDesktop = w >= 768 && !prefersReducedMotion();

    if (advance) {
      const clampedDt = Math.max(dt, 0.25);
      const scrollDelta = targetScroll - lastTargetScroll;
      lastTargetScroll = targetScroll;
      scrollMomentum = Math.max(
        -1.4,
        Math.min(1.4, scrollMomentum + scrollDelta * 9.0),
      );
      scrollMomentum *= Math.pow(0.91, clampedDt);
      if (Math.abs(scrollMomentum) < 0.002) {
        scrollMomentum = 0;
      }

      const easeScroll = 1 - Math.pow(0.84, clampedDt);
      smoothedScroll += (targetScroll - smoothedScroll) * easeScroll;
      if (Math.abs(targetScroll - smoothedScroll) < 0.001) {
        smoothedScroll = targetScroll;
      }

      const easeTx = 1 - Math.pow(0.88, clampedDt);
      transmittingLevel += (targetTransmitting - transmittingLevel) * easeTx;
      if (Math.abs(targetTransmitting - transmittingLevel) < 0.002) {
        transmittingLevel = targetTransmitting;
      }

      const targetPtrX = isFineDesktop ? sharedPtrTargetX : 0;
      const targetPtrY = isFineDesktop ? sharedPtrTargetY : 0;
      const easePtr = 1 - Math.pow(0.86, clampedDt);
      smoothedPtrX += (targetPtrX - smoothedPtrX) * easePtr;
      smoothedPtrY += (targetPtrY - smoothedPtrY) * easePtr;
      if (Math.abs(targetPtrX - smoothedPtrX) < 0.002) {
        smoothedPtrX = targetPtrX;
      }
      if (Math.abs(targetPtrY - smoothedPtrY) < 0.002) {
        smoothedPtrY = targetPtrY;
      }

      coreSpinAngle +=
        clampedDt * (0.0085 + transmittingLevel * 0.011) +
        scrollMomentum * clampedDt * 0.065;
      wavePhase += clampedDt * (0.28 + transmittingLevel * 0.28);
      coreFloatPhase += clampedDt * (0.022 + transmittingLevel * 0.014);
      beaconPhase += clampedDt * (0.009 + transmittingLevel * 0.01);
      pulsePhase += clampedDt * (0.0068 + transmittingLevel * 0.006);
      dustTime += clampedDt * (0.38 + transmittingLevel * 0.24);
    } else {
      smoothedScroll = targetScroll;
      lastTargetScroll = targetScroll;
      scrollMomentum = 0;
      transmittingLevel = targetTransmitting;
      smoothedPtrX = 0;
      smoothedPtrY = 0;
    }

    const coreDyn = {
      scroll: smoothedScroll,
      pointerX: smoothedPtrX,
      pointerY: smoothedPtrY,
      transmitting: transmittingLevel,
      coreSpin: coreSpinAngle,
      coreFloatPhase,
      beaconPhase,
    };

    const isMobile = w < 768;
    if (seenGeneration !== assemblyGeneration) {
      seenGeneration = assemblyGeneration;
      if (!prefersReducedMotion() && !isMobile) {
        assemblyStartMs = now;
        assemblyDone = false;
      }
    }
    let rawProgress = 1;
    if (!assemblyDone) {
      if (assemblyStartMs === null) {
        assemblyStartMs = now;
      }
      rawProgress = Math.min(
        1,
        Math.max(0, (now - assemblyStartMs) / ASSEMBLY_DURATION_MS),
      );
      if (rawProgress >= 1) {
        assemblyDone = true;
      }
    }
    const ease = assemblyDone ? 1 : easeMechOut(rawProgress);
    const inv = 1 - ease;
    const alphaScale = isMobile ? (pal.isNight ? 0.78 : 0.86) : 1;

    const geom = ensureGeometry(w, h);
    const layout = geom.layout ?? computeTowerLayout(w, h);

    const dpr = ctx.getTransform?.().a || 1;
    const themeTag = pal.isNight ? "night" : "day";
    const nextCacheKey = `${w}x${h}@${dpr}:${themeTag}`;
    const targetW = Math.max(1, Math.round(w * dpr));
    const targetH = Math.max(1, Math.round(h * dpr));

    const canCache = typeof document !== "undefined";
    if (canCache && cacheKey !== nextCacheKey) {
      backdropStaticCanvas ??= document.createElement("canvas");
      towerBackCanvas ??= document.createElement("canvas");
      towerFrontCanvas ??= document.createElement("canvas");
      frameStaticCanvas ??= document.createElement("canvas");

      const bctx = prepareOffscreen(
        backdropStaticCanvas,
        targetW,
        targetH,
        dpr,
      );
      const tbctx = prepareOffscreen(towerBackCanvas, targetW, targetH, dpr);
      const tfctx = prepareOffscreen(towerFrontCanvas, targetW, targetH, dpr);
      const fctx = prepareOffscreen(frameStaticCanvas, targetW, targetH, dpr);

      if (bctx && tbctx && tfctx && fctx) {
        drawFuturistBroadcastStatic(
          bctx,
          pal,
          w,
          h,
          layout.apexX,
          layout.apexY,
          1,
        );
        renderTowerBackLayer(tbctx, geom, pal, alphaScale);
        renderTowerFrontLayer(tfctx, geom, pal, alphaScale);
        drawMinimalFrame(fctx, pal, w, h);
        cacheKey = nextCacheKey;
      }
    }

    const offsetX = inv * 96;
    const offsetY = inv * 78;
    const ox = layout.apexX + offsetX;
    const oy = layout.apexY + offsetY;

    if (
      canCache &&
      cacheKey === nextCacheKey &&
      backdropStaticCanvas &&
      towerBackCanvas &&
      towerFrontCanvas &&
      frameStaticCanvas
    ) {
      if (assemblyDone) {
        ctx.drawImage(backdropStaticCanvas, 0, 0, w, h);
      } else {
        drawFuturistBroadcastStatic(ctx, pal, w, h, ox, oy, ease);
      }
      drawConstructDust(
        ctx,
        pal,
        w,
        h,
        0,
        dustTime,
        smoothedScroll,
        smoothedPtrX,
        smoothedPtrY,
        transmittingLevel,
        ease,
        isReadingDim,
      );
      drawFuturistBroadcastArcs(
        ctx,
        pal,
        w,
        h,
        ox,
        oy,
        wavePhase,
        transmittingLevel,
        ease,
      );

      ctx.drawImage(towerBackCanvas, offsetX, offsetY, w, h);
      ctx.save();
      ctx.translate(offsetX, offsetY);
      renderProunCoreDynamic(ctx, geom, pal, alphaScale, now, advance, coreDyn);
      drawSignalPulses(
        ctx,
        geom,
        pal,
        pulsePhase,
        transmittingLevel,
        alphaScale,
        ease,
      );
      ctx.restore();
      ctx.drawImage(towerFrontCanvas, offsetX, offsetY, w, h);

      drawConstructDust(
        ctx,
        pal,
        w,
        h,
        1,
        dustTime,
        smoothedScroll,
        smoothedPtrX,
        smoothedPtrY,
        transmittingLevel,
        ease,
        isReadingDim,
      );
      ctx.drawImage(frameStaticCanvas, 0, 0, w, h);
      return;
    }

    // Fallback uncached path (e.g. headless/mock environments without document.createElement).
    drawFuturistBroadcastStatic(ctx, pal, w, h, ox, oy, ease);
    drawConstructDust(
      ctx,
      pal,
      w,
      h,
      0,
      dustTime,
      smoothedScroll,
      smoothedPtrX,
      smoothedPtrY,
      transmittingLevel,
      ease,
      isReadingDim,
    );
    drawFuturistBroadcastArcs(
      ctx,
      pal,
      w,
      h,
      ox,
      oy,
      wavePhase,
      transmittingLevel,
      ease,
    );
    ctx.save();
    ctx.translate(offsetX, offsetY);
    renderTowerBackLayer(ctx, geom, pal, alphaScale);
    renderProunCoreDynamic(ctx, geom, pal, alphaScale, now, advance, coreDyn);
    drawSignalPulses(
      ctx,
      geom,
      pal,
      pulsePhase,
      transmittingLevel,
      alphaScale,
      ease,
    );
    renderTowerFrontLayer(ctx, geom, pal, alphaScale);
    ctx.restore();
    drawConstructDust(
      ctx,
      pal,
      w,
      h,
      1,
      dustTime,
      smoothedScroll,
      smoothedPtrX,
      smoothedPtrY,
      transmittingLevel,
      ease,
      isReadingDim,
    );
    drawMinimalFrame(ctx, pal, w, h);
  };

  const isSettled = (): boolean => {
    if (!assemblyDone) return false;
    const isMusicPlaying =
      typeof document !== "undefined" &&
      document.documentElement.getAttribute("data-music-playing") === "true";
    if (isMusicPlaying || transmittingLevel > 0.002) return false;
    if (Math.abs(readScrollProgress() - smoothedScroll) >= 0.002) return false;
    if (Math.abs(scrollMomentum) >= 0.01) return false;
    const isFineDesktop =
      typeof window !== "undefined" &&
      window.innerWidth >= 768 &&
      !prefersReducedMotion();
    if (isFineDesktop) {
      if (
        Math.abs(sharedPtrTargetX - smoothedPtrX) >= 0.005 ||
        Math.abs(sharedPtrTargetY - smoothedPtrY) >= 0.005
      ) {
        return false;
      }
    }
    return true;
  };

  return { resize, prewarmStep, render, isSettled };
}
