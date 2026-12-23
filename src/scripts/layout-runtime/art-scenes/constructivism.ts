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

// 构成主义 A0（立体双弦 Proun 发射塔版，支持炭灰夜版 / 骨白海报昼版无缝切换）：
// 前后双层立体钢塔 + 2 根收边张力拉索 + 阶梯配重板 + 倒角工字钢红梁 + 镂空线框红芯立方体
// + 未来主义塔尖旋转广播节点（1 道极淡红楔 + 5 条放射力线 + 5 道断续无线电波弧，移动端 3）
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
  const bx0 = w * 0.96;
  const by0 = h * 1.02;
  const tx0 = w * (isMobile ? 0.78 : 0.8);
  const ty0 = h * 0.04;
  const dx = tx0 - bx0;
  const dy = ty0 - by0;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const baseHalfW = isMobile ? 36 : 58;
  const topHalfW = isMobile ? 16 : 24;
  const pt = (t: number, side: number): Point2D => {
    const half = baseHalfW + (topHalfW - baseHalfW) * t;
    return [bx0 + dx * t + nx * half * side, by0 + dy * t + ny * half * side];
  };
  const angle = Math.atan2(uy, ux);
  const apexT = (by0 - h * 0.09) / (by0 - ty0);
  const [apexX, apexY] = pt(apexT, 0);
  return {
    isMobile,
    bx0,
    by0,
    tx0,
    ty0,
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

  /* 立体双弦钢塔（前主框架 + 偏移后桁架 + 2 根收边张力拉索） */
  const drawTatlinTruss = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    ease: number,
  ) => {
    const { isMobile, bx0, by0, tx0, ty0, pt } = getTatlinTrussGeometry(w, h);
    const alphaScale = isMobile ? 0.56 : 1;
    const inv = 1 - ease;
    const trussOffX = inv * 105;
    const trussOffY = inv * 85;
    const depthX = isMobile ? 10 : 16;
    const depthY = isMobile ? 6 : 10;
    const bays = 10;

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

    // 2 根收边张力拉索（稳固锚向底部与右侧边缘，不侵入正文区）
    const [stL1x, stL1y] = pt(0.84, -1);
    const [stR1x, stR1y] = pt(0.76, 1);
    ctx.strokeStyle = `rgba(${pal.line}, ${(pal.stayAlpha * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(stL1x, stL1y);
    ctx.lineTo(bx0 - (isMobile ? 140 : 245), h + 10);
    ctx.moveTo(stR1x, stR1y);
    ctx.lineTo(w + 10, h * 0.72);
    ctx.stroke();

    // 后层立体桁架双弦（浅钢灰建立空间纵深）
    ctx.strokeStyle = `rgba(${pal.steel}, ${(0.34 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = isMobile ? 1.3 : 1.8;
    for (const side of [-1, 1]) {
      const [p0x, p0y] = pt(0, side);
      const [p1x, p1y] = pt(1, side);
      ctx.beginPath();
      ctx.moveTo(p0x + depthX, p0y + depthY);
      ctx.lineTo(p1x + depthX, p1y + depthY);
      ctx.stroke();
    }

    for (let i = 0; i < bays; i++) {
      const t0 = i / bays;
      const t1 = (i + 1) / bays;
      const [l0x, l0y] = pt(t0, -1);
      const [r0x, r0y] = pt(t0, 1);
      const [l1x, l1y] = pt(t1, -1);

      ctx.strokeStyle = `rgba(${pal.steel}, ${(0.26 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(l0x, l0y);
      ctx.lineTo(l0x + depthX, l0y + depthY);
      ctx.moveTo(r0x, r0y);
      ctx.lineTo(r0x + depthX, r0y + depthY);
      ctx.stroke();

      ctx.strokeStyle = `rgba(${pal.steel}, ${(0.2 * alphaScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(r0x + depthX, r0y + depthY);
      ctx.lineTo(l1x + depthX, l1y + depthY);
      ctx.stroke();
    }

    // 前层主钢架双弦
    ctx.strokeStyle = `rgba(${pal.steel}, ${(0.88 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = isMobile ? 2.1 : 2.6;
    for (const side of [-1, 1]) {
      const [p0x, p0y] = pt(0, side);
      const [p1x, p1y] = pt(1, side);
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.lineTo(p1x, p1y);
      ctx.stroke();
    }

    ctx.strokeStyle = `rgba(${pal.line}, ${(0.3 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx0, by0);
    ctx.lineTo(tx0, ty0);
    ctx.stroke();

    for (let i = 0; i < bays; i++) {
      const t0 = i / bays;
      const t1 = (i + 1) / bays;
      const [l0x, l0y] = pt(t0, -1);
      const [r0x, r0y] = pt(t0, 1);
      const [l1x, l1y] = pt(t1, -1);
      const [r1x, r1y] = pt(t1, 1);

      ctx.strokeStyle = `rgba(${pal.steel}, ${(0.62 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(l0x, l0y);
      ctx.lineTo(r0x, r0y);
      ctx.moveTo(l0x, l0y);
      ctx.lineTo(r1x, r1y);
      ctx.moveTo(r0x, r0y);
      ctx.lineTo(l1x, l1y);
      ctx.stroke();

      if (i > 0) {
        const useRed = i % 3 === 0;
        ctx.fillStyle = useRed
          ? `rgba(${pal.vermilion}, ${(0.95 * alphaScale).toFixed(3)})`
          : `rgba(${pal.line}, ${(0.68 * alphaScale).toFixed(3)})`;
        const r = useRed ? 2.8 : 1.8;
        ctx.fillRect(l0x - r, l0y - r, r * 2, r * 2);
        ctx.fillRect(r0x - r, r0y - r, r * 2, r * 2);
      }
    }

    ctx.restore();
  };

  /* 咬合钢塔的 3 组立体 Proun 构件：阶梯配重板 + 倒角工字钢红梁 + 镂空红芯立方体 */
  const drawProunSlabs = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    now: number,
    scroll: number,
    ease: number,
  ) => {
    const { isMobile, angle, pt } = getTatlinTrussGeometry(w, h);
    const inv = 1 - ease;
    const trussOffX = inv * 105;
    const trussOffY = inv * 85;
    const scrollShift = (scroll - 0.5) * (isMobile ? 14 : 26);
    const pulseShift = mechEase(now * 0.00044) * 12;
    const alphaScale = isMobile ? 0.65 : 1;

    ctx.save();
    ctx.translate(trussOffX, trussOffY);

    // 1. 底部阶梯配重板
    const [wCx, wCy] = pt(0.165, -0.34);
    ctx.save();
    ctx.translate(
      wCx - pulseShift * 0.35 + scrollShift * 0.28,
      wCy - scrollShift * 0.22,
    );
    ctx.rotate(angle + Math.PI * 0.5);
    const sw = isMobile ? 108 : 166;
    const sh = isMobile ? 16 : 22;
    ctx.fillStyle = `rgba(${pal.shadow}, ${(pal.slabShadowAlpha * alphaScale).toFixed(3)})`;
    ctx.fillRect(-sw * 0.5 + 6, -sh * 0.5 + 6, sw, sh);
    ctx.fillStyle = `rgba(${pal.subBeamFill}, ${(0.95 * alphaScale).toFixed(3)})`;
    ctx.fillRect(-sw * 0.5, -sh * 0.5, sw, sh);
    ctx.strokeStyle = `rgba(${pal.subBeamStroke}, ${(0.92 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(-sw * 0.5, -sh * 0.5, sw, sh);
    // 上阶钢灰配重块
    const stepW = isMobile ? 58 : 90;
    const stepH = isMobile ? 6 : 8;
    ctx.fillStyle = `rgba(${pal.steel}, ${(0.9 * alphaScale).toFixed(3)})`;
    ctx.fillRect(
      -sw * 0.5 + (isMobile ? 12 : 20),
      -sh * 0.5 - stepH,
      stepW,
      stepH,
    );
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.78 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(
      -sw * 0.5 + (isMobile ? 12 : 20),
      -sh * 0.5 - stepH,
      stepW,
      stepH,
    );
    ctx.restore();

    // 2. 倒角工字钢朱红悬臂巨梁
    const [bCx, bCy] = pt(0.42, 0.25);
    ctx.save();
    ctx.translate(
      bCx + pulseShift * 0.45 - scrollShift * 0.35,
      bCy + scrollShift * 0.28,
    );
    ctx.rotate(angle + Math.PI * 0.5);
    const halfLen = isMobile ? 72 : 114;
    const bh = isMobile ? 22 : 30;
    const flange = Math.round(bh * 0.24);
    const bdx = isMobile ? 8 : 12;
    const bdy = isMobile ? 5 : 7;

    ctx.fillStyle = `rgba(${pal.shadow}, ${(pal.slabShadowAlpha * alphaScale).toFixed(3)})`;
    ctx.fillRect(-halfLen + 9, -bh * 0.5 + 9, halfLen * 2, bh);

    // 顶面受光斜边
    ctx.fillStyle = `rgba(${pal.vermilionHi}, ${(0.95 * alphaScale).toFixed(3)})`;
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.85 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.3;
    tracePoly(ctx, [
      [-halfLen, -bh * 0.5],
      [halfLen, -bh * 0.5],
      [halfLen + bdx, -bh * 0.5 - bdy],
      [-halfLen + bdx, -bh * 0.5 - bdy],
    ]);
    ctx.fill();
    ctx.stroke();

    // 右侧暗面端盖
    ctx.fillStyle = `rgba(${pal.vermilionLo}, ${(0.96 * alphaScale).toFixed(3)})`;
    tracePoly(ctx, [
      [halfLen, -bh * 0.5],
      [halfLen + bdx, -bh * 0.5 - bdy],
      [halfLen + bdx, bh * 0.5 - bdy],
      [halfLen, bh * 0.5],
    ]);
    ctx.fill();
    ctx.stroke();

    // 正面腹板 + 上下翼缘
    ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.96 * alphaScale).toFixed(3)})`;
    ctx.fillRect(-halfLen, -bh * 0.5, halfLen * 2, bh);
    ctx.fillStyle = `rgba(${pal.vermilionHi}, ${(0.94 * alphaScale).toFixed(3)})`;
    ctx.fillRect(-halfLen, -bh * 0.5, halfLen * 2, flange);
    ctx.fillStyle = `rgba(${pal.vermilionLo}, ${(0.94 * alphaScale).toFixed(3)})`;
    ctx.fillRect(-halfLen, bh * 0.5 - flange, halfLen * 2, flange);

    ctx.strokeStyle = `rgba(${pal.line}, ${(0.88 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-halfLen, -bh * 0.5, halfLen * 2, bh);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-halfLen, -bh * 0.5 + flange);
    ctx.lineTo(halfLen, -bh * 0.5 + flange);
    ctx.moveTo(-halfLen, bh * 0.5 - flange);
    ctx.lineTo(halfLen, bh * 0.5 - flange);
    ctx.stroke();

    // 两端竖向铆接加强筋
    ctx.fillStyle = `rgba(${pal.line}, ${(0.65 * alphaScale).toFixed(3)})`;
    const ribH = bh - flange * 2 - 6;
    if (ribH > 2) {
      ctx.fillRect(-halfLen + 5, -bh * 0.5 + flange + 3, 3.5, ribH);
      ctx.fillRect(halfLen - 8.5, -bh * 0.5 + flange + 3, 3.5, ribH);
    }
    ctx.restore();

    // 3. 镂空等轴测线框立方体 + 悬浮立体朱红内芯
    const [gCx, gCy] = pt(0.69, 0.22);
    const cubeY = gCy + pulseShift * 0.3 + scrollShift * 0.2;
    const outerS = isMobile ? 25 : 36;
    const innerS = isMobile ? 10.5 : 15;
    const iso = (x: number, y: number, z: number, sz: number): Point2D => [
      gCx + (x - z) * sz * 0.866,
      cubeY + (x + z) * sz * 0.5 - y * sz,
    ];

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

    // 背棱虚线
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.3 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (const [p, q] of [
      [v.a, v.b],
      [v.a, v.d],
      [v.a, v.e],
    ] as const) {
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 内部悬浮立体红芯
    const cv = {
      b: iso(1, -1, -1, innerS),
      c: iso(1, 1, -1, innerS),
      d: iso(-1, 1, -1, innerS),
      e: iso(-1, -1, 1, innerS),
      f: iso(1, -1, 1, innerS),
      g: iso(1, 1, 1, innerS),
      h: iso(-1, 1, 1, innerS),
    };
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.82 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    tracePoly(ctx, [cv.c, cv.d, cv.h, cv.g]);
    ctx.fillStyle = `rgba(${pal.vermilionHi}, ${(0.96 * alphaScale).toFixed(3)})`;
    ctx.fill();
    ctx.stroke();
    tracePoly(ctx, [cv.g, cv.h, cv.e, cv.f]);
    ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.96 * alphaScale).toFixed(3)})`;
    ctx.fill();
    ctx.stroke();
    tracePoly(ctx, [cv.b, cv.c, cv.g, cv.f]);
    ctx.fillStyle = `rgba(${pal.vermilionLo}, ${(0.96 * alphaScale).toFixed(3)})`;
    ctx.fill();
    ctx.stroke();

    // 外棱实线
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.88 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.65;
    ctx.beginPath();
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
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
    }
    ctx.stroke();

    ctx.restore();
  };

  /* 钢塔中轴与顶部水平线交汇处的旋转红芯方框广播节点 */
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
    const spin = advance ? now * 0.00055 : 0;
    ctx.save();
    ctx.translate(apexX, apexY);
    ctx.rotate(angle + Math.PI * 0.5 + spin);
    ctx.fillStyle = pal.collarFill;
    ctx.fillRect(-9, -9, 18, 18);
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.88 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-9, -9, 18, 18);
    ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.fillRect(-3.5, -3.5, 7, 7);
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
