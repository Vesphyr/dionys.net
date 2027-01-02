import {
  buildProunTowerGeometry,
  computeTowerLayout,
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
  rayLightAlpha: number;
  arcLightAlphaScale: number;
  frameLineAlpha: number;
  topLineAlpha: number;
  cornerAlpha: number;
};

// 构成主义 A0（真 3D 轴测 Proun 双层桁架塔 + 未来主义塔尖广播，炭灰夜版 / 骨白海报昼版无缝切换）
// - 塔体由 proun-tower-3d.ts 在统一右手 3D 坐标与远摄透视相机下实时建构，严格背面剔除与 9 桶拓扑遮挡
// - 含双层空间钢桁架核心、仰视朱红工字钢悬臂梁、哑光黑阶梯夹板、四层悬挑信号观测台、
//   悬浮正交方管线框立方体（内芯微幅悬浮呼吸）与八面体广播塔尖
// - 叠加极简外框、四角套印标与左侧滚动联动赤红游标标尺
const NIGHT_PALETTE: ConstructPalette = {
  isNight: true,
  vermilion: "218, 52, 35",
  vermilionHi: "238, 76, 56",
  vermilionLo: "146, 28, 20",
  line: "239, 229, 208", // #EFE5D0 骨白排线（广播 / 标尺 / 外框）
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
  frameLineAlpha: 0.3,
  topLineAlpha: 0.2,
  cornerAlpha: 0.62,
};

const DAY_PALETTE: ConstructPalette = {
  isNight: false,
  vermilion: "199, 48, 31", // 活版朱红
  vermilionHi: "218, 58, 38",
  vermilionLo: "142, 34, 24",
  line: "21, 19, 19", // #151313 炭墨排线
  ink: "20, 18, 18",
  wire: "22, 20, 20",
  rim: "239, 230, 209", // 骨白高光棱
  steelHi: "128, 140, 152",
  steel: "98, 110, 124",
  steelDark: "62, 71, 82",
  steelBack: "38, 45, 54",
  white: "239, 230, 209", // 骨白 #efe6d1
  black: "22, 20, 22", // 哑光黑
  wedgeAlphaDesktop: 0.05,
  wedgeAlphaMobile: 0.02,
  rayLightAlpha: 0.15,
  arcLightAlphaScale: 1.05,
  frameLineAlpha: 0.24,
  topLineAlpha: 0.16,
  cornerAlpha: 0.62,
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

function getRulerX(w: number): number {
  return Math.round(Math.min(w * 0.022, 30)) + 0.5;
}

function isDesktopPostTocOpen(w: number): boolean {
  if (typeof document === "undefined" || w < 1024) return false;
  if (!document.body?.classList.contains("is-post-page")) return false;
  if (!document.getElementById("card-toc")) return false;
  const grid = document.getElementById("main-grid");
  const collapsed = grid?.getAttribute("data-toc-collapsed");
  if (collapsed === "false") return true;
  return (
    collapsed === "true" &&
    document.documentElement.getAttribute("data-toc-pref") === "open"
  );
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
  let smoothedPtrX = 0;
  let smoothedPtrY = 0;
  let transmittingLevel = 0;
  let wavePhase = 0;
  let coreFloatPhase = 0;
  let beaconPhase = 0;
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
  let frameCacheKey = "";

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
    frameCacheKey = "";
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
      frameCacheKey = "";
      bakeKey = "";
      bakeStage = 0;
      bakeBackCursor = 0;
    }
    return cachedGeom;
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
    const hideRuler = isDesktopPostTocOpen(w);
    const nextFrameKey = `${nextCacheKey}:${hideRuler ? "nr" : "r"}`;
    if (cacheKey === nextCacheKey && frameCacheKey === nextFrameKey)
      return false;

    if (bakeKey !== nextCacheKey) {
      bakeKey = nextCacheKey;
      bakeStage = 0;
      bakeBackCursor = 0;
    }

    const geom = cachedGeom;
    const layout = geom.layout ?? computeTowerLayout(w, h);
    const isMobile = w < 768;
    const alphaScale = isMobile ? (pal.isNight ? 0.78 : 0.5) : 1;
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
        if (!hideRuler) {
          drawLeftVernierRulerStatic(fctx, pal, w, h);
        }
        frameCacheKey = nextFrameKey;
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
      (isMobile ? (pal.isNight ? 0.72 : 0.48) : 1) * (0.25 + 0.75 * ease);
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
        ? `rgba(${pal.vermilion}, ${(0.26 * alphaScale).toFixed(3)})`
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

  /* 未来主义塔尖广播动态波弧（5 道断续无线电波弧，移动端 3；播放音乐时柔和提速提亮） */
  const drawFuturistBroadcastArcs = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    ox: number,
    oy: number,
    waveTravel: number,
    transmitting: number,
    ease: number,
  ) => {
    const isMobile = w < 768;
    const alphaScale =
      (isMobile ? (pal.isNight ? 0.72 : 0.48) : 1) *
      (0.25 + 0.75 * ease) *
      (1 + 0.36 * transmitting);
    ctx.save();

    const arcCount = isMobile ? 3 : 5;
    const arcGap = isMobile ? 104 : 88;
    const rMin = 68;
    const rMax = rMin + arcCount * arcGap;
    const rawTravel = waveTravel;
    const cycleIdx = Math.floor(rawTravel / arcGap);
    const waveShift = rawTravel % arcGap;

    for (let i = 0; i < arcCount; i++) {
      const radius = rMin + i * arcGap + waveShift;
      const waveId = i - cycleIdx;
      const isCrimson = ((waveId % 2) + 2) % 2 === 0;
      const fadeIn = Math.min(1, Math.max(0, (radius - rMin) / (arcGap * 0.6)));
      const fadeOut = Math.min(
        1,
        Math.max(0, (rMax - radius) / (arcGap * 0.8)),
      );
      const env = fadeIn * fadeOut;
      if (env <= 0.01) continue;

      const normIdx = (radius - rMin) / arcGap;
      const baseAlpha = isCrimson
        ? Math.max(0.22, 0.48 - normIdx * 0.045)
        : Math.max(0.14, 0.28 - normIdx * 0.025) * pal.arcLightAlphaScale;
      const finalAlpha = baseAlpha * env * alphaScale;

      const parity = ((waveId % 3) + 3) % 3;
      const aStart = (118 + (isCrimson ? 0 : 5)) * (Math.PI / 180);
      const aEnd = (182 - parity * 4) * (Math.PI / 180);

      ctx.strokeStyle = isCrimson
        ? `rgba(${pal.vermilion}, ${finalAlpha.toFixed(3)})`
        : `rgba(${pal.line}, ${finalAlpha.toFixed(3)})`;
      ctx.lineWidth = isCrimson ? 1.65 : 1.05;
      if (!isCrimson) ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.arc(ox, oy, radius, aStart, aEnd);
      ctx.stroke();
      ctx.setLineDash([]);

      if (isCrimson) {
        ctx.beginPath();
        for (let d = 132; d <= 172; d += 20) {
          const dr = (d * Math.PI) / 180;
          ctx.moveTo(
            ox + Math.cos(dr) * (radius - 4),
            oy + Math.sin(dr) * (radius - 4),
          );
          ctx.lineTo(
            ox + Math.cos(dr) * (radius + 4),
            oy + Math.sin(dr) * (radius + 4),
          );
        }
        ctx.stroke();
      }
    }

    ctx.restore();
  };

  /* 左侧竖向游标标尺静态刻度（紧贴左边框细竖线，移动端隐藏以免遮挡标题） */
  const drawLeftVernierRulerStatic = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
  ) => {
    if (w < 768) return;
    const rx = getRulerX(w);
    const topY = Math.round(h * 0.14) + 0.5;
    const botY = Math.round(h * 0.84) + 0.5;
    const spanY = Math.max(40, botY - topY);
    const alphaMul = 0.92;

    ctx.save();
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.42 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(rx - 4, topY);
    ctx.lineTo(rx + 12, topY);
    ctx.moveTo(rx - 4, botY);
    ctx.lineTo(rx + 12, botY);
    ctx.stroke();

    const step = 14;
    const count = Math.floor(spanY / step);
    const majorYs: number[] = [];
    const midYs: number[] = [];
    const minorYs: number[] = [];
    for (let i = 1; i < count; i++) {
      const y = Math.round(topY + i * step) + 0.5;
      if (i % 8 === 0) majorYs.push(y);
      else if (i % 4 === 0) midYs.push(y);
      else minorYs.push(y);
    }
    const drawTickGroup = (
      ys: number[],
      tickLen: number,
      strokeStyle: string,
      lineWidth: number,
    ) => {
      if (ys.length === 0) return;
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      for (let i = 0; i < ys.length; i++) {
        ctx.moveTo(rx, ys[i]);
        ctx.lineTo(rx + tickLen, ys[i]);
      }
      ctx.stroke();
    };
    drawTickGroup(
      minorYs,
      4.5,
      `rgba(${pal.steel}, ${(0.28 * alphaMul).toFixed(3)})`,
      0.85,
    );
    drawTickGroup(
      midYs,
      8.5,
      `rgba(${pal.line}, ${(0.34 * alphaMul).toFixed(3)})`,
      0.85,
    );
    drawTickGroup(
      majorYs,
      12,
      `rgba(${pal.line}, ${(0.52 * alphaMul).toFixed(3)})`,
      1.15,
    );
    ctx.restore();
  };

  /* 左侧竖向游标标尺动态赤红指针（纯滚动联动，移动端隐藏） */
  const drawLeftVernierCursor = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    scroll: number,
    ease: number,
  ) => {
    if (w < 768) return;
    const rx = getRulerX(w);
    const topY = Math.round(h * 0.14) + 0.5;
    const botY = Math.round(h * 0.84) + 0.5;
    const spanY = Math.max(40, botY - topY);
    const alphaMul = 0.92;
    const inv = 1 - ease;

    ctx.save();
    ctx.translate(-inv * 24, 0);

    const cy = topY + scroll * spanY;
    ctx.strokeStyle = `rgba(${pal.vermilion}, ${(0.9 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(rx - 5, cy);
    ctx.lineTo(rx + 16, cy);
    ctx.stroke();

    ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.96 * alphaMul).toFixed(3)})`;
    ctx.fillRect(rx - 5, cy - 2, 4, 4);
    ctx.beginPath();
    ctx.moveTo(rx + 1, cy);
    ctx.lineTo(rx + 9, cy - 4.5);
    ctx.lineTo(rx + 9, cy + 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  };

  /* 极简外框：细左标尺 + 顶部水平细线 + 四角 L 形套印标（移动端仅保留顶部细线） */
  const drawMinimalFrame = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
  ) => {
    const isMobile = w < 768;
    const rx = getRulerX(w);
    const topLineY = Math.round(h * 0.09) + 0.5;

    ctx.save();
    if (!isMobile) {
      ctx.strokeStyle = `rgba(${pal.line}, ${pal.frameLineAlpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, h);
      ctx.stroke();
    }

    ctx.strokeStyle = `rgba(${pal.line}, ${pal.topLineAlpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, topLineY);
    ctx.lineTo(w, topLineY);
    ctx.stroke();

    if (!isMobile) {
      const arm = 22;
      const pad = 16;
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
    const targetTransmitting = isMusicPlaying ? 1 : 0;
    const isFineDesktop = w >= 768 && !prefersReducedMotion();

    if (advance) {
      const clampedDt = Math.max(dt, 0.25);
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

      wavePhase += clampedDt * (0.18 + transmittingLevel * 0.22);
      coreFloatPhase += clampedDt * (0.0158 + transmittingLevel * 0.011);
      beaconPhase += clampedDt * (0.0075 + transmittingLevel * 0.009);
    } else {
      smoothedScroll = targetScroll;
      transmittingLevel = targetTransmitting;
      smoothedPtrX = 0;
      smoothedPtrY = 0;
    }

    const coreDyn = {
      scroll: smoothedScroll,
      pointerX: smoothedPtrX,
      pointerY: smoothedPtrY,
      transmitting: transmittingLevel,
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
    const alphaScale = isMobile ? (pal.isNight ? 0.78 : 0.5) : 1;

    const geom = ensureGeometry(w, h);
    const layout = geom.layout ?? computeTowerLayout(w, h);

    const dpr = ctx.getTransform?.().a || 1;
    const themeTag = pal.isNight ? "night" : "day";
    const nextCacheKey = `${w}x${h}@${dpr}:${themeTag}`;
    const hideRuler = isDesktopPostTocOpen(w);
    const nextFrameKey = `${nextCacheKey}:${hideRuler ? "nr" : "r"}`;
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
        if (!hideRuler) {
          drawLeftVernierRulerStatic(fctx, pal, w, h);
        }
        cacheKey = nextCacheKey;
        frameCacheKey = nextFrameKey;
      }
    } else if (canCache && frameCacheKey !== nextFrameKey) {
      frameStaticCanvas ??= document.createElement("canvas");
      const fctx = prepareOffscreen(frameStaticCanvas, targetW, targetH, dpr);
      if (fctx) {
        drawMinimalFrame(fctx, pal, w, h);
        if (!hideRuler) {
          drawLeftVernierRulerStatic(fctx, pal, w, h);
        }
        frameCacheKey = nextFrameKey;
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
      drawFuturistBroadcastArcs(
        ctx,
        pal,
        w,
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
      ctx.restore();
      ctx.drawImage(towerFrontCanvas, offsetX, offsetY, w, h);

      if (assemblyDone) {
        ctx.drawImage(frameStaticCanvas, 0, 0, w, h);
      } else {
        drawMinimalFrame(ctx, pal, w, h);
        if (w >= 768 && !hideRuler) {
          ctx.save();
          ctx.translate(-inv * 24, 0);
          drawLeftVernierRulerStatic(ctx, pal, w, h);
          ctx.restore();
        }
      }
      if (!hideRuler) {
        drawLeftVernierCursor(ctx, pal, w, h, smoothedScroll, ease);
      }
      return;
    }

    // Fallback uncached path (e.g. headless/mock environments without document.createElement).
    drawFuturistBroadcastStatic(ctx, pal, w, h, ox, oy, ease);
    drawFuturistBroadcastArcs(
      ctx,
      pal,
      w,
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
    renderTowerFrontLayer(ctx, geom, pal, alphaScale);
    ctx.restore();
    drawMinimalFrame(ctx, pal, w, h);
    if (w >= 768 && !hideRuler) {
      ctx.save();
      ctx.translate(-inv * 24, 0);
      drawLeftVernierRulerStatic(ctx, pal, w, h);
      ctx.restore();
    }
    if (!hideRuler) {
      drawLeftVernierCursor(ctx, pal, w, h, smoothedScroll, ease);
    }
  };

  const isSettled = (): boolean => {
    if (!assemblyDone) return false;
    const isMusicPlaying =
      typeof document !== "undefined" &&
      document.documentElement.getAttribute("data-music-playing") === "true";
    if (isMusicPlaying || transmittingLevel > 0.002) return false;
    if (Math.abs(readScrollProgress() - smoothedScroll) >= 0.002) return false;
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
