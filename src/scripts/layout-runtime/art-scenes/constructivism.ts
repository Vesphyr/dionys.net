import type { SceneRenderer } from "./types";

type Point2D = readonly [number, number];

type ConstructPalette = {
  vermilion: string;
  vermilionHi: string;
  vermilionLo: string;
  line: string;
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
// 原图坐标空间 1344×756 精确拟合：四棱透视钢桁架（L 倾角 27.7°、M 倾角 23.8°、R 倾角 20.4°）
// + 红梁穿插层次（主红梁压前弦杆 L 与背层腹杆，仅主前弦杆 M 从红梁前跨过）+ 线框立方体套红芯
// + 右侧阶梯黑白配重台与斜立框 + 底部靴形黑配重块 + 塔顶平台与八面体广播帽
// + 未来主义塔尖广播（1 道极淡红楔 + 5 条贯通全屏红/墨放射力线 + 5 道无缝扩散红/墨断续波弧，移动端 3）
// + 左侧竖向滚动联动游标标尺 + 极简外框与四角套印标
const NIGHT_PALETTE: ConstructPalette = {
  vermilion: "232, 54, 37", // #E83625
  vermilionHi: "245, 95, 79",
  vermilionLo: "158, 30, 20",
  line: "239, 229, 208", // #EFE5D0 骨白排线
  steel: "104, 117, 132", // #687584 钢灰桁架
  steelDark: "43, 50, 59", // #2B323B 深钢暗面
  white: "239, 229, 208", // #EFE5D0 骨白
  black: "22, 20, 20", // #161414 炭黑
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
  vermilionHi: "223, 58, 44", // #DF3A2C
  vermilionLo: "145, 26, 17", // #911A11
  line: "21, 19, 19", // #151313 炭墨排线
  steel: "86, 102, 116", // #566674 钢蓝灰桁架
  steelDark: "42, 50, 59", // #2A323B 深钢暗面
  white: "244, 236, 220", // #F4ECDC 骨白高光
  black: "19, 18, 18", // #131212 哑光碳黑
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

// 原图 1344×756 空间到当前视口的等比右下锚定变换（保持右侧留白安全区，零文字遮挡）
function getOptionBTransform(w: number, h: number) {
  const isMobile = w < 768;
  const scale = isMobile ? Math.min(h / 756, w / 640) * 0.78 : (h / 756) * 0.78;
  const offX = (isMobile ? w - 6 : w - 14) - 1265 * scale;
  const offY = h - 756 * scale;
  const apexX = 1236 * scale + offX;
  const apexY = 68 * scale + offY;
  return { isMobile, scale, offX, offY, apexX, apexY };
}

// 参考图实测弦杆中心线方程（1344×756 像素空间）
function chordX(y: number, xBottom: number, xTop: number, yTop = 124): number {
  return xBottom + ((xTop - xBottom) * (756 - y)) / (756 - yTop);
}

// 横撑透视斜率（向右侧灭点收敛：顶部 -0.22 渐变到底部 0.01）
function rungSlopeAt(y: number): number {
  return -0.22 + ((y - 126) * 0.23) / (589 - 126);
}

const NODE_YS: readonly number[] = [
  126, 170, 215, 261, 314, 371, 435, 508, 589, 674, 744,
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
    const alphaScale = isMobile ? 0.62 : 1;
    const cInk = `rgba(${pal.line}, ${(0.96 * alphaScale).toFixed(3)})`;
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

    // 双面明暗 3D 方管棱（受光主面 + 背光厚度面，用于线框立方体）
    const twoToneStrut = (
      p: Point2D,
      q: Point2D,
      lightW: number,
      darkOff: readonly [number, number],
      lightFill: string,
      darkFill: string,
    ) => {
      poly(
        barPoly(
          [p[0] + darkOff[0], p[1] + darkOff[1]],
          [q[0] + darkOff[0], q[1] + darkOff[1]],
          lightW,
        ),
        darkFill,
        cInk,
        1.0,
      );
      poly(barPoly(p, q, lightW), lightFill, cInk, 1.15);
    };

    const lerp = (a: Point2D, b: Point2D, t: number): Point2D => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
    ];

    // 两根弦杆上同一节间节点的连线（带透视横撑斜率）
    const xChordL = (y: number) => chordX(y, 853, 1183);
    const xChordM = (y: number) => chordX(y, 940, 1218);
    const xChordR = (y: number) => chordX(y, 1013, 1250);
    const xChordBL = (y: number) => chordX(y, 898, 1197, 126);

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

    // 共线红梁棱线函数（LSD 拟合原图边缘直线）
    const yBackTop = (x: number) => 420 + (x - 757) * 0.381;
    const yFrontTop = (x: number) => 431 + (x - 729) * 0.37;
    const yWebBot = (x: number) => 478.5 + (x - 729) * 0.328;

    const leftPin: Point2D = [804, 434];
    const rightPin: Point2D = [1231, 602];

    ctx.save();
    ctx.translate(offX + inv * 105, offY + inv * 85);
    ctx.scale(scale, scale);

    // 1. 右侧延伸张力细线、两条主平行悬吊钢索与右下双斜拉杆
    const cableATop: Point2D = [1214, 68];
    const cableBTop: Point2D = [1204, 90];
    const leftPinB: Point2D = [800, 430];
    drawLine([1245, 476], [1390, 556], cInk, 1.0);
    drawLine([1240, 480], [1390, 574], cInk, 1.0);
    drawLine(cableATop, leftPin, cInk, 1.5);
    drawLine(cableBTop, leftPinB, cInk, 1.35);
    drawLine([1236, 86], rightPin, cInk, 1.5);
    // 右下耳板连向红梁右段底面的双斜拉杆
    drawLine([1094, 676], [1186, 626], cInk, 1.25);
    drawLine([1098, 690], [1202, 634], cInk, 1.15);

    // 左下平行斜拉钢丝（汇聚于梁下横撑节点）与配重台下支钢柱
    drawLine([795, 490], [902, 640], cInk, 1.65);
    drawLine([806, 495], [914, 648], cInk, 1.5);
    steelTube([1130, 476], [1116, 526], 3.4, cSteel, 1.0);
    steelTube([1152, 482], [1138, 530], 3.4, cSteel, 1.0);

    // 2. 背层左弦杆 BL 与背面暗钢腹杆（在红梁后方形成纵深）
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

    // 3. 右侧纵深面（M 至 R 弦杆间的横撑与交叉斜杆）及右后弦杆 R
    for (let i = 0; i < NODE_YS.length - 1; i++) {
      const m0 = nodeM(i);
      const m1 = nodeM(i + 1);
      const r0 = nodeR(i);
      const r1 = nodeR(i + 1);
      steelTube(m0, r0, 4.0, cSteelDark, 1.0);
      steelTube(m0, r1, 3.2, cSteelDark, 1.0);
      steelTube(r0, m1, 3.2, cSteelDark, 1.0);
    }
    steelTube([xChordR(772), 772], [xChordR(124), 124], 7.5, cSteel, 1.2, true);

    // 4. 主立面 LM 节间（X 交叉腹杆 + 短中立柱 + 透视横撑，位于红梁后方）
    for (let i = 0; i < NODE_YS.length - 1; i++) {
      const l0 = nodeL(i);
      const l1 = nodeL(i + 1);
      const m0 = nodeM(i);
      const m1 = nodeM(i + 1);
      steelTube(l0, m1, 4.2, cSteel, 1.0);
      steelTube(m0, l1, 4.2, cSteel, 1.0);
      const mid0 = lerp(l0, m0, 0.5);
      const mid1 = lerp(l1, m1, 0.5);
      steelTube(mid0, mid1, 3.0, cSteelDark, 0.95);
      steelTube(l0, m0, 4.6, cSteel, 1.0);
    }
    steelTube(
      nodeL(NODE_YS.length - 1),
      (() => {
        const yb = NODE_YS[NODE_YS.length - 1];
        const ym = yb + rungSlopeAt(yb) * (xChordM(yb) - xChordL(yb));
        return [xChordM(ym), ym] as Point2D;
      })(),
      4.6,
      cSteel,
      1.0,
    );

    // 左前弦杆 L（在红梁后方，被红梁主段利落遮挡）
    steelTube(
      [xChordL(772), 772],
      [xChordL(124), 124],
      10.5,
      cSteel,
      1.4,
      true,
    );

    // 5. 右侧共线红梁尾段（从黑 T 夹板后方连续伸出，消除悬空裂隙）
    const rx0 = 1106;
    const rx1 = 1258;
    poly(
      [
        [rx0, yWebBot(rx0) + 9],
        [rx1 - 10, yWebBot(rx1 - 10) + 9],
        [rx1 - 10, yWebBot(rx1 - 10) + 21],
        [rx0, yWebBot(rx0) + 21],
      ],
      cBlack,
      cInk,
      1.2,
    );
    poly(
      [
        [rx0, yFrontTop(rx0) + 4],
        [rx1 - 8, yFrontTop(rx1 - 8) + 4],
        [rx1 - 8, yWebBot(rx1 - 8)],
        [rx0, yWebBot(rx0)],
      ],
      cVerm,
      cInk,
      1.3,
    );
    poly(
      [
        [rx0, yFrontTop(rx0) + 4],
        [rx1 - 8, yFrontTop(rx1 - 8) + 4],
        [rx1 - 8, yFrontTop(rx1 - 8) + 11],
        [rx0, yFrontTop(rx0) + 11],
      ],
      cVermLo,
      null,
      0,
    );
    poly(
      [
        [rx0 - 2, yWebBot(rx0)],
        [rx1 - 2, yWebBot(rx1 - 2)],
        [rx1 - 2, yWebBot(rx1 - 2) + 8],
        [rx0 - 2, yWebBot(rx0) + 8],
      ],
      cVerm,
      cInk,
      1.3,
    );
    poly(
      [
        [rx0 - 2, yFrontTop(rx0) - 3],
        [rx1, yFrontTop(rx1) - 3],
        [rx1, yFrontTop(rx1) + 5],
        [rx0 - 2, yFrontTop(rx0) + 5],
      ],
      cVermHi,
      cInk,
      1.3,
    );
    const rcx = rx1 - 8;
    poly(
      [
        [rcx - 4, yFrontTop(rcx - 4) - 2],
        [rcx + 6, yFrontTop(rcx + 6) - 1],
        [rcx + 6, yFrontTop(rcx + 6) + 5],
        [rcx + 1, yFrontTop(rcx + 1) + 6],
        [rcx + 1, yWebBot(rcx + 1) - 1],
        [rcx + 6, yWebBot(rcx + 6) + 1],
        [rcx + 6, yWebBot(rcx + 6) + 9],
        [rcx - 4, yWebBot(rcx - 4) + 8],
      ],
      cVermLo,
      cInk,
      1.2,
    );

    // 6. 右侧 3× 校准四层阶梯黑白配重台与上方斜立框（位于 M 主前弦杆后方）
    // 顶部斜立支架耳框（位于第 1 层后方）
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

    // 第 4 层（最底层哑光黑底座 + 细白底棱高光）
    poly(
      [
        [1076, 458],
        [1160, 452],
        [1216, 484],
        [1216, 490],
        [1124, 498],
        [1076, 474],
      ],
      cBlack,
      cInk,
      1.4,
    );
    drawLine([1160, 452], [1216, 484], cWhite, 1.3);
    drawLine([1132, 466], [1186, 492], cWhite, 1.15);

    // 第 3 层（钢蓝左立面 + 宽黑悬挑板底面）
    poly(
      [
        [1080, 444],
        [1160, 438],
        [1160, 452],
        [1080, 458],
      ],
      cSteel,
      cInk,
      1.35,
    );
    poly(
      [
        [1160, 438],
        [1247, 464],
        [1247, 476],
        [1216, 480],
        [1160, 452],
      ],
      cBlack,
      cInk,
      1.4,
    );

    // 第 2 层（贯穿左右的标志性骨白水平悬挑中带）
    poly(
      [
        [1100, 416],
        [1169, 406],
        [1169, 422],
        [1100, 430],
      ],
      cWhite,
      cInk,
      1.35,
    );
    poly(
      [
        [1169, 406],
        [1247, 464],
        [1247, 476],
        [1169, 422],
      ],
      cWhite,
      cInk,
      1.35,
    );

    // 黑楔分隔层
    poly(
      [
        [1100, 430],
        [1169, 422],
        [1222, 458],
        [1160, 444],
        [1080, 444],
      ],
      cBlack,
      cInk,
      1.3,
    );

    // 第 1 层（顶层钢蓝左面 + 哑光黑右面）
    poly(
      [
        [1100, 402],
        [1163, 392],
        [1163, 406],
        [1100, 416],
      ],
      cSteel,
      cInk,
      1.4,
    );
    poly(
      [
        [1163, 392],
        [1222, 428],
        [1222, 442],
        [1163, 406],
      ],
      cBlack,
      cInk,
      1.4,
    );

    // 7. 底部靴形黑配重块、底脚托板与右下三角加劲耳板（位于主红梁与 M 弦杆后方）
    poly(
      [
        [1052, 526],
        [1152, 520],
        [1166, 525],
        [1126, 643],
        [1096, 645],
        [1082, 704],
        [1050, 700],
        [1066, 644],
      ],
      cBlack,
      cInk,
      1.5,
    );
    drawLine([1156, 526], [1126, 643], cWhite, 1.8);
    drawLine([1126, 643], [1096, 645], cWhite, 1.8);
    drawLine([1066, 646], [1051, 698], cWhite, 1.6);
    drawLine([1094, 648], [1080, 702], cWhite, 1.8);

    // 底脚钢托小底板
    poly(
      [
        [1044, 698],
        [1096, 702],
        [1093, 710],
        [1046, 706],
      ],
      cBlack,
      cInk,
      1.1,
    );
    drawLine([1046, 706], [1093, 710], cWhite, 1.3);

    // 右下方正斜配重耳板（仅留细白高光棱线，消除尖刺造型）
    poly(
      [
        [1076, 678],
        [1106, 690],
        [1090, 720],
        [1062, 708],
      ],
      cBlack,
      cInk,
      1.35,
    );
    drawLine([1106, 690], [1090, 720], cWhite, 1.25);
    drawLine([1090, 720], [1062, 708], cWhite, 1.15);

    // 8. 左侧主朱红工字钢梁（在红梁正面层，完整覆盖左弦杆 L 与背层腹杆）
    const X0 = 729;
    const X1 = 1084;
    const BX1 = X1 + 28;

    // 底部黑色 3D 底影面
    poly(
      [
        [X0 - 1, yWebBot(X0) + 9],
        [X1, yWebBot(X1) + 9],
        [BX1, yWebBot(BX1) + 8],
        [BX1, yWebBot(BX1) + 20],
        [X1, yWebBot(X1) + 21],
        [X0 - 1, yWebBot(X0) + 21],
      ],
      cBlack,
      cInk,
      1.3,
    );
    // 腹板红面
    poly(
      [
        [X0, yFrontTop(X0)],
        [X1, yFrontTop(X1)],
        [X1, yWebBot(X1)],
        [X0, yWebBot(X0)],
      ],
      cVerm,
      cInk,
      1.5,
    );
    // 上翼缘内侧黑色投影带
    poly(
      [
        [X0 + 10, yFrontTop(X0) + 3],
        [X1, yFrontTop(X1) + 3],
        [X1, yFrontTop(X1) + 12],
        [X0 + 10, yFrontTop(X0) + 11],
      ],
      cBlack,
      null,
      0,
    );
    drawLine(
      [X0 + 10, yFrontTop(X0) + 12],
      [X1, yFrontTop(X1) + 12],
      cVermLo,
      2.0,
    );
    // 下翼缘正面
    poly(
      [
        [X0, yWebBot(X0)],
        [X1, yWebBot(X1)],
        [X1, yWebBot(X1) + 9],
        [X0, yWebBot(X0) + 9],
      ],
      cVerm,
      cInk,
      1.4,
    );
    // 上翼缘 3D 顶面亮红平行四边形
    poly(
      [
        [X0, yFrontTop(X0) - 7],
        [X1, yFrontTop(X1) - 7],
        [BX1, yBackTop(BX1)],
        [X0 + 28, yBackTop(X0 + 28)],
      ],
      cVermHi,
      cInk,
      1.3,
    );
    // 上翼缘前立唇面
    poly(
      [
        [X0, yFrontTop(X0) - 7],
        [X1, yFrontTop(X1) - 7],
        [X1, yFrontTop(X1)],
        [X0, yFrontTop(X0)],
      ],
      cVerm,
      cInk,
      1.3,
    );
    // 左端清晰竖直工字钢端面（参考原图精确 12 顶点）
    poly(
      [
        [729, 431],
        [757, 420],
        [757, 429],
        [748, 433],
        [748, 479],
        [757, 484],
        [757, 492],
        [728, 495],
        [728, 485],
        [738, 481],
        [738, 441],
        [729, 438],
      ],
      cVermHi,
      cInk,
      1.6,
    );
    // 右端咬合小翼缘端头
    poly(
      [
        [X1 - 4, yFrontTop(X1 - 4) - 6],
        [X1 + 5, yFrontTop(X1 + 5) - 6],
        [X1 + 5, yWebBot(X1 + 5) + 9],
        [X1 - 4, yWebBot(X1 - 4) + 9],
      ],
      cVermLo,
      cInk,
      1.2,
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

    // 9. 唯一跨过红梁前方的粗主前弦杆 M（还原原图红梁从桁架中穿过的穿插层次）
    steelTube(
      [xChordM(772), 772],
      [xChordM(124), 124],
      10.5,
      cSteel,
      1.4,
      true,
    );

    // 10. 塔顶平台盖与四棱收尖锥段 + 八面体广播帽
    steelTube([1174, 126], [1233, 84], 4.5, cSteel, 1.0);
    steelTube([1218, 122], [1235, 88], 3.6, cSteel, 1.0);
    steelTube([1240, 128], [1237, 88], 4.0, cSteelDark, 1.0);
    steelTube([1246, 132], [1238, 86], 4.0, cSteelDark, 1.0);

    poly(
      [
        [1168, 123],
        [1214, 112],
        [1244, 124],
        [1194, 136],
      ],
      cSteel,
      cInk,
      1.4,
    );
    poly(
      [
        [1168, 123],
        [1194, 136],
        [1244, 124],
        [1242, 133],
        [1196, 145],
        [1174, 133],
      ],
      cSteelDark,
      cInk,
      1.3,
    );

    // 11. 3D 黑白方管线框立方体 + 悬浮立体朱红内芯（锁定在主吊索线上，不随滚动脱节）
    const cT: Point2D = [948, 262];
    const cL: Point2D = [873, 305];
    const cR: Point2D = [1021, 305];
    const cF: Point2D = [948, 348];
    const cLB: Point2D = [873, 391];
    const cRB: Point2D = [1021, 391];
    const cFB: Point2D = [948, 434];
    const cTB: Point2D = [948, 348]; // 背底内角（等轴测下与前顶角投影重合）

    // 后 3 条纯黑内棱（位于红芯后方）
    poly(barPoly(cT, cTB, 6.5), cBlack, cInk, 1.0);
    poly(barPoly(cTB, cLB, 7.0), cBlack, cInk, 1.0);
    poly(barPoly(cTB, cRB, 7.0), cBlack, cInk, 1.0);

    // 悬浮三色朱红内芯（参考图实测六外角）
    const rT: Point2D = [948, 300];
    const rL: Point2D = [907, 322];
    const rR: Point2D = [988, 322];
    const rC: Point2D = [948, 344];
    const rBL: Point2D = [907, 375];
    const rBC: Point2D = [948, 397];
    const rBR: Point2D = [988, 375];
    poly([rT, rL, rC, rR], cVermHi, cInk, 1.3);
    poly([rL, rC, rBC, rBL], cVerm, cInk, 1.3);
    poly([rC, rR, rBR, rBC], cVermLo, cInk, 1.3);

    // 与主吊索严格共线的穿心细拉线段（覆盖在红芯前左下角）
    drawLine(leftPin, lerp(leftPin, cableATop, 0.31), cInk, 1.35);
    drawLine(leftPinB, lerp(leftPinB, cableBTop, 0.3), cInk, 1.2);

    // 前 9 条双面黑白方管棱
    twoToneStrut(cT, cL, 8.5, [2.8, 2.6], cWhite, cBlack);
    twoToneStrut(cT, cR, 8.5, [-2.8, 2.6], cWhite, cBlack);
    twoToneStrut(cL, cLB, 8.5, [3.0, 0.4], cWhite, cBlack);

    // 右立棱：外侧粗黑面 + 内侧细骨白芯
    poly(barPoly(cR, cRB, 9.5), cBlack, cInk, 1.2);
    drawLine([cR[0] - 2.5, cR[1] + 2], [cRB[0] - 2.5, cRB[1] - 3], cWhite, 2.4);

    twoToneStrut(cL, cF, 8.5, [0, 3.2], cWhite, cBlack);
    twoToneStrut(cR, cF, 8.5, [0, 3.2], cWhite, cBlack);
    twoToneStrut(cLB, cFB, 8.5, [1.4, -2.8], cWhite, cBlack);

    // 右下棱：外侧粗黑底面 + 内侧细骨白芯
    poly(barPoly(cRB, cFB, 9.5), cBlack, cInk, 1.2);
    drawLine(
      [cRB[0] - 2.4, cRB[1] - 2.6],
      [cFB[0] + 3.0, cFB[1] - 3.4],
      cWhite,
      2.4,
    );

    twoToneStrut(cF, cFB, 9.0, [3.4, 0], cWhite, cBlack);

    // 角点封口（消除方管端头毛刺）
    for (const [cx, cy, fill] of [
      [cT[0], cT[1], cWhite],
      [cL[0], cL[1], cWhite],
      [cR[0], cR[1], cBlack],
      [cF[0], cF[1], cWhite],
      [cLB[0], cLB[1], cWhite],
      [cRB[0], cRB[1], cBlack],
      [cFB[0], cFB[1], cWhite],
    ] as const) {
      poly(
        [
          [cx - 3.2, cy],
          [cx, cy - 3.2],
          [cx + 3.2, cy],
          [cx, cy + 3.2],
        ],
        fill,
        cInk,
        0.9,
      );
    }

    // 12. 塔尖八面体四面明暗帽（左半亮白/钢灰 + 右半暗深钢/纯黑）
    const aT: Point2D = [1237, 45];
    const aL: Point2D = [1214, 67];
    const aR: Point2D = [1257, 71];
    const aC: Point2D = [1237, 73];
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
