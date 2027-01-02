import {
  buildProunTowerGeometry,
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
  topLineAlpha: number;
  cornerAlpha: number;
};

// 纯粹构成主义 A0（利西茨基悬挑体块塔 / Proun Architectural Monolith + 极简套印外框）
// - 塔体由 proun-tower-3d.ts 以错落实心剪力板与正交朱红/象牙白悬挑梁板实时建构
// - 线框笼内朱红内芯沿笼体竖轴同轴匀速自转，保持透视严格对齐
// - 外围仅保留顶部水平细线与桌面四角 L 形套印标，零背景圆弧与斜楔干扰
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
    const isMobile = w < 768;
    const alphaScale = isMobile ? (pal.isNight ? 0.78 : 0.86) : 1;
    const targetW = Math.max(1, Math.round(w * dpr));
    const targetH = Math.max(1, Math.round(h * dpr));

    if (bakeStage === 0) {
      frameStaticCanvas ??= document.createElement("canvas");
      const fctx = prepareOffscreen(frameStaticCanvas, targetW, targetH, dpr);
      if (fctx) {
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
        clampedDt * (0.0055 + transmittingLevel * 0.0075) +
        scrollMomentum * clampedDt * 0.045;
      coreFloatPhase += clampedDt * (0.022 + transmittingLevel * 0.014);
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

    const dpr = ctx.getTransform?.().a || 1;
    const themeTag = pal.isNight ? "night" : "day";
    const nextCacheKey = `${w}x${h}@${dpr}:${themeTag}`;
    const targetW = Math.max(1, Math.round(w * dpr));
    const targetH = Math.max(1, Math.round(h * dpr));

    const canCache = typeof document !== "undefined";
    if (canCache && cacheKey !== nextCacheKey) {
      towerBackCanvas ??= document.createElement("canvas");
      towerFrontCanvas ??= document.createElement("canvas");
      frameStaticCanvas ??= document.createElement("canvas");

      const tbctx = prepareOffscreen(towerBackCanvas, targetW, targetH, dpr);
      const tfctx = prepareOffscreen(towerFrontCanvas, targetW, targetH, dpr);
      const fctx = prepareOffscreen(frameStaticCanvas, targetW, targetH, dpr);

      if (tbctx && tfctx && fctx) {
        renderTowerBackLayer(tbctx, geom, pal, alphaScale);
        renderTowerFrontLayer(tfctx, geom, pal, alphaScale);
        drawMinimalFrame(fctx, pal, w, h);
        cacheKey = nextCacheKey;
      }
    }

    const offsetX = inv * 96;
    const offsetY = inv * 78;

    if (
      canCache &&
      cacheKey === nextCacheKey &&
      towerBackCanvas &&
      towerFrontCanvas &&
      frameStaticCanvas
    ) {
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
