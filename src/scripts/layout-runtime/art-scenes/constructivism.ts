import {
  buildProunTowerGeometry,
  computeTowerLayout,
  FRAME_CORNER_PAD,
  renderProunCoreDynamic,
  renderTowerBackBucket,
  renderTowerBackLayer,
  renderTowerFrontLayer,
  type TowerPalette,
  type TowerSceneGeometry,
} from "./proun-tower-3d";
import type { SceneRenderer } from "./types";

type ConstructPalette = TowerPalette & {
  wedgeAlphaDesktop: number;
  wedgeAlphaMobile: number;
  topLineAlpha: number;
  cornerAlpha: number;
};

// 克制构成主义 A0（真 3D 轴测 Proun 塔 + 巨型至上主义圆 + 极细红斜楔 + 极简外框）
// - 塔体由 proun-tower-3d.ts 在统一右手 3D 坐标与远摄透视相机下实时建构
// - 全景仅保留 4 组纯建筑构成元素：3D Proun 桁架塔与自转朱红立方体、塔后视差至上主义圆盘与两段滑移弧、
//   塔尖单一 7° 红斜楔与滑行刃口、顶部水平细线与桌面四角 L 形套印标
const NIGHT_PALETTE: ConstructPalette = {
  isNight: true,
  vermilion: "218, 52, 35",
  vermilionHi: "238, 76, 56",
  vermilionLo: "146, 28, 20",
  line: "239, 229, 208",
  ink: "12, 11, 12",
  wire: "226, 216, 196",
  rim: "234, 224, 204",
  steelHi: "158, 172, 188",
  steel: "128, 142, 158",
  steelDark: "88, 98, 114",
  steelBack: "66, 76, 92",
  white: "239, 230, 209",
  black: "38, 38, 44",
  wedgeAlphaDesktop: 0.088,
  wedgeAlphaMobile: 0.052,
  topLineAlpha: 0.2,
  cornerAlpha: 0.62,
};

const DAY_PALETTE: ConstructPalette = {
  isNight: false,
  vermilion: "204, 42, 26",
  vermilionHi: "224, 54, 34",
  vermilionLo: "138, 26, 18",
  line: "20, 18, 18",
  ink: "16, 14, 14",
  wire: "20, 18, 18",
  rim: "249, 244, 232",
  steelHi: "122, 134, 148",
  steel: "88, 100, 114",
  steelDark: "52, 60, 72",
  steelBack: "32, 38, 48",
  white: "249, 244, 232",
  black: "20, 18, 20",
  wedgeAlphaDesktop: 0.072,
  wedgeAlphaMobile: 0.044,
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
const DEG = Math.PI / 180;
const WEDGE_START_DEG = 146;
const WEDGE_END_DEG = 153;
const TILT_SIN = Math.sin(23.5 * DEG);
const TILT_COS = Math.cos(23.5 * DEG);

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

export function createConstructivismScene(): SceneRenderer {
  bindFinePointer();
  let smoothedScroll = readScrollProgress();
  let lastTargetScroll = smoothedScroll;
  let scrollMomentum = 0;
  let smoothedPtrX = 0;
  let smoothedPtrY = 0;
  let transmittingLevel = 0;
  let coreSpinAngle = 0;
  let coreFloatPhase = 0;
  let orbitPhase = 0;
  let bladePhase = 0;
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

  /* 静态底图：单一 7° 朱红斜楔（146°..153°）+ 锐利上导边 */
  const drawConstructivistBackdropStatic = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    ox: number,
    oy: number,
    ease: number,
  ) => {
    const isMobile = w < 768;
    const rLen = Math.hypot(w, h) * 1.2;
    const wedgeAlpha =
      (isMobile ? pal.wedgeAlphaMobile : pal.wedgeAlphaDesktop) * ease;
    const startRad = WEDGE_START_DEG * DEG;
    const endRad = WEDGE_END_DEG * DEG;

    ctx.save();
    ctx.fillStyle = `rgba(${pal.vermilion}, ${wedgeAlpha.toFixed(4)})`;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(startRad) * rLen, oy + Math.sin(startRad) * rLen);
    ctx.lineTo(ox + Math.cos(endRad) * rLen, oy + Math.sin(endRad) * rLen);
    ctx.closePath();
    ctx.fill();

    const edgeAlpha = (pal.isNight ? 0.36 : 0.4) * (isMobile ? 0.78 : 1) * ease;
    ctx.strokeStyle = `rgba(${pal.vermilion}, ${edgeAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(ox + Math.cos(startRad) * 24, oy + Math.sin(startRad) * 24);
    ctx.lineTo(ox + Math.cos(startRad) * rLen, oy + Math.sin(startRad) * rLen);
    ctx.stroke();
    ctx.restore();
  };

  /* 动态构成层：塔后视差至上主义圆盘 + 两段克制滑移弧 + 红楔刃口光切 */
  const drawConstructivistMonumentDynamic = (
    ctx: CanvasRenderingContext2D,
    geom: TowerSceneGeometry,
    pal: ConstructPalette,
    w: number,
    h: number,
    ox: number,
    oy: number,
    offsetX: number,
    offsetY: number,
    scroll: number,
    orbitVal: number,
    bladeVal: number,
    transmitting: number,
    alphaScale: number,
    ease: number,
    advance: boolean,
  ) => {
    const isMobile = w < 768;
    const pShift = (scroll - 0.5) * (isMobile ? -12 : -24);
    const dcx = geom.suprematistDisc.center[0] + offsetX + TILT_SIN * pShift;
    const dcy = geom.suprematistDisc.center[1] + offsetY - TILT_COS * pShift;
    const dr = geom.suprematistDisc.radiusPx;
    const inkOrLine = pal.isNight ? pal.line : pal.ink;

    ctx.save();

    // 1) 塔后静谧至上主义巨圆
    const discFillAlpha = (pal.isNight ? 0.038 : 0.046) * alphaScale * ease;
    const discRimAlpha = (pal.isNight ? 0.24 : 0.28) * alphaScale * ease;
    ctx.fillStyle = `rgba(${inkOrLine}, ${discFillAlpha.toFixed(4)})`;
    ctx.strokeStyle = `rgba(${inkOrLine}, ${discRimAlpha.toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(dcx, dcy, dr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 单段朱红滑移圆弧（仅在左上净空弧域内缓慢游走）
    const centerDeg =
      215 + (advance ? Math.sin(orbitVal) * 34 : 0) + (scroll - 0.5) * 16;
    const halfSpanDeg = 16 + transmitting * 6;
    const arcAlpha = Math.min(
      0.92,
      (0.72 + 0.18 * transmitting) * alphaScale * ease,
    );
    ctx.strokeStyle = `rgba(${pal.vermilion}, ${arcAlpha.toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.arc(
      dcx,
      dcy,
      dr,
      (centerDeg - halfSpanDeg) * DEG,
      (centerDeg + halfSpanDeg) * DEG,
    );
    ctx.stroke();

    // 2) 桌面端外圈极细罗盘参考弧与反向滑移弧段
    if (!isMobile) {
      const outerR = dr * 1.38;
      const baseOuterAlpha = (pal.isNight ? 0.14 : 0.18) * alphaScale * ease;
      ctx.strokeStyle = `rgba(${inkOrLine}, ${baseOuterAlpha.toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(dcx, dcy, outerR, 176 * DEG, 246 * DEG);
      ctx.stroke();

      const outerCenterDeg =
        211 -
        (advance ? Math.sin(orbitVal * 0.78 + 1.1) * 22 : 0) -
        (scroll - 0.5) * 10;
      const outerSegAlpha = (pal.isNight ? 0.44 : 0.48) * alphaScale * ease;
      ctx.strokeStyle = `rgba(${inkOrLine}, ${outerSegAlpha.toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(
        dcx,
        dcy,
        outerR,
        (outerCenterDeg - 10) * DEG,
        (outerCenterDeg + 10) * DEG,
      );
      ctx.stroke();
    }

    // 3) 沿 146° 红楔上导边静谧滑行的硬边构成刃口
    const edgeRad = WEDGE_START_DEG * DEG;
    const cosE = Math.cos(edgeRad);
    const sinE = Math.sin(edgeRad);
    const bladeCount = transmitting > 0.2 ? 2 : 1;
    const span = Math.min(Math.hypot(w, h) * 0.85, isMobile ? 420 : 1080);
    const bladeLen = isMobile ? 36 : 56;
    ctx.lineWidth = 2.0;
    ctx.lineCap = "butt";
    for (let k = 0; k < bladeCount; k++) {
      const t = (((bladeVal + k * 0.5) % 1) + 1) % 1;
      const env = Math.sin(t * Math.PI);
      if (env <= 0.04) continue;
      const dHead = 36 + t * span;
      const dTail = Math.max(24, dHead - bladeLen);
      const bAlpha = Math.min(
        0.9,
        (0.68 + 0.2 * transmitting) * env * alphaScale * ease,
      );
      ctx.strokeStyle = `rgba(${pal.vermilionHi}, ${bAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(ox + cosE * dTail, oy + sinE * dTail);
      ctx.lineTo(ox + cosE * dHead, oy + sinE * dHead);
      ctx.stroke();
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
        drawConstructivistBackdropStatic(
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
      coreFloatPhase += clampedDt * (0.022 + transmittingLevel * 0.014);
      orbitPhase += clampedDt * (0.0042 + transmittingLevel * 0.0055);
      bladePhase += clampedDt * (0.0028 + transmittingLevel * 0.0038);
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
        drawConstructivistBackdropStatic(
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
        drawConstructivistBackdropStatic(ctx, pal, w, h, ox, oy, ease);
      }
      drawConstructivistMonumentDynamic(
        ctx,
        geom,
        pal,
        w,
        h,
        ox,
        oy,
        offsetX,
        offsetY,
        smoothedScroll,
        orbitPhase,
        bladePhase,
        transmittingLevel,
        alphaScale,
        ease,
        advance,
      );

      ctx.drawImage(towerBackCanvas, offsetX, offsetY, w, h);
      ctx.save();
      ctx.translate(offsetX, offsetY);
      renderProunCoreDynamic(ctx, geom, pal, alphaScale, now, advance, coreDyn);
      ctx.restore();
      ctx.drawImage(towerFrontCanvas, offsetX, offsetY, w, h);

      ctx.drawImage(frameStaticCanvas, 0, 0, w, h);
      return;
    }

    // Fallback uncached path (e.g. headless/mock environments without document.createElement).
    drawConstructivistBackdropStatic(ctx, pal, w, h, ox, oy, ease);
    drawConstructivistMonumentDynamic(
      ctx,
      geom,
      pal,
      w,
      h,
      ox,
      oy,
      offsetX,
      offsetY,
      smoothedScroll,
      orbitPhase,
      bladePhase,
      transmittingLevel,
      alphaScale,
      ease,
      advance,
    );
    ctx.save();
    ctx.translate(offsetX, offsetY);
    renderTowerBackLayer(ctx, geom, pal, alphaScale);
    renderProunCoreDynamic(ctx, geom, pal, alphaScale, now, advance, coreDyn);
    renderTowerFrontLayer(ctx, geom, pal, alphaScale);
    ctx.restore();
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
