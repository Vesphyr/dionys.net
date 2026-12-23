import type { SceneRenderer } from "./types";

type Point2D = readonly [number, number];

type ConstructPalette = {
  vermilion: string;
  vermilionHi: string;
  vermilionLo: string;
  line: string;
  steel: string;
  shadow: string;
  shadowAlpha: number;
  slabShadowAlpha: number;
  collarFill: string;
  subBeamFill: string;
  subBeamStroke: string;
  wedgeAlphaDesktop: number;
  wedgeAlphaMobile: number;
  rayLightAlpha: number;
  arcLightAlphaScale: number;
  frameLineAlpha: number;
  topLineAlpha: number;
  cornerAlpha: number;
  stayAlpha: number;
};

// 构成主义 A0（方案 B · 轴测 Proun 双层桁架发射塔版，支持炭灰夜版 / 骨白海报昼版无缝切换）：
// 双跨立体钢桁架 + 真实工字钢截面朱红悬臂巨梁 + 厚框镂空等轴测立方体与悬浮红芯
// + 阶梯黑配重板与钢夹板 + 塔尖八面体广播节点与双侧张力钢索
// + 左侧竖向滚动联动游标标尺 + 极简外框与四角套印标
// 零发光、零位图、纯构成主义四色
const NIGHT_PALETTE: ConstructPalette = {
  vermilion: "232, 54, 37", // #E83625
  vermilionHi: "246, 98, 82",
  vermilionLo: "168, 30, 18",
  line: "239, 229, 208", // #EFE5D0 骨白排线
  steel: "108, 118, 132", // #6C7684 钢灰桁架
  shadow: "8, 7, 7",
  shadowAlpha: 0.7,
  slabShadowAlpha: 0.88,
  collarFill: "rgba(18, 16, 16, 0.96)",
  subBeamFill: "24, 22, 22",
  subBeamStroke: "232, 54, 37",
  wedgeAlphaDesktop: 0.055,
  wedgeAlphaMobile: 0.032,
  rayLightAlpha: 0.12,
  arcLightAlphaScale: 1,
  frameLineAlpha: 0.22,
  topLineAlpha: 0.14,
  cornerAlpha: 0.52,
  stayAlpha: 0.24,
};

const DAY_PALETTE: ConstructPalette = {
  vermilion: "200, 40, 28", // #C8281C 活版朱红
  vermilionHi: "226, 67, 54", // #E24336
  vermilionLo: "150, 27, 18", // #961B12
  line: "21, 19, 19", // #151313 炭墨排线
  steel: "74, 83, 96", // #4A5360 深钢灰桁架
  shadow: "21, 19, 19",
  shadowAlpha: 0.22,
  slabShadowAlpha: 0.22,
  collarFill: "rgba(245, 237, 224, 0.96)",
  subBeamFill: "21, 19, 19",
  subBeamStroke: "200, 40, 28",
  wedgeAlphaDesktop: 0.05,
  wedgeAlphaMobile: 0.03,
  rayLightAlpha: 0.15,
  arcLightAlphaScale: 1.05,
  frameLineAlpha: 0.24,
  topLineAlpha: 0.16,
  cornerAlpha: 0.62,
  stayAlpha: 0.22,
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

function mechEase(t: number): number {
  const s = Math.sin(t);
  return Math.sign(s) * Math.pow(Math.abs(s), 0.78);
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

function getTatlinTrussGeometry(w: number, h: number) {
  const isMobile = w < 768;
  // 还原方案 B 的动势：从右下偏中向右上角倾斜，塔尖避开导航栏右侧主题按钮
  const bx0 = w * (isMobile ? 0.62 : 0.775);
  const by0 = h * 1.03;
  const tx0 = w * (isMobile ? 0.91 : 0.925);
  const ty0 = h * 0.125;
  const dx = tx0 - bx0;
  const dy = ty0 - by0;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const baseHalfW = isMobile ? 34 : 50;
  const topHalfW = isMobile ? 13 : 19;
  const pt = (t: number, side: number): Point2D => {
    const half = baseHalfW + (topHalfW - baseHalfW) * t;
    return [bx0 + dx * t + nx * half * side, by0 + dy * t + ny * half * side];
  };
  const angle = Math.atan2(uy, ux);
  const [apexX, apexY] = [tx0 + ux * 16, ty0 + uy * 16];
  return {
    isMobile,
    bx0,
    by0,
    tx0,
    ty0,
    ux,
    uy,
    nx,
    ny,
    angle,
    apexX,
    apexY,
    pt,
  };
}

export function createConstructivismScene(): SceneRenderer {
  let smoothedScroll = readScrollProgress();
  let seenGeneration = assemblyGeneration;
  let assemblyStartMs: number | null = null;
  let assemblyDone = prefersReducedMotion();

  const resize = (_w: number, _h: number) => {
    // 纯几何结构按实时视口比例绘制，无需粒子缓存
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

  /* 方案 B（精雕 1:1 还原）：双跨立体厚钢桁架（前双跨三弦 + 暗面侧深度桁架 + 密实 X 腹杆） */
  const drawTatlinTruss = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    ease: number,
  ) => {
    const { isMobile, bx0, by0, tx0, ty0, ux, uy, pt } = getTatlinTrussGeometry(
      w,
      h,
    );
    const alphaScale = isMobile ? 0.58 : 1;
    const inv = 1 - ease;
    const trussOffX = inv * 105;
    const trussOffY = inv * 85;
    const depthX = isMobile ? 14 : 22;
    const depthY = isMobile ? 6 : 10;
    const bays = 12;

    const drawSteelBar = (
      a: Point2D,
      b: Point2D,
      thick: number,
      fillColor: string,
      outlineAlpha = 0.94,
    ) => {
      ctx.lineCap = "butt";
      ctx.strokeStyle = `rgba(${pal.line}, ${(outlineAlpha * alphaScale).toFixed(3)})`;
      ctx.lineWidth = thick + 2.2;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();

      ctx.strokeStyle = fillColor;
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    };

    ctx.save();

    if (inv > 0.01) {
      ctx.save();
      ctx.strokeStyle = `rgba(${pal.vermilion}, ${(0.42 * inv).toFixed(3)})`;
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(bx0, by0);
      ctx.lineTo(tx0, ty0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.translate(trussOffX, trussOffY);

    // 1. 暗面后层立体盒式钢架（形成厚重锻铁三维纵深）
    const backFill = `rgba(${pal.steel}, ${(0.56 * alphaScale).toFixed(3)})`;
    for (const side of [-1, 1] as const) {
      const p0 = pt(0, side);
      const p1 = pt(0.945, side);
      drawSteelBar(
        [p0[0] + depthX, p0[1] + depthY],
        [p1[0] + depthX, p1[1] + depthY],
        isMobile ? 1.8 : 2.6,
        backFill,
        0.72,
      );
    }

    for (let i = 0; i < bays; i++) {
      const t0 = (i / bays) * 0.945;
      const t1 = ((i + 1) / bays) * 0.945;
      const l0 = pt(t0, -1);
      const r0 = pt(t0, 1);
      const l1 = pt(t1, -1);
      const r1 = pt(t1, 1);

      // 前后连接横梁与侧面 X 撑
      ctx.strokeStyle = `rgba(${pal.line}, ${(0.62 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = isMobile ? 1.1 : 1.5;
      ctx.beginPath();
      ctx.moveTo(l0[0], l0[1]);
      ctx.lineTo(l0[0] + depthX, l0[1] + depthY);
      ctx.moveTo(r0[0], r0[1]);
      ctx.lineTo(r0[0] + depthX, r0[1] + depthY);
      // 背面 X 腹杆
      ctx.moveTo(r0[0] + depthX, r0[1] + depthY);
      ctx.lineTo(l1[0] + depthX, l1[1] + depthY);
      ctx.moveTo(l0[0] + depthX, l0[1] + depthY);
      ctx.lineTo(r1[0] + depthX, r1[1] + depthY);
      // 右侧面立体 X 腹杆
      ctx.moveTo(r0[0], r0[1]);
      ctx.lineTo(r1[0] + depthX, r1[1] + depthY);
      ctx.moveTo(r0[0] + depthX, r0[1] + depthY);
      ctx.lineTo(r1[0], r1[1]);
      ctx.stroke();
    }

    // 2. 前层双跨密集 X 型斜腹杆（先画腹杆，再叠主弦压边）
    const braceFill = `rgba(${pal.steel}, ${(0.92 * alphaScale).toFixed(3)})`;
    for (let i = 0; i < bays; i++) {
      const t0 = (i / bays) * 0.945;
      const t1 = ((i + 1) / bays) * 0.945;
      const l0 = pt(t0, -1);
      const m0 = pt(t0, 0);
      const r0 = pt(t0, 1);
      const l1 = pt(t1, -1);
      const m1 = pt(t1, 0);
      const r1 = pt(t1, 1);

      drawSteelBar(l0, r0, isMobile ? 1.4 : 2.0, braceFill, 0.85);
      drawSteelBar(l0, m1, isMobile ? 1.15 : 1.6, braceFill, 0.82);
      drawSteelBar(m0, l1, isMobile ? 1.15 : 1.6, braceFill, 0.82);
      drawSteelBar(m0, r1, isMobile ? 1.15 : 1.6, braceFill, 0.82);
      drawSteelBar(r0, m1, isMobile ? 1.15 : 1.6, braceFill, 0.82);
    }

    // 3. 前层双跨三弦粗钢主梁（左弦 / 中央主脊 / 右弦）
    const mainFill = `rgba(${pal.steel}, ${(0.98 * alphaScale).toFixed(3)})`;
    const chordSpecs: ReadonlyArray<readonly [-1 | 0 | 1, number]> = [
      [-1, isMobile ? 3.2 : 4.6],
      [0, isMobile ? 2.4 : 3.2],
      [1, isMobile ? 3.2 : 4.6],
    ];
    for (const [side, thick] of chordSpecs) {
      drawSteelBar(pt(0, side), pt(0.945, side), thick, mainFill, 0.96);
    }

    // 4. 尖顶收口四棱钢锥
    const tl = pt(0.945, -1);
    const tr = pt(0.945, 1);
    const tip: Point2D = [tx0 + ux * 16, ty0 + uy * 16];
    drawSteelBar(tl, tr, isMobile ? 2.4 : 3.2, mainFill, 0.96);
    drawSteelBar(tl, tip, isMobile ? 2.4 : 3.2, mainFill, 0.96);
    drawSteelBar(tr, tip, isMobile ? 2.4 : 3.2, mainFill, 0.96);
    drawSteelBar(
      [tl[0] + depthX, tl[1] + depthY],
      tip,
      isMobile ? 1.6 : 2.1,
      backFill,
      0.8,
    );
    drawSteelBar(
      [tr[0] + depthX, tr[1] + depthY],
      tip,
      isMobile ? 1.6 : 2.1,
      backFill,
      0.8,
    );

    ctx.restore();
  };

  /* 方案 B（精雕 1:1 还原）：完整闭合工字钢红梁 + T 形夹板 + 多层配重台与吊杆 + 悬空斜边厚框红芯立方体 + 铆钉吊索 */
  const drawProunSlabs = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    now: number,
    scroll: number,
    ease: number,
  ) => {
    const { isMobile, tx0, ty0, ux, uy, pt } = getTatlinTrussGeometry(w, h);
    const inv = 1 - ease;
    const trussOffX = inv * 105;
    const trussOffY = inv * 85;
    const scrollShift = (scroll - 0.5) * (isMobile ? 6 : 12);
    const pulseShift = mechEase(now * 0.00044) * 3.5;
    const alphaScale = isMobile ? 0.72 : 1;

    ctx.save();
    ctx.translate(trussOffX, trussOffY);

    const apexX = tx0 + ux * 16;
    const apexY = ty0 + uy * 16;

    // 红色工字钢梁基准几何（位置略低、倾角 +16.5° 还原参考图张力）
    const [bAnchorX, bAnchorY] = pt(0.35, 0);
    const beamTilt = 0.288; // ~16.5°
    const cosB = Math.cos(beamTilt);
    const sinB = Math.sin(beamTilt);
    const beamLeftLen = isMobile ? 148 : 252;
    const beamRightLen = isMobile ? 76 : 132;
    const beamH = isMobile ? 32 : 48;
    const flange = Math.round(beamH * 0.2);
    const bdx = isMobile ? 20 : 34; // 3D 进深 X
    const bdy = isMobile ? -10 : -17; // 3D 进深 Y
    const beamYOff = scrollShift * 0.16 + pulseShift * 0.1;

    const beamPt = (lx: number, ly: number): Point2D => [
      bAnchorX + lx * cosB - ly * sinB,
      bAnchorY + beamYOff + lx * sinB + ly * cosB,
    ];
    const extrude = (p: Point2D, s = 1): Point2D => [
      p[0] + bdx * s,
      p[1] + bdy * s,
    ];

    // 1. 梁底斜撑钢杆 + 梁下右侧小配重块
    const [supL0x, supL0y] = beamPt(-beamLeftLen * 0.72, beamH * 0.5);
    const [supL1x, supL1y] = beamPt(-beamLeftLen * 0.66, beamH * 0.5);
    const tLowL = pt(0.11, -1);
    const tLowL2 = pt(0.15, -1);
    const tLowR = pt(0.16, 1);
    const [supR0x, supR0y] = beamPt(beamRightLen * 0.82, beamH * 0.5);

    ctx.strokeStyle = `rgba(${pal.line}, ${(0.82 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = isMobile ? 1.1 : 1.35;
    ctx.beginPath();
    ctx.moveTo(supL0x, supL0y);
    ctx.lineTo(tLowL[0], tLowL[1]);
    ctx.moveTo(supL1x, supL1y);
    ctx.lineTo(tLowL2[0], tLowL2[1]);
    ctx.moveTo(supR0x, supR0y);
    ctx.lineTo(tLowR[0], tLowR[1]);
    ctx.stroke();

    // 右下角附着在桁架右弦的小配重耳板
    const gusset = pt(0.22, 1);
    const [g1x, g1y] = [gusset[0] + 18, gusset[1] + 6];
    ctx.save();
    ctx.translate(g1x, g1y);
    ctx.rotate(beamTilt);
    const gw = isMobile ? 22 : 34;
    const gh = isMobile ? 22 : 34;
    tracePoly(ctx, [
      [-gw * 0.5, -gh * 0.5],
      [gw * 0.5, -gh * 0.5],
      [gw * 0.35, gh * 0.5],
      [-gw * 0.5, gh * 0.5],
    ]);
    ctx.fillStyle = `rgba(${pal.subBeamFill}, ${(0.96 * alphaScale).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.94 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // 亮侧棱面
    tracePoly(ctx, [
      [gw * 0.5, -gh * 0.5],
      [gw * 0.5 + 8, -gh * 0.5 - 5],
      [gw * 0.35 + 8, gh * 0.5 - 5],
      [gw * 0.35, gh * 0.5],
    ]);
    ctx.fillStyle = pal.collarFill;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 2. 两条平行主吊索（从塔尖穿过悬浮立方体锚定到红梁顶翼缘铆钉）+ 右侧垂索
    const pinTop = beamPt(-beamLeftLen * 0.66, -beamH * 0.5);
    const pinBack = extrude(pinTop, 0.55);
    const rightCablePin = extrude(
      beamPt(beamRightLen * 0.88, -beamH * 0.5),
      0.5,
    );
    const topPinA: Point2D = [apexX - 4, apexY + 8];
    const topPinB: Point2D = [apexX + 2, apexY + 26];

    ctx.strokeStyle = `rgba(${pal.line}, ${(0.88 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = isMobile ? 1.15 : 1.4;
    ctx.beginPath();
    // 左前/左后平行双吊索
    ctx.moveTo(topPinA[0], topPinA[1]);
    ctx.lineTo(pinBack[0], pinBack[1]);
    ctx.moveTo(topPinB[0], topPinB[1]);
    ctx.lineTo(pinTop[0], pinTop[1]);
    // 右侧垂索直连红梁右端
    ctx.moveTo(apexX + 10, apexY + 12);
    ctx.lineTo(rightCablePin[0], rightCablePin[1]);
    ctx.stroke();

    // 右侧延伸至画布边缘的两条极细张力辅助线
    const deckAnchor = pt(0.55, 1);
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.42 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(deckAnchor[0] + 44, deckAnchor[1] + 6);
    ctx.lineTo(w + 16, deckAnchor[1] + 64);
    ctx.moveTo(deckAnchor[0] + 34, deckAnchor[1] + 28);
    ctx.lineTo(w + 16, deckAnchor[1] + 92);
    ctx.stroke();

    // 3. 完整闭合的三维朱红「工」字钢悬臂巨梁（左端 I 截面 + 右端封闭端盖 + 深凹腹板）
    const topFL = beamPt(-beamLeftLen, -beamH * 0.5);
    const topFR = beamPt(beamRightLen, -beamH * 0.5);
    const botFL = beamPt(-beamLeftLen, beamH * 0.5);
    const botFR = beamPt(beamRightLen, beamH * 0.5);

    const topBL = extrude(topFL);
    const topBR = extrude(topFR);
    const botBR = extrude(botFR);

    const flTopL = beamPt(-beamLeftLen, -beamH * 0.5 + flange);
    const flTopR = beamPt(beamRightLen, -beamH * 0.5 + flange);
    const flBotL = beamPt(-beamLeftLen, beamH * 0.5 - flange);
    const flBotR = beamPt(beamRightLen, beamH * 0.5 - flange);

    // 3a. 顶面受光翼缘板
    tracePoly(ctx, [topFL, topFR, topBR, topBL]);
    ctx.fillStyle = `rgba(${pal.vermilionHi}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.95 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 3b. 右侧完整闭合端盖（消除原版本未闭合尖角！）
    tracePoly(ctx, [topFR, topBR, botBR, botFR]);
    ctx.fillStyle = `rgba(${pal.vermilionLo}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.95 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 3c. 正面腹板主体 + 上下翼缘凹凸阴影
    tracePoly(ctx, [topFL, topFR, botFR, botFL]);
    ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.fill();

    // 上翼缘前边亮面
    tracePoly(ctx, [topFL, topFR, flTopR, flTopL]);
    ctx.fillStyle = `rgba(${pal.vermilionHi}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.fill();

    // 紧贴上翼缘下方的深暗凹槽阴影带（营造真实工字钢厚度！）
    const shadowBandL = beamPt(-beamLeftLen, -beamH * 0.5 + flange + 5);
    const shadowBandR = beamPt(beamRightLen, -beamH * 0.5 + flange + 5);
    tracePoly(ctx, [flTopL, flTopR, shadowBandR, shadowBandL]);
    ctx.fillStyle = `rgba(${pal.shadow}, ${(0.28 * alphaScale).toFixed(3)})`;
    ctx.fill();

    // 下翼缘前边暗面
    tracePoly(ctx, [flBotL, flBotR, botFR, botFL]);
    ctx.fillStyle = `rgba(${pal.vermilionLo}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.fill();

    // 梁体清晰黑框线
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.96 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.65;
    tracePoly(ctx, [topFL, topFR, botFR, botFL]);
    ctx.stroke();
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(flTopL[0], flTopL[1]);
    ctx.lineTo(flTopR[0], flTopR[1]);
    ctx.moveTo(flBotL[0], flBotL[1]);
    ctx.lineTo(flBotR[0], flBotR[1]);
    ctx.stroke();

    // 3d. 左侧真实「工」字钢端面截面
    const webIn = beamH * 0.28;
    const p1 = topFL;
    const p2 = topBL;
    const p3 = extrude(flTopL);
    const p4: Point2D = [
      p3[0] - (bdx * webIn) / beamH,
      p3[1] - (bdy * webIn) / beamH,
    ];
    const p6 = extrude(flBotL);
    const p5: Point2D = [
      p6[0] - (bdx * webIn) / beamH,
      p6[1] - (bdy * webIn) / beamH,
    ];
    const p7 = extrude(botFL);
    const p8 = botFL;
    const p9 = flBotL;
    const p10: Point2D = [
      p9[0] + (bdx * webIn) / beamH,
      p9[1] + (bdy * webIn) / beamH,
    ];
    const p12 = flTopL;
    const p11: Point2D = [
      p12[0] + (bdx * webIn) / beamH,
      p12[1] + (bdy * webIn) / beamH,
    ];
    tracePoly(ctx, [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12]);
    ctx.fillStyle = `rgba(${pal.subBeamFill}, ${(0.95 * alphaScale).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.96 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.45;
    ctx.stroke();

    // 红梁左/右顶面的吊索锚固铆钉座
    for (const pin of [pinBack, rightCablePin] as const) {
      ctx.fillStyle = `rgba(${pal.steel}, ${(0.95 * alphaScale).toFixed(3)})`;
      ctx.strokeStyle = `rgba(${pal.line}, ${(0.95 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(pin[0], pin[1], isMobile ? 3.2 : 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 4. 塔身中段 T 形厚黑钢夹板（稳稳咬合红梁交汇处）
    const [clampX, clampY] = pt(0.35, 0.25);
    ctx.save();
    ctx.translate(clampX, clampY + beamYOff * 0.4);
    ctx.rotate(beamTilt - Math.PI * 0.5);
    const ch = isMobile ? 36 : 56;
    const cw = isMobile ? 68 : 108;
    // 主立板
    tracePoly(ctx, [
      [-cw * 0.5, -ch * 0.5],
      [cw * 0.5, -ch * 0.5],
      [cw * 0.5, ch * 0.22],
      [cw * 0.14, ch * 0.22],
      [cw * 0.14, ch * 0.52],
      [-cw * 0.5, ch * 0.52],
    ]);
    ctx.fillStyle = `rgba(${pal.subBeamFill}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.95 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 亮顶面厚度边
    tracePoly(ctx, [
      [cw * 0.5, -ch * 0.5],
      [cw * 0.5 + 10, -ch * 0.5 - 6],
      [cw * 0.5 + 10, ch * 0.22 - 6],
      [cw * 0.5, ch * 0.22],
    ]);
    ctx.fillStyle = pal.collarFill;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 5. 上中段多层阶梯配重平台（含竖向吊杆 + 上方斜向支架）
    const [platX, platY] = pt(0.56, 0.96);
    const pOffY = -scrollShift * 0.1;
    // 垂直吊杆连接平台至红梁顶面
    const [hangLBaseX, hangLBaseY] = beamPt(beamRightLen * 0.36, -beamH * 0.5);
    const [hangRBaseX, hangRBaseY] = beamPt(beamRightLen * 0.62, -beamH * 0.5);
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.9 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(platX - 18, platY + pOffY + 12);
    ctx.lineTo(hangLBaseX, hangLBaseY);
    ctx.moveTo(platX + 12, platY + pOffY + 14);
    ctx.lineTo(hangRBaseX, hangRBaseY);
    ctx.stroke();

    ctx.save();
    ctx.translate(platX, platY + pOffY);
    ctx.rotate(beamTilt * 0.85);
    const pw1 = isMobile ? 64 : 102;
    const ph1 = isMobile ? 16 : 24;
    // 底层宽黑箱体
    ctx.fillStyle = `rgba(${pal.subBeamFill}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.95 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.45;
    ctx.fillRect(-pw1 * 0.5, -ph1 * 0.5, pw1, ph1);
    ctx.strokeRect(-pw1 * 0.5, -ph1 * 0.5, pw1, ph1);
    // 右侧明面折边
    tracePoly(ctx, [
      [pw1 * 0.5, -ph1 * 0.5],
      [pw1 * 0.5 + 14, -ph1 * 0.5 - 8],
      [pw1 * 0.5 + 14, ph1 * 0.5 - 8],
      [pw1 * 0.5, ph1 * 0.5],
    ]);
    ctx.fillStyle = pal.collarFill;
    ctx.fill();
    ctx.stroke();
    // 中层骨白/纸白平板
    ctx.fillStyle = pal.collarFill;
    ctx.fillRect(-pw1 * 0.44, -ph1 * 0.5 - 9, pw1 * 0.88, 9);
    ctx.strokeRect(-pw1 * 0.44, -ph1 * 0.5 - 9, pw1 * 0.88, 9);
    // 上层深灰钢块
    ctx.fillStyle = `rgba(${pal.steel}, ${(0.96 * alphaScale).toFixed(3)})`;
    ctx.fillRect(-pw1 * 0.34, -ph1 * 0.5 - 20, pw1 * 0.62, 11);
    ctx.strokeRect(-pw1 * 0.34, -ph1 * 0.5 - 20, pw1 * 0.62, 11);
    // 顶部斜向支架耳环
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.9 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-pw1 * 0.22, -ph1 * 0.5 - 20);
    ctx.lineTo(-pw1 * 0.14, -ph1 * 0.5 - 42);
    ctx.lineTo(pw1 * 0.18, -ph1 * 0.5 - 32);
    ctx.lineTo(pw1 * 0.1, -ph1 * 0.5 - 20);
    ctx.stroke();
    ctx.restore();

    // 6. 高悬厚框镂空等轴测立方体 + 悬浮立体朱红内芯（明显悬离红梁上方，与参考图一致！）
    const [cubeBaseX, cubeBaseY] = beamPt(-beamLeftLen * 0.42, -beamH * 0.5);
    const cubeCx = cubeBaseX - (isMobile ? 4 : 10);
    const cubeCy =
      cubeBaseY - (isMobile ? 76 : 124) - scrollShift * 0.14 + pulseShift * 0.3;
    const outerS = isMobile ? 32 : 50;
    const innerS = isMobile ? 14 : 21.5;
    const cubeRot = -0.06;
    const iso = (x: number, y: number, z: number, sz: number): Point2D => {
      const lx = (x - z) * sz * 0.866;
      const ly = (x + z) * sz * 0.48 - y * sz;
      const cr = Math.cos(cubeRot);
      const sr = Math.sin(cubeRot);
      return [cubeCx + lx * cr - ly * sr, cubeCy + lx * sr + ly * cr];
    };
    const v = {
      a: iso(-1, -1, -1, outerS),
      b: iso(1, -1, -1, outerS),
      c: iso(1, 1, -1, outerS),
      d: iso(-1, 1, -1, outerS),
      e: iso(-1, -1, 1, outerS),
      f: iso(1, -1, 1, outerS),
      g: iso(1, 1, 1, outerS),
      h: iso(-1, 1, 1, outerS),
    };

    const drawBevelStrut = (
      p: Point2D,
      q: Point2D,
      width: number,
      fill: string,
    ) => {
      ctx.lineCap = "round";
      ctx.strokeStyle = `rgba(${pal.line}, ${(0.96 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = width + 2.8;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
      ctx.stroke();

      ctx.strokeStyle = fill;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
      ctx.stroke();
    };

    // 后棱（深灰）
    for (const [p, q] of [
      [v.a, v.b],
      [v.a, v.d],
      [v.a, v.e],
    ] as const) {
      drawBevelStrut(
        p,
        q,
        isMobile ? 2.4 : 3.6,
        `rgba(${pal.subBeamFill}, 0.92)`,
      );
    }

    // 中心悬浮立体朱红内芯
    const cv = {
      b: iso(1, -1, -1, innerS),
      c: iso(1, 1, -1, innerS),
      d: iso(-1, 1, -1, innerS),
      e: iso(-1, -1, 1, innerS),
      f: iso(1, -1, 1, innerS),
      g: iso(1, 1, 1, innerS),
      h: iso(-1, 1, 1, innerS),
    };
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.92 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.4;

    tracePoly(ctx, [cv.c, cv.d, cv.h, cv.g]);
    ctx.fillStyle = `rgba(${pal.vermilionHi}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.fill();
    ctx.stroke();

    tracePoly(ctx, [cv.g, cv.h, cv.e, cv.f]);
    ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.fill();
    ctx.stroke();

    tracePoly(ctx, [cv.b, cv.c, cv.g, cv.f]);
    ctx.fillStyle = `rgba(${pal.vermilionLo}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.fill();
    ctx.stroke();

    // 前棱（厚实纸白/骨白方框，带圆润端点避免缺口）
    for (const [p, q] of [
      [v.b, v.c],
      [v.c, v.d],
      [v.e, v.f],
      [v.f, v.g],
      [v.g, v.h],
      [v.h, v.e],
      [v.b, v.f],
      [v.c, v.g],
      [v.d, v.h],
    ] as const) {
      drawBevelStrut(p, q, isMobile ? 3.8 : 5.4, pal.collarFill);
    }

    ctx.restore();
  };

  /* 塔尖双面明暗八面体广播节点（还原方案 B） */
  const drawBroadcastCollar = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    apexX: number,
    apexY: number,
    angle: number,
    isMobile: boolean,
    now: number,
    advance: boolean,
  ) => {
    const alphaScale = isMobile ? 0.72 : 1;
    const sway = advance ? Math.sin(now * 0.0007) * 0.08 : 0;
    const r = isMobile ? 10 : 14;
    ctx.save();
    ctx.translate(apexX, apexY);
    ctx.rotate(angle + Math.PI * 0.5 + sway);

    const top: Point2D = [0, -r * 1.25];
    const bot: Point2D = [0, r * 1.15];
    const left: Point2D = [-r, 0];
    const right: Point2D = [r, 0];
    const mid: Point2D = [0, r * 0.12];

    // 亮左面
    tracePoly(ctx, [top, left, mid]);
    ctx.fillStyle = pal.collarFill;
    ctx.fill();
    tracePoly(ctx, [bot, left, mid]);
    ctx.fillStyle = `rgba(${pal.steel}, ${(0.72 * alphaScale).toFixed(3)})`;
    ctx.fill();

    // 暗右面
    tracePoly(ctx, [top, right, mid]);
    ctx.fillStyle = `rgba(${pal.subBeamFill}, ${(0.95 * alphaScale).toFixed(3)})`;
    ctx.fill();
    tracePoly(ctx, [bot, right, mid]);
    ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.96 * alphaScale).toFixed(3)})`;
    ctx.fill();

    ctx.strokeStyle = `rgba(${pal.line}, ${(0.95 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    tracePoly(ctx, [top, right, bot, left]);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(top[0], top[1]);
    ctx.lineTo(bot[0], bot[1]);
    ctx.moveTo(left[0], left[1]);
    ctx.lineTo(mid[0], mid[1]);
    ctx.lineTo(right[0], right[1]);
    ctx.stroke();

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

    // 标尺主轨与上下端帽
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.42 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(rx - 4, topY);
    ctx.lineTo(rx + 12, topY);
    ctx.moveTo(rx - 4, botY);
    ctx.lineTo(rx + 12, botY);
    ctx.stroke();

    // 等距工程刻度（每 14px 一小格，每 4 格中刻度，每 8 格主刻度）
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

    // 纯滚动联动赤红游标（顶部 0% → 底部 100%）
    const cy = topY + scroll * spanY;
    ctx.strokeStyle = `rgba(${pal.vermilion}, ${(0.9 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(rx - 5, cy);
    ctx.lineTo(rx + 16, cy);
    ctx.stroke();

    // 左侧小方标 + 右侧赤红三角游标指针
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
    const { isMobile, angle, apexX, apexY } = getTatlinTrussGeometry(w, h);
    const bOx = apexX + inv * 105;
    const bOy = apexY + inv * 85;

    drawFuturistBroadcast(ctx, pal, w, h, bOx, bOy, now, advance, ease);
    drawTatlinTruss(ctx, pal, w, h, ease);
    drawProunSlabs(ctx, pal, w, h, now, smoothedScroll, ease);
    drawBroadcastCollar(ctx, pal, bOx, bOy, angle, isMobile, now, advance);
    drawMinimalFrame(ctx, pal, w, h);
    drawLeftVernierRuler(ctx, pal, w, h, smoothedScroll, ease);
  };

  return { resize, render };
}
