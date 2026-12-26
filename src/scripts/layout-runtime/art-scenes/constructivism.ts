import type { SceneRenderer } from "./types";

type Point2D = readonly [number, number];

type ConstructPalette = {
  vermilion: string;
  vermilionHi: string;
  vermilionLo: string;
  line: string;
  ink: string;
  wire: string;
  rim: string;
  steel: string;
  steelDark: string;
  white: string;
  black: string;
  wedgeAlphaDesktop: number;
  wedgeAlphaMobile: number;
  rayLightAlpha: number;
  arcLightAlphaScale: number;
  frameLineAlpha: number;
  topLineAlpha: number;
  cornerAlpha: number;
};

// 构成主义 A0（方案 B 塔体 + 原版未来主义塔尖广播，支持炭灰夜版 / 骨白海报昼版无缝切换）：
// 原图坐标空间 1344×756 全高 1:1 拟合：严格按原图 9 层前后遮挡顺序重建
// （背后拉线 → 后侧桁架 B → 右侧红梁/四层配重台/右下主斜撑与三角耳板 → 哑光黑 T 形夹板
// → 前左桁架 L-M 与弦杆 L → 左侧主仰视共线朱红工字钢梁（压在 L 与夹板前）
// → 前右桁架 M-R 与双色角钢弦杆 M/R（跨过红梁、夹板与配重台前方）+ 3D 领圈四棱锥
// → 3D 方管线框立方体套三面朱红内芯 → 三白一黑四面八面体塔尖）
// + 未来主义塔尖广播（1 道极淡红楔 + 5 条贯通全屏红/墨放射力线 + 5 道无缝扩散红/墨断续波弧，移动端 3）
// + 左侧竖向滚动联动游标标尺 + 极简外框与四角套印标
const NIGHT_PALETTE: ConstructPalette = {
  vermilion: "218, 52, 35",
  vermilionHi: "236, 72, 54",
  vermilionLo: "148, 30, 22",
  line: "239, 229, 208", // #EFE5D0 骨白排线（广播 / 标尺 / 外框）
  ink: "12, 11, 12", // 深炭墨结构描边
  wire: "226, 216, 196", // 悬索与细框线（炭黑底上保持清晰）
  rim: "232, 222, 202", // 哑光黑配重台 / 夹板高光棱
  steel: "112, 126, 142",
  steelDark: "54, 62, 74",
  white: "239, 230, 209",
  black: "26, 26, 30", // 哑光石墨（与 #0a0909 炭黑背景保持层次）
  wedgeAlphaDesktop: 0.055,
  wedgeAlphaMobile: 0.032,
  rayLightAlpha: 0.12,
  arcLightAlphaScale: 1,
  frameLineAlpha: 0.22,
  topLineAlpha: 0.14,
  cornerAlpha: 0.52,
};

const DAY_PALETTE: ConstructPalette = {
  vermilion: "199, 48, 31", // 原图实测朱红
  vermilionHi: "212, 54, 36",
  vermilionLo: "145, 36, 26",
  line: "21, 19, 19", // #151313 炭墨排线
  ink: "20, 18, 18",
  wire: "20, 18, 18",
  rim: "239, 230, 209", // 原图骨白高光棱
  steel: "106, 118, 130",
  steelDark: "52, 61, 71",
  white: "239, 230, 209", // 原图骨白 #efe6d1
  black: "22, 20, 22", // 原图哑光黑
  wedgeAlphaDesktop: 0.05,
  wedgeAlphaMobile: 0.03,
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

function tracePoly(ctx: CanvasRenderingContext2D, pts: readonly Point2D[]) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const [px, py] = pts[i];
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function getRulerX(w: number): number {
  return Math.round(Math.min(w * 0.022, 30)) + 0.5;
}

function taperBar(
  a: Point2D,
  b: Point2D,
  wA: number,
  wB: number,
): readonly [Point2D, Point2D, Point2D, Point2D] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = -dy / len;
  const uy = dx / len;
  const hA = wA * 0.5;
  const hB = wB * 0.5;
  return [
    [a[0] + ux * hA, a[1] + uy * hA],
    [b[0] + ux * hB, b[1] + uy * hB],
    [b[0] - ux * hB, b[1] - uy * hB],
    [a[0] - ux * hA, a[1] - uy * hA],
  ];
}

function barPoly(
  a: Point2D,
  b: Point2D,
  width: number,
): readonly [Point2D, Point2D, Point2D, Point2D] {
  return taperBar(a, b, width, width);
}

// 原图 1344×756 空间到当前视口的全高右下锚定变换（恢复塔体应有巍峨高度，塔尖直抵视口上部）
function getOptionBTransform(w: number, h: number) {
  const isMobile = w < 768;
  // 16:9 桌面端（1280×720 / 1536×864 / 1920×1080 / 2560×1440）严格保持 100% 原图满高（h/756）；
  // 16:10 等偏窄宽比视口（如 1440×900）通过 w/1290 温和适配（93.8% 高度），既保通天高度又避开正文右侧文字
  const scale = isMobile
    ? Math.min(h / 756, w / 660) * 0.94
    : Math.min(h / 756, w / 1290);
  const rightMargin = isMobile ? 8 : Math.max(8, Math.round(w * 0.006));
  const offX = w - rightMargin - 1260 * scale;
  const offY = h - 756 * scale;
  const apexX = 1236 * scale + offX;
  const apexY = 65 * scale + offY;
  return { isMobile, scale, offX, offY, apexX, apexY };
}

// 原图实测三根前/侧主弦杆中心线方程（1344×756 像素空间，误差 < 1px）
function xL(y: number): number {
  return 1160.0 - 0.5287 * (y - 180);
}
function xM(y: number): number {
  return 1197.0 - 0.4454 * (y - 180);
}
function xR(y: number): number {
  return 1225.5 - 0.3679 * (y - 180);
}

// 原图 11 级节点（10 段桁架）横撑纵坐标表 [yL, yM, yR]（精确还原 L-M 近水平与 M-R 大斜率透视落差）
const BAY_NODES: readonly (readonly [number, number, number])[] = [
  [129, 123, 150],
  [171, 168, 195],
  [215, 211, 238],
  [261, 258, 288],
  [313, 311, 339],
  [369, 367, 398],
  [434, 432, 464],
  [506, 505, 535],
  [587, 587, 615],
  [673, 673, 700],
  [769, 770, 792],
];

function nodeL(i: number): Point2D {
  const y = BAY_NODES[i][0];
  return [xL(y), y];
}
function nodeM(i: number): Point2D {
  const y = BAY_NODES[i][1];
  return [xM(y), y];
}
function nodeR(i: number): Point2D {
  const y = BAY_NODES[i][2];
  return [xR(y), y];
}
function nodeB(i: number): Point2D {
  const l = nodeL(i);
  const m = nodeM(i);
  const r = nodeR(i);
  return [l[0] + r[0] - m[0], l[1] + r[1] - m[1]];
}

// 构件透视渐变系数（顶部纤细、底部厚重）
function memberScale(y: number): number {
  const t = Math.min(1.15, Math.max(0, (y - 120) / 640));
  return 0.56 + 0.62 * t;
}

export function createConstructivismScene(): SceneRenderer {
  let smoothedScroll = readScrollProgress();
  let seenGeneration = assemblyGeneration;
  let assemblyStartMs: number | null = null;
  let assemblyDone = prefersReducedMotion();
  let towerCanvas: HTMLCanvasElement | null = null;
  let towerKey = "";
  let backdropStaticCanvas: HTMLCanvasElement | null = null;
  let foregroundStaticCanvas: HTMLCanvasElement | null = null;
  let staticKey = "";

  const resize = (_w: number, _h: number) => {
    towerKey = "";
    staticKey = "";
    refreshMaxScroll();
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
    const alphaScale = (isMobile ? 0.62 : 1) * (0.25 + 0.75 * ease);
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

  /* 未来主义塔尖广播动态波弧（5 道断续无线电波弧，移动端 3） */
  const drawFuturistBroadcastArcs = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    ox: number,
    oy: number,
    now: number,
    advance: boolean,
    ease: number,
  ) => {
    const isMobile = w < 768;
    const alphaScale = (isMobile ? 0.62 : 1) * (0.25 + 0.75 * ease);
    ctx.save();

    const arcCount = isMobile ? 3 : 5;
    const arcGap = isMobile ? 104 : 88;
    const rMin = 68;
    const rMax = rMin + arcCount * arcGap;
    const rawTravel = advance ? now * 0.011 : 0;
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

  /* 方案 B 原图 1:1 像素拟合复刻（严格 9 层画家序，坐标源自参考原图 1344×756） */
  const drawExactOptionBTower = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    _now: number,
    _scroll: number,
    ease: number,
  ) => {
    const { isMobile, scale, offX, offY } = getOptionBTransform(w, h);
    const inv = 1 - ease;
    const isNight = pal === NIGHT_PALETTE;
    const alphaScale = isMobile ? 0.62 : 1;
    const cInk = `rgba(${pal.ink}, ${(0.98 * alphaScale).toFixed(3)})`;
    const cDarkEdge = isNight
      ? `rgba(226, 216, 196, ${(0.22 * alphaScale).toFixed(3)})`
      : cInk;
    const cWire = `rgba(${pal.wire}, ${((isNight ? 0.74 : 0.94) * alphaScale).toFixed(3)})`;
    const cRim = `rgba(${pal.rim}, ${((isNight ? 0.9 : 0.99) * alphaScale).toFixed(3)})`;
    const cSteel = `rgba(${pal.steel}, ${(0.99 * alphaScale).toFixed(3)})`;
    const cSteelMid = isNight
      ? `rgba(76, 86, 100, ${(0.99 * alphaScale).toFixed(3)})`
      : `rgba(68, 78, 90, ${(0.99 * alphaScale).toFixed(3)})`;
    const cSteelDark = `rgba(${pal.steelDark}, ${(0.99 * alphaScale).toFixed(3)})`;
    const cBackSteel = isNight
      ? cSteelDark
      : `rgba(34, 40, 48, ${(0.98 * alphaScale).toFixed(3)})`;
    const cVerm = `rgba(${pal.vermilion}, ${(0.99 * alphaScale).toFixed(3)})`;
    const cVermHi = `rgba(${pal.vermilionHi}, ${(0.99 * alphaScale).toFixed(3)})`;
    const cVermLo = `rgba(${pal.vermilionLo}, ${(0.99 * alphaScale).toFixed(3)})`;
    const cWhite = `rgba(${pal.white}, ${(0.99 * alphaScale).toFixed(3)})`;
    const cStrutLight = isNight
      ? `rgba(216, 214, 204, ${(0.99 * alphaScale).toFixed(3)})`
      : `rgba(196, 198, 193, ${(0.99 * alphaScale).toFixed(3)})`;
    const cBlack = `rgba(${pal.black}, ${(0.99 * alphaScale).toFixed(3)})`;
    const cShadow = `rgba(14, 10, 12, ${(0.34 * alphaScale).toFixed(3)})`;

    const poly = (
      pts: readonly Point2D[],
      fill: string,
      stroke: string | null = cInk,
      sw = 1.35,
      lj: CanvasLineJoin = "miter",
    ) => {
      tracePoly(ctx, pts);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke && sw > 0) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = sw;
        ctx.lineJoin = lj;
        ctx.stroke();
      }
    };

    const drawLine = (
      a: Point2D,
      b: Point2D,
      stroke = cInk,
      sw = 1.25,
      cap: CanvasLineCap = "butt",
    ) => {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = sw;
      ctx.lineCap = cap;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    };

    const lerp = (a: Point2D, b: Point2D, t: number): Point2D => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
    ];

    // 单面透视渐缩钢杆
    const steelMember = (
      a: Point2D,
      b: Point2D,
      wA: number,
      wB: number,
      fill = cSteel,
      sw = 1.1,
    ) => {
      poly(taperBar(a, b, wA, wB), fill, cInk, sw);
    };

    // 双面 L 型角钢弦杆：左侧受光钢灰面 + 右侧背光深钢面 + 中棱线 + 外轮廓线
    const twoToneChord = (
      a: Point2D,
      b: Point2D,
      wA: number,
      wB: number,
      splitRatio = 0.52,
      sw = 1.25,
      leftFill = cSteel,
      rightFill = cSteelDark,
    ) => {
      const [aL, bL, bR, aR] = taperBar(a, b, wA, wB);
      const aMid = lerp(aL, aR, splitRatio);
      const bMid = lerp(bL, bR, splitRatio);
      // 微量重叠消除高分屏亚像素接缝
      const aMidOv = lerp(aL, aR, Math.min(1, splitRatio + 0.04));
      const bMidOv = lerp(bL, bR, Math.min(1, splitRatio + 0.04));
      poly([aL, bL, bMidOv, aMidOv], leftFill, null, 0);
      poly([aMid, bMid, bR, aR], rightFill, null, 0);
      drawLine(aMid, bMid, cInk, Math.max(0.9, sw * 0.85));
      ctx.strokeStyle = cInk;
      ctx.lineWidth = sw;
      ctx.lineJoin = "miter";
      tracePoly(ctx, [aL, bL, bR, aR]);
      ctx.stroke();
    };

    // 仰视共线朱红工字钢梁 6 条透视棱线（线性回归拟合于 x=765..1245，最大误差 ≤ 0.55px）
    const yTop = (x: number) => 423.8 + (x - 765) * 0.3804;
    const yFlangeTopBot = (x: number) => 428.0 + (x - 765) * 0.3806;
    const yWebTop = (x: number) => 448.8 + (x - 765) * 0.3614;
    const yWebBot = (x: number) => 484.0 + (x - 765) * 0.3309;
    const yFlangeBotBot = (x: number) => 490.1 + (x - 765) * 0.3284;
    const yUnderBot = (x: number) => 510.3 + (x - 765) * 0.3113;

    const drawIBeamSpan = (x0: number, x1: number, drawBottomSoffit = true) => {
      // 下翼缘实心哑光黑底面
      if (drawBottomSoffit) {
        poly(
          [
            [x0, yFlangeBotBot(x0)],
            [x1, yFlangeBotBot(x1)],
            [x1, yUnderBot(x1)],
            [x0, yUnderBot(x0)],
          ],
          cBlack,
          cDarkEdge,
          1.2,
        );
      }
      // 主朱红腹板
      poly(
        [
          [x0, yWebTop(x0)],
          [x1, yWebTop(x1)],
          [x1, yWebBot(x1)],
          [x0, yWebBot(x0)],
        ],
        cVerm,
        cInk,
        1.25,
      );
      // 腹板顶部轻微阴影
      poly(
        [
          [x0, yWebTop(x0)],
          [x1, yWebTop(x1)],
          [x1, yWebTop(x1) + 2.5],
          [x0, yWebTop(x0) + 2.5],
        ],
        cVermLo,
        null,
        0,
      );
      // 上翼缘内侧深哑光黑槽底
      poly(
        [
          [x0, yFlangeTopBot(x0)],
          [x1, yFlangeTopBot(x1)],
          [x1, yWebTop(x1)],
          [x0, yWebTop(x0)],
        ],
        cBlack,
        cInk,
        1.15,
      );
      // 槽底内暗红反光细带
      drawLine(
        [x0, yFlangeTopBot(x0) + (yWebTop(x0) - yFlangeTopBot(x0)) * 0.5],
        [x1, yFlangeTopBot(x1) + (yWebTop(x1) - yFlangeTopBot(x1)) * 0.5],
        cVermLo,
        2.1,
      );
      // 上翼缘红前唇
      poly(
        [
          [x0, yTop(x0)],
          [x1, yTop(x1)],
          [x1, yFlangeTopBot(x1)],
          [x0, yFlangeTopBot(x0)],
        ],
        cVermHi,
        cInk,
        1.25,
      );
      // 下翼缘红前唇
      poly(
        [
          [x0, yWebBot(x0)],
          [x1, yWebBot(x1)],
          [x1, yFlangeBotBot(x1)],
          [x0, yFlangeBotBot(x0)],
        ],
        cVerm,
        cInk,
        1.25,
      );
    };

    // 半圆形钢制吊索锚固耳座（紧贴工字钢上翼缘顶面）
    const drawShackleLug = (cx: number, r = 8) => {
      const cy = yTop(cx);
      const slope = Math.atan(0.3804);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(slope);
      ctx.beginPath();
      ctx.arc(0, 1, r, Math.PI, 0, false);
      ctx.closePath();
      ctx.fillStyle = cSteel;
      ctx.fill();
      ctx.strokeStyle = cInk;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      // 右半暗面增强半球体积
      ctx.beginPath();
      ctx.moveTo(0, 1 - r);
      ctx.arc(0, 1, r, -Math.PI / 2, 0, false);
      ctx.lineTo(0, 1);
      ctx.closePath();
      ctx.fillStyle = cSteelDark;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 1, r, Math.PI, 0, false);
      ctx.closePath();
      ctx.strokeStyle = cInk;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    };

    // 吊索关键坐标
    const leftLugX = 805.5;
    const rightLugX = 1232;

    ctx.save();
    ctx.miterLimit = 3;
    ctx.translate(offX + inv * 105, offY + inv * 85);
    ctx.scale(scale, scale);

    // =========================================================================
    // LAYER 1: 背景拉索与透视延伸细线
    // =========================================================================
    // 立方体至塔身投影细线
    drawLine([1020, 304.7], [1085, 348.6], cWire, 0.9);
    drawLine([987, 325.3], [1065, 374.1], cWire, 0.85);
    drawLine([947, 392.7], [1036, 446.1], cWire, 0.85);
    drawLine([947, 435.9], [1024, 476.2], cWire, 0.9);
    // 配重台右侧透视延伸细线
    drawLine([1244, 470.5], [1344, 535.5], cWire, 0.95);
    drawLine([1185, 489.7], [1344, 580.3], cWire, 0.95);
    // 左下双斜拉索（位于工字钢底面与桁架之后）
    drawLine([806.5, 519], [899, 655], cWire, 1.45);
    drawLine([819, 516], [939, 662], cWire, 1.3);
    // 右上至屋顶框斜拉索 & 右侧贯通垂直悬索（位于第 2 层白板之后）
    drawLine([1235, 165], [1200, 356], cWire, 1.25);
    drawLine([1236, 160], [1231, 595], cWire, 1.3);
    // 塔尖至左耳座双长主吊索（左右分测严格匹配原图穿过立方体的透视斜率）
    drawLine([805, 431.5], [908, 349.1], cWire, 1.35);
    drawLine([953, 307.2], [1231, 84], cWire, 1.35);
    drawLine([815, 434.0], [906, 364.1], cWire, 1.25);
    drawLine([970, 317.0], [1231, 84.3], cWire, 1.25);

    // =========================================================================
    // LAYER 2: 后侧钢桁架（L-B、B-R、后内弦杆 B）+ 顶领圈上部深黑内腔隔板
    // =========================================================================
    const bTop = nodeB(0);
    const bBot = nodeB(BAY_NODES.length - 1);
    for (let i = 0; i < BAY_NODES.length - 1; i++) {
      const l0 = nodeL(i);
      const l1 = nodeL(i + 1);
      const r0 = nodeR(i);
      const r1 = nodeR(i + 1);
      const b0 = nodeB(i);
      const b1 = nodeB(i + 1);
      const s = memberScale((l0[1] + l1[1]) * 0.5);
      // L-B 后左腹杆（适度加粗还原原图深邃内层桁架）
      steelMember(l0, b1, 3.4 * s, 3.4 * s, cBackSteel, 0.9);
      steelMember(b0, l1, 3.4 * s, 3.4 * s, cBackSteel, 0.9);
      steelMember(l0, b0, 3.0 * s, 3.0 * s, cBackSteel, 0.85);
      // B-R 后右腹杆
      steelMember(b0, r1, 3.4 * s, 3.4 * s, cBackSteel, 0.9);
      steelMember(r0, b1, 3.4 * s, 3.4 * s, cBackSteel, 0.9);
      steelMember(b0, r0, 3.0 * s, 3.0 * s, cBackSteel, 0.85);
    }
    steelMember(bTop, bBot, 4.2, 7.8, cBackSteel, 1.0);
    // 第 0 层领圈顶盖内腔深黑暗槽（严格内缩于四节点领圈框架内）
    const cL0 = nodeL(0);
    const cM0 = nodeM(0);
    const cR0 = nodeR(0);
    const cB0 = nodeB(0);
    const collarCenter: Point2D = [
      (cL0[0] + cM0[0] + cR0[0] + cB0[0]) * 0.25,
      (cL0[1] + cM0[1] + cR0[1] + cB0[1]) * 0.25,
    ];
    poly(
      [
        lerp(cL0, collarCenter, 0.08),
        lerp(cM0, collarCenter, 0.08),
        lerp(cR0, collarCenter, 0.08),
        lerp(cB0, collarCenter, 0.08),
      ],
      cBlack,
      cInk,
      1.1,
    );

    // =========================================================================
    // LAYER 3: 右侧红工字钢梁 + 右侧配重台 + 右下主斜撑、三角耳板与拉杆
    // =========================================================================
    // 3a. 右侧共线红工字钢梁（左端埋入黑夹板后，腹板止于 x=1246，上下翼缘外挑至 x=1259）
    poly(
      [
        [1134, yFlangeBotBot(1134)],
        [1259, yFlangeBotBot(1259)],
        [1259, 654],
        [1222, 654],
        [1134, yUnderBot(1134)],
      ],
      cBlack,
      cDarkEdge,
      1.2,
    );
    drawIBeamSpan(1134, 1246, false);
    // 右端外挑上翼缘暗影三角楔
    poly(
      [
        [1246, yFlangeTopBot(1246)],
        [1258, yFlangeTopBot(1258)],
        [1246, yWebTop(1246)],
      ],
      cBlack,
      cInk,
      1.05,
    );
    drawLine([1246, yWebTop(1246)], [1246, yWebBot(1246)], cInk, 1.45);
    // 右端外挑上翼缘红唇
    poly(
      [
        [1245, yTop(1245)],
        [1259, yTop(1259)],
        [1259, yFlangeTopBot(1259)],
        [1245, yFlangeTopBot(1245)],
      ],
      cVermHi,
      cInk,
      1.25,
    );
    // 右端外挑下翼缘红唇
    poly(
      [
        [1245, yWebBot(1245)],
        [1259, yWebBot(1259)],
        [1259, yFlangeBotBot(1259)],
        [1245, yFlangeBotBot(1245)],
      ],
      cVerm,
      cInk,
      1.25,
    );
    drawShackleLug(rightLugX, 6.2);
    // 配重台底面至右梁耳座斜拉索
    drawLine([1189, 486], [1230.5, 596], cWire, 1.3);
    // 右侧工字钢黑底面白色锚点短刻度（两道斜拉线穿越底缘处）
    drawLine([1208, 642], [1214, 639], cRim, 1.5);
    drawLine([1222, 643.5], [1229, 640], cRim, 1.5);

    // 3b. 右下细长平行拉杆与水平双连杆（位于夹板下方与弦杆 R 之间）
    drawLine([1088, 648], [1051, 756], cWire, 1.2);
    poly(
      [
        [1086, 648],
        [1090, 649],
        [1068, 714],
        [1064, 713],
      ],
      cWhite,
      cInk,
      1.05,
    );
    // 弦杆 R 至主斜撑的水平双连杆
    poly(
      [
        [1036, 708],
        [1090, 712],
        [1088, 717],
        [1034, 713],
      ],
      cWhite,
      null,
      0,
    );
    drawLine([1036, 708], [1090, 712], cInk, 1.4);
    drawLine([1034, 713], [1088, 717], cInk, 1.4);

    // 3c. 右侧夹板外框呼应细杆（从夹板右侧穿过红梁后方至下部黑鳍）
    ctx.strokeStyle = cWire;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(1170, 538);
    ctx.lineTo(1183, 538);
    ctx.lineTo(1119, 727);
    ctx.stroke();

    // 3d. 下部两条清晰斜拉索（连接三角耳板至右梁黑底白刻度）
    drawLine([1118, 688], [1208, 642], cWire, 1.25);
    drawLine([1128, 695], [1222, 643.5], cWire, 1.25);

    // 3e. 右下厚重主斜撑（上部阴影黑，下部左黑右冷灰双色调）+ 实心黑三角耳板 + 下部黑鳍
    // 实心黑三角耳板
    poly(
      [
        [1105, 682],
        [1130, 697],
        [1096, 715],
        [1099, 690],
      ],
      cBlack,
      cDarkEdge,
      1.25,
    );
    // 下部黑鳍
    poly(
      [
        [1095, 715],
        [1103, 716],
        [1119, 727],
        [1105, 726],
        [1092, 719],
      ],
      cBlack,
      cDarkEdge,
      1.2,
    );
    // 主斜撑上段（夹板台阶底 y=650..682 阴影黑）
    poly(
      [
        [1109, 650],
        [1118, 650],
        [1107.5, 682],
        [1098.5, 682],
      ],
      cBlack,
      cDarkEdge,
      1.15,
    );
    // 主斜撑下段（y=682..756 左黑右冷灰）
    poly(
      [
        [1098.5, 682],
        [1103, 682],
        [1078, 756],
        [1073.5, 756],
      ],
      cBlack,
      cDarkEdge,
      1.1,
    );
    poly(
      [
        [1103, 682],
        [1107.5, 682],
        [1082.5, 756],
        [1078, 756],
      ],
      cStrutLight,
      cInk,
      1.1,
    );

    // 3f. 右侧四层阶梯配重台 + 斜立屋顶框 + 下支双白斜撑
    // 斜立屋顶框
    poly(
      [
        [1159, 365],
        [1215, 358],
        [1215, 364],
        [1159, 371],
      ],
      cBlack,
      cDarkEdge,
      1.25,
    );
    // 内侧白斜腿
    poly(
      [
        [1191, 365],
        [1195.5, 365],
        [1183, 400],
        [1178.5, 400],
      ],
      cWhite,
      cInk,
      1.05,
    );
    // 右侧双色斜腿（黑左 + 白右）
    poly(
      [
        [1211, 359],
        [1214.5, 359],
        [1198.5, 409],
        [1195, 409],
      ],
      cBlack,
      cDarkEdge,
      1.05,
    );
    poly(
      [
        [1214.5, 359],
        [1218, 359],
        [1202, 409],
        [1198.5, 409],
      ],
      cWhite,
      cInk,
      1.05,
    );

    // 第 3/4 层收进立面、深黑底面底座及两条骨白底缘高光棱
    poly(
      [
        [1098, 452],
        [1160, 450],
        [1218, 487],
        [1126, 496],
      ],
      cBlack,
      cDarkEdge,
      1.3,
    );
    // 第 2 层左挑底面哑光黑投影（闭合 y=423..438 悬挑暗影）
    poly(
      [
        [1068, 437],
        [1167, 423],
        [1167, 438],
        [1080, 448],
      ],
      cBlack,
      cDarkEdge,
      1.2,
    );
    poly(
      [
        [1080, 447],
        [1160, 438],
        [1160, 452],
        [1080, 460],
      ],
      cSteel,
      cInk,
      1.25,
    );
    poly(
      [
        [1160, 424],
        [1248, 473],
        [1248, 475],
        [1218, 478],
        [1218, 487],
        [1160, 451],
      ],
      cBlack,
      cDarkEdge,
      1.25,
    );
    // 两条清晰骨白底缘高光棱
    drawLine([1160, 450], [1218, 485], cRim, 1.35);
    drawLine([1131, 456], [1189, 490], cRim, 1.25);

    // 第 2 层明亮骨白悬挑中板
    poly(
      [
        [1062, 425],
        [1167, 411],
        [1167, 423],
        [1062, 438],
      ],
      cWhite,
      cInk,
      1.25,
    );
    poly(
      [
        [1167, 411],
        [1248, 461],
        [1248, 473],
        [1167, 423],
      ],
      cWhite,
      cInk,
      1.25,
    );

    // 第 1 层顶盖（钢灰左面 + 哑光黑右面）
    poly(
      [
        [1092, 405],
        [1165, 394],
        [1165, 410],
        [1092, 420],
      ],
      cSteel,
      cInk,
      1.25,
    );
    poly(
      [
        [1165, 394],
        [1222, 429],
        [1222, 444],
        [1165, 410],
      ],
      cBlack,
      cDarkEdge,
      1.25,
    );

    // 台底向下斜插至 T 形夹板的两根白/浅钢支柱
    poly(
      [
        [1151, 470],
        [1155, 470],
        [1136, 522],
        [1132, 522],
      ],
      cWhite,
      cInk,
      1.1,
    );
    poly(
      [
        [1173, 475],
        [1177, 475],
        [1159, 522],
        [1155, 522],
      ],
      cWhite,
      cInk,
      1.1,
    );

    // =========================================================================
    // LAYER 4: 哑光黑 T 形夹板 + 3D 右侧/台阶斜切厚度面 + 锐利骨白高光棱
    // =========================================================================
    poly(
      [
        [1058, 530],
        [1163, 522],
        [1122, 640],
        [1086, 642],
        [1066, 698],
        [1015, 695],
      ],
      cBlack,
      cDarkEdge,
      1.3,
    );
    poly(
      [
        [1163, 522],
        [1174, 529],
        [1132, 650],
        [1122, 640],
      ],
      cBlack,
      cDarkEdge,
      1.2,
    );
    poly(
      [
        [1086, 642],
        [1122, 640],
        [1132, 650],
        [1093, 651],
      ],
      cBlack,
      cDarkEdge,
      1.2,
    );
    // 锐利骨白折棱高光与转角斜接
    ctx.strokeStyle = cRim;
    ctx.lineWidth = 1.65;
    ctx.lineJoin = "miter";
    ctx.beginPath();
    ctx.moveTo(1163, 522);
    ctx.lineTo(1122, 640);
    ctx.lineTo(1086, 642);
    ctx.lineTo(1066, 698);
    ctx.stroke();
    drawLine([1122, 640], [1132, 650], cRim, 1.45);

    // =========================================================================
    // LAYER 5: 前左桁架立面（L-M 横撑与交叉腹杆，无中竖撑）+ 渐缩左弦杆 L
    //          （位于左侧主红工字钢梁之后）
    // =========================================================================
    for (let i = 0; i < BAY_NODES.length - 1; i++) {
      const l0 = nodeL(i);
      const l1 = nodeL(i + 1);
      const m0 = nodeM(i);
      const m1 = nodeM(i + 1);
      const s0 = memberScale(l0[1]);
      const s1 = memberScale(l1[1]);
      steelMember(l0, m1, 4.0 * s0, 4.6 * s1, cSteel, 1.05);
      steelMember(m0, l1, 4.0 * s0, 4.6 * s1, cSteel, 1.05);
      steelMember(l0, m0, 4.6 * s0, 4.6 * s0, cSteel, 1.05);
    }
    const lTop = nodeL(0);
    const lBot = nodeL(BAY_NODES.length - 1);
    twoToneChord(lTop, lBot, 6.2, 14.2, 0.58, 1.25);

    // =========================================================================
    // LAYER 6: 左侧主仰视共线朱红工字钢梁（压在 L 与夹板前）+ 12 顶点「工」端帽 + 左耳座
    // =========================================================================
    // 主梁身自 x=765 起算（绝不在端帽上方露出红角），随后用无缝连接片接至端帽内缘 x=746..766
    drawIBeamSpan(765, 1110, true);
    // 无缝衔接：上翼缘内侧黑槽 + 暗红反光带 + 朱红腹板（覆盖 x=765 竖向接缝）+ 平直下底面
    poly(
      [
        [726, 495],
        [761, 490],
        [766, yFlangeBotBot(766)],
        [766, yUnderBot(766)],
      ],
      cBlack,
      null,
      0,
    );
    drawLine([726, 495], [766, yUnderBot(766)], cDarkEdge, 1.15);
    poly(
      [
        [746, 444],
        [766.5, yWebTop(766.5)],
        [766.5, yWebBot(766.5)],
        [746, 485],
      ],
      cVerm,
      null,
      0,
    );
    poly(
      [
        [747, 434],
        [766.5, yFlangeTopBot(766.5)],
        [766.5, yWebTop(766.5)],
        [747, 446],
      ],
      cBlack,
      null,
      0,
    );
    drawLine(
      [747, 440],
      [766.5, (yFlangeTopBot(766.5) + yWebTop(766.5)) * 0.5],
      cVermLo,
      2.1,
    );
    drawLine([747, 446], [766.5, yWebTop(766.5)], cInk, 1.1);
    drawLine([746, 485], [766.5, yWebBot(766.5)], cInk, 1.15);
    // 右端咬合黑夹板前表面的阶梯上下翼缘唇
    poly(
      [
        [1110, yFlangeTopBot(1110)],
        [1125, yFlangeTopBot(1125)],
        [1110, yWebTop(1110)],
      ],
      cBlack,
      cInk,
      1.05,
    );
    poly(
      [
        [1109, yTop(1109)],
        [1126, yTop(1126)],
        [1126, yFlangeTopBot(1126)],
        [1109, yFlangeTopBot(1109)],
      ],
      cVermHi,
      cInk,
      1.2,
    );
    poly(
      [
        [1109, yWebBot(1109)],
        [1118, yWebBot(1118)],
        [1118, yFlangeBotBot(1118)],
        [1109, yFlangeBotBot(1109)],
      ],
      cVerm,
      cInk,
      1.2,
    );
    drawLine(
      [1096, yFlangeBotBot(1096) + 2],
      [1118, yFlangeBotBot(1118) + 2],
      cVermLo,
      1.4,
    );
    drawLine([1110, yWebTop(1110)], [1110, yWebBot(1110)], cInk, 1.45);
    // 红梁腹板受前侧弦杆 M 与 M-R 桁架遮挡投下的柔和暗影
    poly(
      [
        [995, yWebTop(995)],
        [1025, yWebTop(1025)],
        [1014, yWebBot(1014)],
        [984, yWebBot(984)],
      ],
      cShadow,
      null,
      0,
    );
    poly(
      [
        [1060, yWebTop(1060)],
        [1076, yWebTop(1076)],
        [1066, yWebBot(1066)],
        [1050, yWebBot(1050)],
      ],
      cShadow,
      null,
      0,
    );

    // 左端上唇下小三角黑影楔
    poly(
      [
        [730, 437],
        [743, 435],
        [743, 442],
      ],
      cBlack,
      cDarkEdge,
      1.05,
    );
    // 左端精确 12 顶点「工」字钢端面
    poly(
      [
        [731, 431],
        [764, 424],
        [764, 429],
        [749, 434],
        [748, 485],
        [761, 483],
        [761, 490],
        [726, 495],
        [726, 489],
        [742, 485],
        [743, 435],
        [730, 437],
      ],
      cVermHi,
      cInk,
      1.35,
    );
    // 左侧钢制半圆耳座
    drawShackleLug(leftLugX, 7.5);
    // 左侧工字钢黑底面白色锚点短刻度（两道斜拉线穿越底缘处）
    drawLine([806.5, 519], [811.5, 526], cRim, 1.55);
    drawLine([819, 516], [831.5, 531], cRim, 1.55);

    // =========================================================================
    // LAYER 7: 前右桁架立面（M-R 横撑与交叉腹杆）+ 双色调渐缩弦杆 M/R（跨过红梁/夹板/配重台前方）
    //          + 前左斜角短支撑 + 3D 领圈前立面 + 收尖四棱锥
    // =========================================================================
    for (let i = 0; i < BAY_NODES.length - 1; i++) {
      const m0 = nodeM(i);
      const m1 = nodeM(i + 1);
      const r0 = nodeR(i);
      const r1 = nodeR(i + 1);
      const s0 = memberScale(m0[1]);
      const s1 = memberScale(m1[1]);
      steelMember(m0, r1, 3.8 * s0, 4.4 * s1, cSteelDark, 1.0);
      steelMember(r0, m1, 3.8 * s0, 4.4 * s1, cSteel, 1.0);
      steelMember(m0, r0, 4.2 * s0, 4.2 * s0, cSteel, 1.05);
    }
    // 红梁前方与弦杆 M 交汇的两段短斜角钢撑
    steelMember([1000, 549], [1012, 581], 4.2, 4.2, cSteel, 1.05);
    steelMember([1015, 530], [1045, 506], 4.0, 4.0, cSteel, 1.05);

    const mTop = nodeM(0);
    const mBot = nodeM(BAY_NODES.length - 1);
    const rTop = nodeR(0);
    const rBot = nodeR(BAY_NODES.length - 1);
    twoToneChord(mTop, mBot, 7.6, 15.8, 0.46, 1.3);
    twoToneChord(rTop, rBot, 6.4, 13.6, 0.38, 1.25, cSteelMid, cSteelDark);

    // 3D 轴测顶领圈前立面（L0-M0 向上斜，M0-R0 陡向下斜）
    steelMember(nodeL(0), nodeM(0), 6.2, 6.2, cSteel, 1.2);
    steelMember(nodeM(0), nodeR(0), 6.0, 5.6, cSteelDark, 1.2);
    // 收尖四棱锥四根锥腿（收敛于八面体底部 [1232, 86]）
    const apexBase: Point2D = [1232, 86];
    steelMember(nodeB(0), apexBase, 3.2, 2.2, cBackSteel, 0.95);
    steelMember(nodeL(0), apexBase, 4.2, 2.6, cSteel, 1.1);
    steelMember(nodeM(0), apexBase, 4.4, 2.8, cSteel, 1.1);
    steelMember([1239.5, 150], [1233, 86], 4.4, 2.8, cSteelDark, 1.1);

    // =========================================================================
    // LAYER 8: 悬浮 3D 方管线框立方体 + 三色朱红内芯（零虚假白内棱）
    // =========================================================================
    const cT: Point2D = [947, 262];
    const cL: Point2D = [872, 305];
    const cR: Point2D = [1021, 305];
    const cF: Point2D = [947, 349];
    const cLB: Point2D = [872, 392];
    const cRB: Point2D = [1021, 392];
    const cFB: Point2D = [947, 436];
    const cTB: Point2D = [947, 349];

    // 后 3 条哑光黑内棱（位于朱红内芯后方，纤细利落）
    poly(barPoly(cT, cTB, 4.8), cBlack, cDarkEdge, 1.0);
    poly(barPoly(cTB, cLB, 4.8), cBlack, cDarkEdge, 1.0);
    poly(barPoly(cTB, cRB, 4.8), cBlack, cDarkEdge, 1.0);

    // 悬浮三色朱红内芯（top=302, bot=397.5, L=905.5, R=987.5）
    const rT: Point2D = [947, 302];
    const rL: Point2D = [905.5, 325.5];
    const rR: Point2D = [987.5, 325.5];
    const rC: Point2D = [947, 349];
    const rBL: Point2D = [905.5, 373.5];
    const rBR: Point2D = [987.5, 373.5];
    const rBC: Point2D = [947, 397.5];
    poly([rT, rL, rC, rR], cVermHi, cInk, 1.25);
    poly([rL, rC, rBC, rBL], cVerm, cInk, 1.25);
    poly([rC, rR, rBR, rBC], cVermLo, cInk, 1.25);

    // 穿过朱红内芯前左立面处的下吊索共线段（与 Layer 1 左段严格共线）
    drawLine([905, 364.9], [927, 348.0], cWire, 1.25);

    // 外框精确方管截面前脸（无接缝环）
    const frameRing = (
      outer: readonly [Point2D, Point2D, Point2D, Point2D],
      inner: readonly [Point2D, Point2D, Point2D, Point2D],
      fill: string,
      stroke: string,
      sw: number,
    ) => {
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        poly([outer[i], outer[j], inner[j], inner[i]], fill, null, 0);
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = sw;
      ctx.lineJoin = "miter";
      tracePoly(ctx, outer);
      ctx.stroke();
      tracePoly(ctx, inner);
      ctx.stroke();
    };

    const sTop = 0.058;
    const tT: Point2D = [cT[0], cT[1] + 2 * sTop * 43.5];
    const tL: Point2D = [cL[0] + 2 * sTop * 74.5, cL[1]];
    const tR: Point2D = [cR[0] - 2 * sTop * 74.5, cR[1]];
    const tF: Point2D = [cF[0], cF[1] - 2 * sTop * 43.5];

    const sFace = 0.062;
    const flTL: Point2D = [
      cL[0] + sFace * 74.5,
      cL[1] + sFace * 43.5 + sFace * 87,
    ];
    const flTR: Point2D = [
      cF[0] - sFace * 74.5,
      cF[1] - sFace * 43.5 + sFace * 87,
    ];
    const flBL: Point2D = [
      cLB[0] + sFace * 74.5,
      cLB[1] + sFace * 43.5 - sFace * 87,
    ];
    const flBR: Point2D = [
      cFB[0] - sFace * 74.5,
      cFB[1] - sFace * 43.5 - sFace * 87,
    ];
    const frTL: Point2D = [
      cF[0] + sFace * 74.5,
      cF[1] - sFace * 43.5 + sFace * 87,
    ];
    const frTR: Point2D = [
      cR[0] - sFace * 74.5,
      cR[1] + sFace * 43.5 + sFace * 87,
    ];
    const frBL: Point2D = [
      cFB[0] + sFace * 74.5,
      cFB[1] - sFace * 43.5 - sFace * 87,
    ];
    const frBR: Point2D = [
      cRB[0] - sFace * 74.5,
      cRB[1] + sFace * 43.5 - sFace * 87,
    ];

    // 顶窗与前左窗竖向内侧黑色厚度壁（紧致对齐原图）
    poly(
      [tL, tT, [tT[0], tT[1] + 4.5], [tL[0], tL[1] + 4.5]],
      cBlack,
      cInk,
      0.9,
    );
    poly(
      [tT, tR, [tR[0], tR[1] + 4.5], [tT[0], tT[1] + 4.5]],
      cBlack,
      cInk,
      0.9,
    );
    poly(
      [
        flTL,
        flBL,
        [flBL[0] + 3.6, flBL[1] - 2.1],
        [flTL[0] + 3.6, flTL[1] - 2.1],
      ],
      cBlack,
      cInk,
      0.9,
    );

    // 前左骨白外框 + 前右纯哑光黑外框（绝不添加虚假白内棱）+ 顶面骨白菱框
    frameRing([cL, cF, cFB, cLB], [flTL, flTR, flBR, flBL], cWhite, cInk, 1.2);
    frameRing(
      [cF, cR, cRB, cFB],
      [frTL, frTR, frBR, frBL],
      cBlack,
      cDarkEdge,
      1.2,
    );
    frameRing([cT, cR, cF, cL], [tT, tR, tF, tL], cWhite, cInk, 1.2);
    // 保留前中竖棱左白右黑分明转角
    drawLine(cF, cFB, cInk, 1.3);

    // =========================================================================
    // LAYER 9: 塔尖四面八面体帽（3 亮骨白面 + 1 主哑光黑右下大面，直边无折角）
    // =========================================================================
    const aT: Point2D = [1238, 46];
    const aL: Point2D = [1215, 66];
    const aC: Point2D = [1238, 60];
    const aR: Point2D = [1258, 72];
    const aB: Point2D = [1231, 88];
    poly([aT, aL, aC], cWhite, cInk, 1.45, "round");
    poly([aL, aB, aC], cWhite, cInk, 1.45, "round");
    poly([aT, aC, aR], cWhite, cInk, 1.45, "round");
    poly([aC, aR, aB], cBlack, cDarkEdge, 1.45, "round");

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
    tracePoly(ctx, [
      [rx + 1, cy],
      [rx + 9, cy - 4.5],
      [rx + 9, cy + 4.5],
    ]);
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

  const ensureCanvasSize = (
    canvas: HTMLCanvasElement,
    targetW: number,
    targetH: number,
  ) => {
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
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
    if (advance) {
      const easeScroll = 1 - Math.pow(0.84, Math.max(dt, 0.25));
      smoothedScroll += (targetScroll - smoothedScroll) * easeScroll;
    } else {
      smoothedScroll = targetScroll;
    }

    if (seenGeneration !== assemblyGeneration) {
      seenGeneration = assemblyGeneration;
      if (!prefersReducedMotion()) {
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
    const { apexX, apexY } = getOptionBTransform(w, h);
    const dpr = ctx.getTransform?.().a || 1;
    const isDay = pal === DAY_PALETTE ? "day" : "night";
    const nextKey = `${w}x${h}@${dpr}:${isDay}`;
    const targetW = Math.max(1, Math.round(w * dpr));
    const targetH = Math.max(1, Math.round(h * dpr));

    const canCache = typeof document !== "undefined";
    if (canCache) {
      if (!towerCanvas) {
        towerCanvas = document.createElement("canvas");
      }
      if (towerKey !== nextKey) {
        ensureCanvasSize(towerCanvas, targetW, targetH);
        const tctx = towerCanvas.getContext("2d");
        if (tctx) {
          tctx.setTransform(1, 0, 0, 1, 0, 0);
          tctx.clearRect(0, 0, targetW, targetH);
          tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          drawExactOptionBTower(tctx, pal, w, h, now, smoothedScroll, 1);
          towerKey = nextKey;
          staticKey = "";
        }
      }
    }

    if (assemblyDone && canCache && towerKey === nextKey && towerCanvas) {
      if (!backdropStaticCanvas) {
        backdropStaticCanvas = document.createElement("canvas");
      }
      if (!foregroundStaticCanvas) {
        foregroundStaticCanvas = document.createElement("canvas");
      }
      if (staticKey !== nextKey) {
        ensureCanvasSize(backdropStaticCanvas, targetW, targetH);
        ensureCanvasSize(foregroundStaticCanvas, targetW, targetH);
        const bctx = backdropStaticCanvas.getContext("2d");
        const fctx = foregroundStaticCanvas.getContext("2d");
        if (bctx && fctx) {
          bctx.setTransform(1, 0, 0, 1, 0, 0);
          bctx.clearRect(0, 0, targetW, targetH);
          bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          drawFuturistBroadcastStatic(bctx, pal, w, h, apexX, apexY, 1);

          fctx.setTransform(1, 0, 0, 1, 0, 0);
          fctx.clearRect(0, 0, targetW, targetH);
          fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          fctx.drawImage(towerCanvas, 0, 0, w, h);
          drawMinimalFrame(fctx, pal, w, h);
          drawLeftVernierRulerStatic(fctx, pal, w, h);
          staticKey = nextKey;
        }
      }
      if (staticKey === nextKey) {
        ctx.drawImage(backdropStaticCanvas, 0, 0, w, h);
        drawFuturistBroadcastArcs(ctx, pal, w, apexX, apexY, now, advance, 1);
        ctx.drawImage(foregroundStaticCanvas, 0, 0, w, h);
        drawLeftVernierCursor(ctx, pal, w, h, smoothedScroll, 1);
        return;
      }
    }

    const ox = apexX + inv * 105;
    const oy = apexY + inv * 85;
    drawFuturistBroadcastStatic(ctx, pal, w, h, ox, oy, ease);
    drawFuturistBroadcastArcs(ctx, pal, w, ox, oy, now, advance, ease);
    if (canCache && towerKey === nextKey && towerCanvas) {
      ctx.drawImage(towerCanvas, inv * 105, inv * 85, w, h);
    } else {
      drawExactOptionBTower(ctx, pal, w, h, now, smoothedScroll, ease);
    }
    drawMinimalFrame(ctx, pal, w, h);
    if (w >= 768) {
      ctx.save();
      ctx.translate(-inv * 24, 0);
      drawLeftVernierRulerStatic(ctx, pal, w, h);
      ctx.restore();
    }
    drawLeftVernierCursor(ctx, pal, w, h, smoothedScroll, ease);
  };

  return { resize, render };
}
