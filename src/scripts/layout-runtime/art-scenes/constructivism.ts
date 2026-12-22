import type { SceneRenderer } from "./types";

type Point2D = readonly [number, number];

type ConstructPalette = {
  vermilion: string;
  line: string;
  steel: string;
  shadow: string;
  shadowAlpha: number;
  slabShadowAlpha: number;
  cubeFill: string;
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
};

// 构成主义 A0（塔特林建筑极简版，支持炭灰夜版 / 骨白海报昼版无缝切换）：
// 原版直斜双弦塔特林钢塔 + 3 块硬边投影 Proun 几何体
// + 未来主义塔尖旋转广播节点（1 道极淡红楔 + 5 条放射力线 + 5 道断续无线电波弧，移动端 3）
// + 左侧 135° 机械分度盘与滚动联动赤红指针 + 极简外框与四角套印标
// 零发光、零位图、纯构成主义四色
const NIGHT_PALETTE: ConstructPalette = {
  vermilion: "232, 54, 37", // #E83625
  line: "239, 229, 208", // #EFE5D0 骨白排线
  steel: "108, 118, 132", // #6C7684 钢灰桁架
  shadow: "8, 7, 7",
  shadowAlpha: 0.7,
  slabShadowAlpha: 0.88,
  cubeFill: "rgba(28, 30, 34, 0.96)",
  collarFill: "rgba(18, 16, 16, 0.96)",
  subBeamFill: "239, 229, 208",
  subBeamStroke: "232, 54, 37",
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
  line: "21, 19, 19", // #151313 炭墨排线
  steel: "74, 83, 96", // #4A5360 深钢灰桁架
  shadow: "21, 19, 19",
  shadowAlpha: 0.22,
  slabShadowAlpha: 0.26,
  cubeFill: "rgba(245, 237, 224, 0.98)",
  collarFill: "rgba(245, 237, 224, 0.98)",
  subBeamFill: "21, 19, 19",
  subBeamStroke: "200, 40, 28",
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

const MONO_FONT =
  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace';

const ASSEMBLY_DURATION_MS = 1200;

const PROTRACTOR_START_DEG = 112;
const PROTRACTOR_END_DEG = 247; // 135° 满量程滚动联动进度仪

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
  const baseHalfW = isMobile ? 34 : 52;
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

  /* 左侧 135° 非闭合机械分度盘（纯滚动联动 0° → 135° 满量程） */
  const drawLeftProtractor = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    scroll: number,
    ease: number,
  ) => {
    const isMobile = w < 768;
    const cx = isMobile ? w * 0.42 : w * 0.25;
    const cy = isMobile ? h * 0.56 : h * 0.47;
    const pR = isMobile ? Math.min(w, h) * 0.34 : h * 0.3;
    const alphaMul = isMobile ? 0.58 : 0.95;
    const inv = 1 - ease;

    ctx.save();
    ctx.translate(cx - inv * 60, cy);

    ctx.strokeStyle = `rgba(${pal.line}, ${(0.26 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      pR,
      (PROTRACTOR_START_DEG * Math.PI) / 180,
      (PROTRACTOR_END_DEG * Math.PI) / 180,
    );
    ctx.stroke();

    ctx.strokeStyle = `rgba(${pal.steel}, ${(0.26 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      pR + 11,
      ((PROTRACTOR_START_DEG + 4) * Math.PI) / 180,
      ((PROTRACTOR_END_DEG - 4) * Math.PI) / 180,
    );
    ctx.stroke();

    ctx.font = `600 8.5px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const span = PROTRACTOR_END_DEG - PROTRACTOR_START_DEG;
    for (let rel = 0; rel <= span; rel += 5) {
      const ang = ((PROTRACTOR_START_DEG + rel) * Math.PI) / 180;
      const major = rel % 15 === 0;
      const tLen = major ? 12 : 5.5;
      const accent = rel === 45 || rel === 90;
      ctx.strokeStyle = accent
        ? `rgba(${pal.vermilion}, ${(0.88 * alphaMul).toFixed(3)})`
        : major
          ? `rgba(${pal.line}, ${(0.46 * alphaMul).toFixed(3)})`
          : `rgba(${pal.line}, ${(0.2 * alphaMul).toFixed(3)})`;
      ctx.lineWidth = major ? 1.2 : 0.8;
      ctx.beginPath();
      ctx.moveTo(
        Math.cos(ang) * (pR - tLen * 0.35),
        Math.sin(ang) * (pR - tLen * 0.35),
      );
      ctx.lineTo(Math.cos(ang) * (pR + tLen), Math.sin(ang) * (pR + tLen));
      ctx.stroke();

      if (!isMobile && rel > 0 && rel % 30 === 0 && rel <= 90) {
        ctx.fillStyle = `rgba(${pal.line}, ${(0.48 * alphaMul).toFixed(3)})`;
        ctx.fillText(
          `${rel}°`,
          Math.cos(ang) * (pR + 24),
          Math.sin(ang) * (pR + 24),
        );
      }
    }

    // 纯滚动联动赤红三角指针（页面顶部 0° → 底部 135°）
    const ptrDeg = PROTRACTOR_START_DEG + scroll * span;
    ctx.rotate((ptrDeg * Math.PI) / 180);
    ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.95 * alphaMul).toFixed(3)})`;
    tracePoly(ctx, [
      [pR - 1, 0],
      [pR - 13, -5],
      [pR - 13, 5],
    ]);
    ctx.fill();

    ctx.restore();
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

  /* 原版直斜双弦塔特林钢塔 */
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

    ctx.strokeStyle = `rgba(${pal.shadow}, ${(pal.shadowAlpha * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 4;
    const [sb0x, sb0y] = pt(0, -1);
    const [st0x, st0y] = pt(1, -1);
    ctx.beginPath();
    ctx.moveTo(sb0x + 8, sb0y + 8);
    ctx.lineTo(st0x + 8, st0y + 8);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${pal.steel}, ${(0.82 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 2.6;
    for (const side of [-1, 1]) {
      const [p0x, p0y] = pt(0, side);
      const [p1x, p1y] = pt(1, side);
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.lineTo(p1x, p1y);
      ctx.stroke();
    }

    ctx.strokeStyle = `rgba(${pal.line}, ${(0.34 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx0, by0);
    ctx.lineTo(tx0, ty0);
    ctx.stroke();

    const bays = 10;
    for (let i = 0; i < bays; i++) {
      const t0 = i / bays;
      const t1 = (i + 1) / bays;
      const [l0x, l0y] = pt(t0, -1);
      const [r0x, r0y] = pt(t0, 1);
      const [l1x, l1y] = pt(t1, -1);
      const [r1x, r1y] = pt(t1, 1);

      ctx.strokeStyle = `rgba(${pal.steel}, ${(0.58 * alphaScale).toFixed(3)})`;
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
          ? `rgba(${pal.vermilion}, ${(0.92 * alphaScale).toFixed(3)})`
          : `rgba(${pal.line}, ${(0.58 * alphaScale).toFixed(3)})`;
        const r = useRed ? 2.4 : 1.7;
        ctx.fillRect(l0x - r, l0y - r, r * 2, r * 2);
        ctx.fillRect(r0x - r, r0y - r, r * 2, r * 2);
      }
    }

    ctx.restore();
  };

  /* 咬合塔特林钢塔的 3 块硬边投影 Proun 几何体 */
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

    const slab = (
      cx: number,
      cy: number,
      sw: number,
      sh: number,
      rot: number,
      fill: string,
      stroke: string,
      shadowOff: number,
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.fillStyle = `rgba(${pal.shadow}, ${pal.slabShadowAlpha})`;
      ctx.fillRect(-sw * 0.5 + shadowOff, -sh * 0.5 + shadowOff, sw, sh);
      ctx.fillStyle = fill;
      ctx.fillRect(-sw * 0.5, -sh * 0.5, sw, sh);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-sw * 0.5, -sh * 0.5, sw, sh);
      ctx.restore();
    };

    ctx.save();
    ctx.translate(trussOffX, trussOffY);

    // 1. 信号红悬臂巨梁
    const [bCx, bCy] = pt(0.43, 0.35);
    slab(
      bCx + pulseShift * 0.45 - scrollShift * 0.35,
      bCy + scrollShift * 0.28,
      isMobile ? 128 : 216,
      isMobile ? 22 : 30,
      angle + Math.PI * 0.5,
      `rgba(${pal.vermilion}, ${isMobile ? 0.52 : 0.94})`,
      `rgba(${pal.line}, ${isMobile ? 0.56 : 0.88})`,
      8,
    );

    // 2. 夜版骨白 / 昼版炭墨轴测副梁
    const [wCx, wCy] = pt(0.165, -0.45);
    slab(
      wCx - pulseShift * 0.35 + scrollShift * 0.28,
      wCy - scrollShift * 0.22,
      isMobile ? 96 : 168,
      isMobile ? 16 : 22,
      angle + Math.PI * 0.5,
      `rgba(${pal.subBeamFill}, ${isMobile ? 0.42 : 0.9})`,
      `rgba(${pal.subBeamStroke}, ${isMobile ? 0.52 : 0.92})`,
      6,
    );

    // 3. 工业方体 + 信号红内芯
    const [gCx, gCy] = pt(0.693, 0.22);
    const gShiftY = pulseShift * 0.3 + scrollShift * 0.2;
    slab(
      gCx,
      gCy + gShiftY,
      isMobile ? 44 : 64,
      isMobile ? 44 : 64,
      0.18,
      pal.cubeFill,
      `rgba(${pal.line}, 0.82)`,
      7,
    );
    ctx.save();
    ctx.translate(gCx, gCy + gShiftY);
    ctx.rotate(0.18);
    ctx.fillStyle = `rgba(${pal.vermilion}, 0.96)`;
    const core = isMobile ? 14 : 18;
    ctx.fillRect(-core * 0.5, -core * 0.5, core, core);
    ctx.restore();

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

    drawLeftProtractor(ctx, pal, w, h, smoothedScroll, ease);
    drawFuturistBroadcast(ctx, pal, w, h, bOx, bOy, now, advance, ease);
    drawTatlinTruss(ctx, pal, w, h, ease);
    drawProunSlabs(ctx, pal, w, h, now, smoothedScroll, ease);
    drawBroadcastCollar(ctx, pal, bOx, bOy, angle, isMobile, now, advance);
    drawMinimalFrame(ctx, pal, w, h);
  };

  return { resize, render };
}
