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
// 原图坐标空间 1344×756 全高 1:1 拟合：仰视共线朱红工字钢梁（无额外顶板、六条透视棱线贯通左右两段）
// + 四棱透视钢桁架（前立面 L/M 弦杆与 LM 交叉腹杆从红梁前方跨过）+ 斜面黑白双色调镂空立方体套红芯
// + 右侧四层阶梯黑白配重台与斜立框 + 哑光黑 T 形夹板 + 塔顶平台与四面八面体广播帽
// + 未来主义塔尖广播（1 道极淡红楔 + 5 条贯通全屏红/墨放射力线 + 5 道无缝扩散红/墨断续波弧，移动端 3）
// + 左侧竖向滚动联动游标标尺 + 极简外框与四角套印标
const NIGHT_PALETTE: ConstructPalette = {
  vermilion: "224, 52, 36",
  vermilionHi: "242, 82, 66",
  vermilionLo: "148, 26, 18",
  line: "239, 229, 208", // #EFE5D0 骨白排线（广播 / 标尺 / 外框）
  ink: "14, 13, 13", // 深炭墨结构描边（避免夜版红梁与钢桁架变成荧光白边）
  wire: "226, 216, 196", // 悬索与细框线（炭黑底上保持清晰）
  rim: "226, 216, 196", // 哑光黑配重板极细高光棱
  steel: "108, 122, 138",
  steelDark: "52, 60, 70",
  white: "239, 229, 208",
  black: "30, 30, 34", // 哑光石墨（与 #0a0909 炭黑背景保持层次）
  wedgeAlphaDesktop: 0.055,
  wedgeAlphaMobile: 0.032,
  rayLightAlpha: 0.12,
  arcLightAlphaScale: 1,
  frameLineAlpha: 0.22,
  topLineAlpha: 0.14,
  cornerAlpha: 0.52,
};

const DAY_PALETTE: ConstructPalette = {
  vermilion: "200, 40, 28", // #C8281C 活版朱红
  vermilionHi: "222, 56, 42",
  vermilionLo: "140, 25, 17",
  line: "21, 19, 19", // #151313 炭墨排线
  ink: "21, 19, 19",
  wire: "21, 19, 19",
  rim: "244, 236, 218", // #F4ECDC 骨白高光棱
  steel: "92, 108, 122",
  steelDark: "44, 52, 61",
  white: "242, 234, 215",
  black: "20, 19, 19",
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

export function triggerConstructivismAssembly(): void {
  assemblyGeneration += 1;
}

function readScrollProgress(): number {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return 0;
  }
  const maxScroll = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight,
  );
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

function barPoly(a: Point2D, b: Point2D, width: number): readonly Point2D[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (width * 0.5);
  const ny = (dx / len) * (width * 0.5);
  return [
    [a[0] + nx, a[1] + ny],
    [b[0] + nx, b[1] + ny],
    [b[0] - nx, b[1] - ny],
    [a[0] - nx, a[1] - ny],
  ];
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
  const apexY = 68 * scale + offY;
  return { isMobile, scale, offX, offY, apexX, apexY };
}

// 参考图实测弦杆中心线方程（1344×756 像素空间）
function chordX(y: number, xBottom: number, xTop: number, yTop = 124): number {
  return xBottom + ((xTop - xBottom) * (756 - y)) / (756 - yTop);
}

// 横撑透视斜率（向右侧灭点收敛：顶部 -0.18 渐变到底部 0.02）
function rungSlopeAt(y: number): number {
  return -0.18 + ((y - 126) * 0.2) / (670 - 126);
}

const NODE_YS: readonly number[] = [
  126, 166, 210, 257, 310, 368, 432, 504, 584, 670, 756,
];

export function createConstructivismScene(): SceneRenderer {
  let smoothedScroll = readScrollProgress();
  let seenGeneration = assemblyGeneration;
  let assemblyStartMs: number | null = null;
  let assemblyDone = prefersReducedMotion();

  const resize = (_w: number, _h: number) => {
    // 纯矢量几何按实时视口比例绘制，无需粒子缓存
  };

  /* 未来主义塔尖广播（1 道极淡红楔 + 5 条透视放射力线 + 5 道断续无线电波弧，移动端 3） */
  const drawFuturistBroadcast = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    ox: number,
    oy: number,
    now: number,
    advance: boolean,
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

  /* 方案 B 原图 1:1 像素拟合复刻（坐标全部来自参考原图 1344×756 测量） */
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
    const cInk = `rgba(${pal.ink}, ${(0.96 * alphaScale).toFixed(3)})`;
    const cWire = `rgba(${pal.wire}, ${((isNight ? 0.72 : 0.92) * alphaScale).toFixed(3)})`;
    const cRim = `rgba(${pal.rim}, ${((isNight ? 0.8 : 0.96) * alphaScale).toFixed(3)})`;
    const cSteel = `rgba(${pal.steel}, ${(0.98 * alphaScale).toFixed(3)})`;
    const cSteelDark = `rgba(${pal.steelDark}, ${(0.98 * alphaScale).toFixed(3)})`;
    const cVerm = `rgba(${pal.vermilion}, ${(0.98 * alphaScale).toFixed(3)})`;
    const cVermHi = `rgba(${pal.vermilionHi}, ${(0.98 * alphaScale).toFixed(3)})`;
    const cVermLo = `rgba(${pal.vermilionLo}, ${(0.98 * alphaScale).toFixed(3)})`;
    const cWhite = `rgba(${pal.white}, ${(0.99 * alphaScale).toFixed(3)})`;
    const cBlack = `rgba(${pal.black}, ${(0.98 * alphaScale).toFixed(3)})`;
    const cSteelGlint = `rgba(${pal.white}, ${(0.38 * alphaScale).toFixed(3)})`;

    const poly = (
      pts: readonly Point2D[],
      fill: string,
      stroke: string | null = cInk,
      sw = 1.4,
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
      sw = 1.3,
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

    // 立体钢杆：受光主面 + 右下背光厚度暗面 + 细钢高光（支持双主题色板）
    const steelTube = (
      a: Point2D,
      b: Point2D,
      width: number,
      fill = cSteel,
      sw = 1.15,
      glint = false,
    ) => {
      if (width >= 4.4) {
        const ox = width * 0.24;
        const oy = width * 0.18;
        poly(
          barPoly([a[0] + ox, a[1] + oy], [b[0] + ox, b[1] + oy], width),
          cSteelDark,
          cInk,
          1.0,
        );
      }
      poly(barPoly(a, b, width), fill, cInk, sw);
      if (glint) {
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * (width * 0.2);
        const ny = (dx / len) * (width * 0.2);
        drawLine(
          [a[0] + nx, a[1] + ny],
          [b[0] + nx, b[1] + ny],
          cSteelGlint,
          Math.max(1.2, width * 0.2),
        );
      }
    };

    const lerp = (a: Point2D, b: Point2D, t: number): Point2D => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
    ];

    // 四根透视弦杆中心线方程（1344×756 像素空间）
    const xChordL = (y: number) => chordX(y, 854, 1181, 124);
    const xChordM = (y: number) => chordX(y, 938, 1216, 124);
    const xChordR = (y: number) => chordX(y, 1012, 1242, 126);
    const xChordBL = (y: number) => chordX(y, 895, 1196, 126);

    const nodeL = (i: number): Point2D => {
      const y = NODE_YS[i];
      return [xChordL(y), y];
    };
    const nodeM = (i: number): Point2D => {
      const y = NODE_YS[i];
      const ym = y + rungSlopeAt(y) * (xChordM(y) - xChordL(y));
      return [xChordM(ym), ym];
    };
    const nodeR = (i: number): Point2D => {
      const y = NODE_YS[i];
      const ym = y + rungSlopeAt(y) * 0.5 * (xChordR(y) - xChordM(y));
      return [xChordR(ym), ym];
    };
    const nodeBL = (i: number): Point2D => {
      const y = NODE_YS[i];
      const ym = y + rungSlopeAt(y) * 0.4 * (xChordBL(y) - xChordL(y));
      return [xChordBL(ym), ym];
    };

    // 仰视工字钢梁 6 条共线透视棱线（精确拟合原图 [760,426]→[850,456]→[1240,606]，零错位、零额外顶板）
    const yTop = (x: number) => 456 + (x - 850) * 0.375;
    const yFlangeTopBot = (x: number) => 461.5 + (x - 850) * 0.372;
    const yWebTop = (x: number) => 480 + (x - 850) * 0.354;
    const yWebBot = (x: number) => 513.5 + (x - 850) * 0.326;
    const yFlangeBotBot = (x: number) => 519.5 + (x - 850) * 0.322;
    const yUnderBot = (x: number) => 536.5 + (x - 850) * 0.312;

    const drawIBeamSpan = (x0: number, x1: number) => {
      // 1. 下翼缘实心哑光黑底面
      poly(
        [
          [x0, yFlangeBotBot(x0)],
          [x1, yFlangeBotBot(x1)],
          [x1, yUnderBot(x1)],
          [x0, yUnderBot(x0)],
        ],
        cBlack,
        cInk,
        1.3,
      );
      // 2. 主朱红腹板（中下受光亮带 + 顶部内缩暗线）
      poly(
        [
          [x0, yWebTop(x0)],
          [x1, yWebTop(x1)],
          [x1, yWebBot(x1)],
          [x0, yWebBot(x0)],
        ],
        cVerm,
        cInk,
        1.35,
      );
      poly(
        [
          [x0, yWebTop(x0) + 0.25 * (yWebBot(x0) - yWebTop(x0))],
          [x1, yWebTop(x1) + 0.25 * (yWebBot(x1) - yWebTop(x1))],
          [x1, yWebBot(x1)],
          [x0, yWebBot(x0)],
        ],
        cVermHi,
        null,
        0,
      );
      poly(
        [
          [x0, yWebTop(x0)],
          [x1, yWebTop(x1)],
          [x1, yWebTop(x1) + 2],
          [x0, yWebTop(x0) + 2],
        ],
        cVermLo,
        null,
        0,
      );
      // 3. 上翼缘内侧深哑光黑投影带（仰视工字钢核心立体层次）
      poly(
        [
          [x0, yFlangeTopBot(x0)],
          [x1, yFlangeTopBot(x1)],
          [x1, yWebTop(x1)],
          [x0, yWebTop(x0)],
        ],
        cBlack,
        cInk,
        1.2,
      );
      drawLine(
        [x0, (yFlangeTopBot(x0) + yWebTop(x0)) * 0.5],
        [x1, (yFlangeTopBot(x1) + yWebTop(x1)) * 0.5],
        `rgba(${pal.vermilionLo}, 0.55)`,
        1.1,
      );
      // 4. 上翼缘红前唇
      poly(
        [
          [x0, yTop(x0)],
          [x1, yTop(x1)],
          [x1, yFlangeTopBot(x1)],
          [x0, yFlangeTopBot(x0)],
        ],
        cVermHi,
        cInk,
        1.3,
      );
      // 5. 下翼缘红前唇
      poly(
        [
          [x0, yWebBot(x0)],
          [x1, yWebBot(x1)],
          [x1, yFlangeBotBot(x1)],
          [x0, yFlangeBotBot(x0)],
        ],
        cVerm,
        cInk,
        1.3,
      );
    };

    const cableATop: Point2D = [1214, 68];
    const cableBTop: Point2D = [1204, 90];
    const leftPin: Point2D = [804, yTop(804) - 2];
    const leftPinB: Point2D = [799, yTop(799) - 4];
    const rightPin: Point2D = [1226, yTop(1226) - 2];

    ctx.save();
    ctx.translate(offX + inv * 105, offY + inv * 85);
    ctx.scale(scale, scale);

    // 1. 悬索、透视延伸细线与立方体辅助拉线（位于最底层）
    drawLine([1245, 466], [1390, 548], cWire, 1.0);
    drawLine([1230, 482], [1390, 574], cWire, 1.0);
    drawLine([1021, 304], [1112, 356], cWire, 0.9);
    drawLine([947, 434], [1038, 486], cWire, 0.9);
    drawLine(cableATop, leftPin, cWire, 1.45);
    drawLine(cableBTop, leftPinB, cWire, 1.3);
    drawLine([1236, 86], rightPin, cWire, 1.45);
    drawLine([795, yUnderBot(795) - 2], [904, 646], cWire, 1.55);
    drawLine([808, yUnderBot(808) - 2], [916, 654], cWire, 1.4);

    // 2. 后侧钢桁架纵深层（BL..M 暗钢腹杆 + BL 弦杆 + M..R 腹杆 + R 右后弦杆）
    for (let i = 0; i < NODE_YS.length - 1; i++) {
      const bl0 = nodeBL(i);
      const bl1 = nodeBL(i + 1);
      const m0 = nodeM(i);
      const m1 = nodeM(i + 1);
      steelTube(bl0, m1, 3.0, cSteelDark, 1.0);
      steelTube(m0, bl1, 3.0, cSteelDark, 1.0);
      steelTube(bl0, m0, 2.6, cSteelDark, 0.9);
    }
    steelTube([xChordBL(772), 772], [xChordBL(126), 126], 4.2, cSteelDark, 1.0);

    for (let i = 0; i < NODE_YS.length - 1; i++) {
      const m0 = nodeM(i);
      const m1 = nodeM(i + 1);
      const r0 = nodeR(i);
      const r1 = nodeR(i + 1);
      steelTube(m0, r0, 4.0, cSteelDark, 1.0);
      steelTube(m0, r1, 3.2, cSteelDark, 1.0);
      steelTube(r0, m1, 3.2, cSteelDark, 1.0);
    }
    steelTube([xChordR(772), 772], [xChordR(124), 124], 7.2, cSteel, 1.2, true);

    // 3. 右侧共线红梁尾段 + 右端外挑「工」字钢端帽
    drawIBeamSpan(1134, 1247);
    poly(
      [
        [1246, yFlangeBotBot(1246)],
        [1259, yFlangeBotBot(1259)],
        [1259, yUnderBot(1259) - 2],
        [1246, yUnderBot(1246)],
      ],
      cBlack,
      cInk,
      1.2,
    );
    poly(
      [
        [1246, yFlangeTopBot(1246)],
        [1259, yFlangeTopBot(1259)],
        [1247, yWebTop(1247)],
      ],
      cBlack,
      cInk,
      1.1,
    );
    drawLine([1247, yWebTop(1247)], [1247, yWebBot(1247)], cInk, 1.6);
    poly(
      [
        [1246, yTop(1246)],
        [1259, yTop(1259)],
        [1259, yFlangeTopBot(1259)],
        [1246, yFlangeTopBot(1246)],
      ],
      cVermHi,
      cInk,
      1.3,
    );
    poly(
      [
        [1246, yWebBot(1246)],
        [1259, yWebBot(1259)],
        [1259, yFlangeBotBot(1259)],
        [1246, yFlangeBotBot(1246)],
      ],
      cVerm,
      cInk,
      1.3,
    );

    // 4. 右侧四层阶梯黑白配重台、斜立支架、下支双钢柱与右后弦杆小耳座
    poly(
      [
        [1160, 366],
        [1214, 358],
        [1214, 364],
        [1160, 372],
      ],
      cBlack,
      cInk,
      1.3,
    );
    poly(
      [
        [1208, 362],
        [1213, 364],
        [1195, 412],
        [1190, 410],
      ],
      cBlack,
      cInk,
      1.1,
    );
    poly(
      [
        [1213, 364],
        [1218, 364],
        [1200, 412],
        [1195, 412],
      ],
      cWhite,
      cInk,
      1.1,
    );
    drawLine([1188, 368], [1174, 408], cInk, 1.4);
    drawLine([1192, 368], [1178, 408], cWhite, 1.1);

    // 第 4 层（底层哑光黑底座 + 细亮棱）
    poly(
      [
        [1076, 459],
        [1160, 452],
        [1218, 484],
        [1218, 490],
        [1126, 498],
        [1076, 474],
      ],
      cBlack,
      cInk,
      1.4,
    );
    drawLine([1160, 452], [1218, 484], cRim, 1.3);
    drawLine([1132, 466], [1188, 492], cRim, 1.15);

    // 第 3 层（钢蓝左立面 + 哑光黑右悬挑底面）
    poly(
      [
        [1080, 444],
        [1160, 437],
        [1160, 452],
        [1080, 459],
      ],
      cSteel,
      cInk,
      1.35,
    );
    poly(
      [
        [1160, 437],
        [1247, 466],
        [1247, 474],
        [1216, 478],
        [1160, 452],
      ],
      cBlack,
      cInk,
      1.4,
    );

    // 黑楔分隔层
    poly(
      [
        [1096, 430],
        [1169, 422],
        [1247, 466],
        [1160, 441],
        [1080, 444],
      ],
      cBlack,
      cInk,
      1.3,
    );

    // 第 2 层（骨白水平悬挑中带）
    poly(
      [
        [1100, 416],
        [1169, 408],
        [1169, 422],
        [1100, 430],
      ],
      cWhite,
      cInk,
      1.35,
    );
    poly(
      [
        [1169, 408],
        [1247, 456],
        [1247, 467],
        [1169, 422],
      ],
      cWhite,
      cInk,
      1.35,
    );

    // 第 1 层（顶层钢蓝左面 + 哑光黑右面）
    poly(
      [
        [1100, 402],
        [1164, 392],
        [1164, 408],
        [1100, 417],
      ],
      cSteel,
      cInk,
      1.4,
    );
    poly(
      [
        [1164, 392],
        [1224, 428],
        [1224, 442],
        [1164, 408],
      ],
      cBlack,
      cInk,
      1.4,
    );

    // 配重台下支双钢柱 + 迎光细白高光棱
    steelTube([1152, 474], [1132, 522], 4.4, cSteel, 1.1);
    drawLine([1150, 475], [1130, 521], cWhite, 1.0);
    steelTube([1172, 476], [1152, 522], 4.4, cSteel, 1.1);
    drawLine([1170, 477], [1150, 521], cWhite, 1.0);

    // 紧抱右后弦杆 R 的小斜角耳座与右下双斜拉杆
    poly(
      [
        [1092, 682],
        [1118, 694],
        [1102, 712],
        [1082, 704],
      ],
      cBlack,
      cInk,
      1.3,
    );
    poly(
      [
        [1082, 704],
        [1102, 712],
        [1098, 720],
        [1078, 712],
      ],
      cWhite,
      cInk,
      1.1,
    );
    drawLine([1102, 692], [1192, yUnderBot(1192) - 2], cWire, 1.2);
    drawLine([1108, 702], [1206, yUnderBot(1206) - 2], cWire, 1.2);
    // 夹板下沿垂向拉杆与落地连线（消除底部悬空断线）
    drawLine([1066, 696], [1048, 756], cWire, 1.15);
    drawLine([1094, 648], [1062, 756], cWire, 1.15);

    // 5. 修长哑光黑 T 形夹板 + 厚度斜切面 + 极细亮棱 + 右侧细框呼应线
    poly(
      [
        [1082, 524],
        [1160, 520],
        [1121, 642],
        [1082, 642],
        [1064, 697],
        [1038, 695],
        [1062, 624],
      ],
      cBlack,
      cInk,
      1.4,
    );
    poly(
      [
        [1160, 520],
        [1170, 526],
        [1131, 648],
        [1121, 642],
      ],
      cBlack,
      cInk,
      1.2,
    );
    poly(
      [
        [1121, 642],
        [1131, 648],
        [1091, 648],
        [1082, 642],
      ],
      cBlack,
      cInk,
      1.2,
    );
    drawLine([1160, 520], [1121, 642], cRim, 1.6);
    drawLine([1121, 642], [1082, 642], cRim, 1.6);
    drawLine([1082, 642], [1064, 697], cRim, 1.6);
    drawLine([1064, 697], [1038, 695], cRim, 1.6);
    ctx.strokeStyle = cWire;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(1166, 536);
    ctx.lineTo(1178, 536);
    ctx.lineTo(1114, 710);
    ctx.lineTo(1092, 708);
    ctx.stroke();

    // 6. 左侧主朱红工字钢梁（从 x=757 精确接驳左端「工」字面，消除上方尖突）
    drawIBeamSpan(757, 1106);
    // 上下翼缘微突咬合唇（贴合黑夹板表面，无多余暗红竖块）
    poly(
      [
        [1096, yTop(1096)],
        [1116, yTop(1116)],
        [1116, yFlangeTopBot(1116)],
        [1096, yFlangeTopBot(1096)],
      ],
      cVermHi,
      cInk,
      1.25,
    );
    poly(
      [
        [1096, yWebBot(1096)],
        [1110, yWebBot(1110)],
        [1110, yFlangeBotBot(1110)],
        [1096, yFlangeBotBot(1096)],
      ],
      cVerm,
      cInk,
      1.25,
    );
    drawLine(
      [1086, yFlangeBotBot(1086) + 4],
      [1110, yFlangeBotBot(1110)],
      cInk,
      1.3,
    );
    // 左端上/下翼缘黑底面衔接
    poly(
      [
        [730, 435],
        [748, 431],
        [747, 443],
        [739, 441],
        [730, 437],
      ],
      cBlack,
      cInk,
      1.1,
    );
    poly(
      [
        [726, 494],
        [756, 486],
        [756, yUnderBot(756)],
        [726, 498],
      ],
      cBlack,
      cInk,
      1.2,
    );
    // 左端清晰 12 顶点「工」字钢端面（顶部平整切齐 yTop(757)=421.1，无多余尖角）
    poly(
      [
        [729, 431.5],
        [756, 421.2],
        [758, 421.5],
        [758, 427],
        [748, 431],
        [746, 481],
        [757, 485],
        [757, 490.5],
        [726, 495],
        [726, 489],
        [740, 484],
        [741.5, 436.5],
        [729, 436.5],
      ],
      cVermHi,
      cInk,
      1.5,
    );

    // 梁顶椭圆形吊索锚固铆钉座
    for (const [px, py] of [leftPin, rightPin] as const) {
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = cSteel;
      ctx.strokeStyle = cInk;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 7. 前立面钢桁架（绘制在红梁、配重台与夹板左缘前方，还原原图真实前后穿插关系）
    for (let i = 0; i < NODE_YS.length - 1; i++) {
      const l0 = nodeL(i);
      const l1 = nodeL(i + 1);
      const m0 = nodeM(i);
      const m1 = nodeM(i + 1);
      steelTube(l0, m1, 4.2, cSteel, 1.0);
      steelTube(m0, l1, 4.2, cSteel, 1.0);
      const mid0 = lerp(l0, m0, 0.5);
      const mid1 = lerp(l1, m1, 0.5);
      steelTube(mid0, mid1, 2.8, cSteelDark, 0.95);
      steelTube(l0, m0, 4.5, cSteel, 1.0);
    }
    steelTube(
      nodeL(NODE_YS.length - 1),
      nodeM(NODE_YS.length - 1),
      4.5,
      cSteel,
      1.0,
    );
    steelTube(
      [xChordL(772), 772],
      [xChordL(124), 124],
      9.8,
      cSteel,
      1.35,
      true,
    );
    steelTube(
      [xChordM(772), 772],
      [xChordM(124), 124],
      9.8,
      cSteel,
      1.35,
      true,
    );

    // 8. 塔顶紧凑收口领圈、四棱收尖锥段与四面明暗八面体广播帽
    steelTube([1184, 126], [1235, 86], 4.2, cSteel, 1.0);
    steelTube([1216, 122], [1235, 88], 3.4, cSteel, 1.0);
    steelTube([1240, 126], [1237, 88], 3.8, cSteelDark, 1.0);
    steelTube([1244, 130], [1238, 86], 3.8, cSteelDark, 1.0);

    poly(
      [
        [1180, 124],
        [1222, 118],
        [1245, 125],
        [1202, 132],
      ],
      cSteel,
      cInk,
      1.3,
    );
    poly(
      [
        [1180, 124],
        [1202, 132],
        [1245, 125],
        [1244, 131],
        [1202, 137],
        [1181, 130],
      ],
      cSteelDark,
      cInk,
      1.25,
    );

    // 9. 斜切无缝 3D 黑白方管线框立方体 + 悬浮立体朱红内芯（零圆角、零菱形补丁）
    const cT: Point2D = [947, 261];
    const cL: Point2D = [872, 304];
    const cR: Point2D = [1021, 304];
    const cF: Point2D = [947, 347];
    const cLB: Point2D = [872, 391];
    const cRB: Point2D = [1021, 391];
    const cFB: Point2D = [947, 434];
    const cTB: Point2D = [947, 348];

    // 后 3 条纯黑内棱（位于红芯后方）
    poly(barPoly(cT, cTB, 5.5), cBlack, cInk, 0.95);
    poly(barPoly(cTB, cLB, 5.5), cBlack, cInk, 0.95);
    poly(barPoly(cTB, cRB, 5.5), cBlack, cInk, 0.95);

    // 悬浮三色朱红内芯
    const rT: Point2D = [947, 301];
    const rL: Point2D = [906, 323];
    const rR: Point2D = [987, 323];
    const rC: Point2D = [947, 345];
    const rBL: Point2D = [906, 370];
    const rBC: Point2D = [947, 392];
    const rBR: Point2D = [987, 370];
    poly([rT, rL, rC, rR], cVermHi, cInk, 1.3);
    poly([rL, rC, rBC, rBL], cVerm, cInk, 1.3);
    poly([rC, rR, rBR, rBC], cVermLo, cInk, 1.3);

    // 穿过红芯前左下角的双吊索共线段
    drawLine(leftPin, lerp(leftPin, cableATop, 0.31), cWire, 1.35);
    drawLine(leftPinB, lerp(leftPinB, cableBTop, 0.3), cWire, 1.2);

    // 洁净无接缝 3D 立方体边框辅助函数（分别填充四边无内缝 + 独立描边内外环）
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

    const sTop = 0.088;
    const tT: Point2D = [cT[0], cT[1] + 2 * sTop * 43];
    const tL: Point2D = [cL[0] + 2 * sTop * 75, cL[1]];
    const tR: Point2D = [cR[0] - 2 * sTop * 74, cR[1]];
    const tF: Point2D = [cF[0], cF[1] - 2 * sTop * 43];

    const sFace = 0.09;
    const flTL: Point2D = [cL[0] + sFace * 75, cL[1] + sFace * 43 + sFace * 87];
    const flTR: Point2D = [cF[0] - sFace * 75, cF[1] - sFace * 43 + sFace * 87];
    const flBL: Point2D = [
      cLB[0] + sFace * 75,
      cLB[1] + sFace * 43 - sFace * 87,
    ];
    const flBR: Point2D = [
      cFB[0] - sFace * 75,
      cFB[1] - sFace * 43 - sFace * 87,
    ];
    const frTL: Point2D = [cF[0] + sFace * 74, cF[1] - sFace * 43 + sFace * 87];
    const frTR: Point2D = [cR[0] - sFace * 74, cR[1] + sFace * 43 + sFace * 87];
    const frBL: Point2D = [
      cFB[0] + sFace * 74,
      cFB[1] - sFace * 43 - sFace * 87,
    ];
    const frBR: Point2D = [
      cRB[0] - sFace * 74,
      cRB[1] + sFace * 43 - sFace * 87,
    ];

    // 先绘制顶面与前左窗的内侧黑色厚度壁
    poly([tL, tT, [tT[0], tT[1] + 5], [tL[0], tL[1] + 5]], cBlack, cInk, 0.9);
    poly([tT, tR, [tR[0], tR[1] + 5], [tT[0], tT[1] + 5]], cBlack, cInk, 0.9);
    poly(
      [
        flTL,
        flBL,
        [flBL[0] + 4.2, flBL[1] - 2.4],
        [flTL[0] + 4.2, flTL[1] - 2.4],
      ],
      cBlack,
      cInk,
      0.9,
    );
    poly(
      [
        flBL,
        flBR,
        [flBR[0] + 4.2, flBR[1] - 2.4],
        [flBL[0] + 4.2, flBL[1] - 2.4],
      ],
      cBlack,
      cInk,
      0.9,
    );

    // 三面洁净无斜缝外框：前左白框 + 前右黑框 + 顶面骨白菱框
    frameRing([cL, cF, cFB, cLB], [flTL, flTR, flBR, flBL], cWhite, cInk, 1.2);
    frameRing([cF, cR, cRB, cFB], [frTL, frTR, frBR, frBL], cBlack, cInk, 1.2);
    // 右立棱与右下棱内侧连续斜切骨白高光边（转角零溢出）
    ctx.strokeStyle = cRim;
    ctx.lineWidth = 2.0;
    ctx.lineJoin = "miter";
    ctx.beginPath();
    ctx.moveTo(frTR[0] + 1.6, frTR[1] + 0.5);
    ctx.lineTo(frBR[0] + 1.6, frBR[1] + 1.0);
    ctx.lineTo(frBL[0] + 0.2, frBL[1] + 1.5);
    ctx.stroke();
    frameRing([cT, cR, cF, cL], [tT, tR, tF, tL], cWhite, cInk, 1.2);

    // 10. 塔尖八面体四面明暗帽（左半亮白/钢灰 + 右半暗深钢/纯黑）
    const aT: Point2D = [1237, 45];
    const aL: Point2D = [1212, 67];
    const aR: Point2D = [1257, 71];
    const aC: Point2D = [1236, 72];
    const aB: Point2D = [1236, 88];
    poly([aT, aL, aC], cWhite, cInk, 1.6);
    poly([aL, aB, aC], cSteel, cInk, 1.6);
    poly([aT, aR, aC], cSteelDark, cInk, 1.6);
    poly([aC, aR, aB], cBlack, cInk, 1.6);

    ctx.restore();
  };

  /* 左侧竖向游标标尺（紧贴左边框细竖线，纯滚动联动赤红游标） */
  const drawLeftVernierRuler = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    scroll: number,
    ease: number,
  ) => {
    const isMobile = w < 768;
    const rx = getRulerX(w);
    const topY = Math.round(h * 0.14) + 0.5;
    const botY = Math.round(h * (isMobile ? 0.88 : 0.84)) + 0.5;
    const spanY = Math.max(40, botY - topY);
    const alphaMul = isMobile ? 0.62 : 0.92;
    const inv = 1 - ease;

    ctx.save();
    ctx.translate(-inv * 24, 0);

    ctx.strokeStyle = `rgba(${pal.line}, ${(0.42 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(rx - 4, topY);
    ctx.lineTo(rx + 12, topY);
    ctx.moveTo(rx - 4, botY);
    ctx.lineTo(rx + 12, botY);
    ctx.stroke();

    const step = isMobile ? 16 : 14;
    const count = Math.floor(spanY / step);
    for (let i = 1; i < count; i++) {
      const y = Math.round(topY + i * step) + 0.5;
      const major = i % 8 === 0;
      const mid = i % 4 === 0;
      const tickLen = major ? 12 : mid ? 8.5 : 4.5;
      ctx.strokeStyle = major
        ? `rgba(${pal.line}, ${(0.52 * alphaMul).toFixed(3)})`
        : mid
          ? `rgba(${pal.line}, ${(0.34 * alphaMul).toFixed(3)})`
          : `rgba(${pal.steel}, ${(0.28 * alphaMul).toFixed(3)})`;
      ctx.lineWidth = major ? 1.15 : 0.85;
      ctx.beginPath();
      ctx.moveTo(rx, y);
      ctx.lineTo(rx + tickLen, y);
      ctx.stroke();
    }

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

  /* 极简外框：细左标尺 + 顶部水平细线 + 四角 L 形套印标 */
  const drawMinimalFrame = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
  ) => {
    const rx = getRulerX(w);
    const topLineY = Math.round(h * 0.09) + 0.5;

    ctx.save();

    ctx.strokeStyle = `rgba(${pal.line}, ${pal.frameLineAlpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx, h);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${pal.line}, ${pal.topLineAlpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, topLineY);
    ctx.lineTo(w, topLineY);
    ctx.stroke();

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
    drawFuturistBroadcast(
      ctx,
      pal,
      w,
      h,
      apexX + inv * 105,
      apexY + inv * 85,
      now,
      advance,
      ease,
    );
    drawExactOptionBTower(ctx, pal, w, h, now, smoothedScroll, ease);
    drawMinimalFrame(ctx, pal, w, h);
    drawLeftVernierRuler(ctx, pal, w, h, smoothedScroll, ease);
  };

  return { resize, render };
}
