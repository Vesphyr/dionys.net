import type { SceneRenderer } from "./types";

type Point2D = readonly [number, number];

// 构成主义 A0（塔特林建筑极简版，每次换页重播 1.2s 机械组装入场）：
// 原版直斜双弦塔特林钢塔 + 3 块硬边投影 Proun 几何体
// + 未来主义塔尖旋转广播节点（1 道淡暗红光楔 + 5 条放射力线 + 5 道断续无线电波弧，移动端 3）
// + 左侧 135° 三环机械分度盘与精密游标步进指针 + 极简外框与四角套印标
// 零发光、零位图、纯构成主义四色（炭黑 / 钢灰 / 骨白 / 信号红）
const VERMILION = "232, 54, 37"; // #E83625
const BONE = "239, 229, 208"; // #EFE5D0
const STEEL = "108, 118, 132"; // #6C7684
const SHADOW = "8, 7, 7";

const MONO_FONT =
  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace';

const ASSEMBLY_DURATION_MS = 1200;

const PROTRACTOR_START_DEG = 112;
const PROTRACTOR_END_DEG = 247; // 135°
const PROTRACTOR_STEPS = [0, 6, 12, 6, 0, -6] as const;
const STEP_PERIOD_MS = 3600;
const STEP_TRANSITION_MS = 320;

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

  /* 左侧 135° 三环精密机械分度盘与游标步进指针 */
  const drawLeftProtractor = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    scroll: number,
    ease: number,
    advance: boolean,
  ) => {
    const isMobile = w < 768;
    const cx = isMobile ? w * 0.42 : w * 0.25;
    const cy = isMobile ? h * 0.56 : h * 0.47;
    const pR = isMobile ? Math.min(w, h) * 0.34 : h * 0.3;
    const alphaMul = isMobile ? 0.58 : 0.96;
    const inv = 1 - ease;
    const degToRad = Math.PI / 180;
    const startRad = PROTRACTOR_START_DEG * degToRad;
    const endRad = PROTRACTOR_END_DEG * degToRad;

    ctx.save();
    ctx.translate(cx - inv * 60, cy);

    // 1. 内环钢灰虚线基准轨（营造仪器景深）
    ctx.strokeStyle = `rgba(${STEEL}, ${(0.28 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      pR - 15,
      (PROTRACTOR_START_DEG + 3) * degToRad,
      (PROTRACTOR_END_DEG - 3) * degToRad,
    );
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. 信号红工作扇区警示带（40°–70° 相对区段，低饱和度克制点缀）
    ctx.strokeStyle = `rgba(${VERMILION}, ${(0.52 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      pR - 5.5,
      (PROTRACTOR_START_DEG + 40) * degToRad,
      (PROTRACTOR_START_DEG + 70) * degToRad,
    );
    ctx.stroke();

    // 3. 骨白主分度弧
    ctx.strokeStyle = `rgba(${BONE}, ${(0.34 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(0, 0, pR, startRad, endRad);
    ctx.stroke();

    // 4. 外环钢灰导轨 + 两端收口挡块
    ctx.strokeStyle = `rgba(${STEEL}, ${(0.3 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      pR + 12,
      (PROTRACTOR_START_DEG + 1.5) * degToRad,
      (PROTRACTOR_END_DEG - 1.5) * degToRad,
    );
    ctx.stroke();

    for (const boundDeg of [PROTRACTOR_START_DEG, PROTRACTOR_END_DEG]) {
      const ba = boundDeg * degToRad;
      ctx.strokeStyle = `rgba(${BONE}, ${(0.52 * alphaMul).toFixed(3)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ba) * (pR - 17), Math.sin(ba) * (pR - 17));
      ctx.lineTo(Math.cos(ba) * (pR + 15), Math.sin(ba) * (pR + 15));
      ctx.stroke();
    }

    // 5. 分级精密刻度（每 5° 细刻 / 每 15° 主刻 / 45° 与 90° 信号红强调刻+方点）
    ctx.font = `600 8.5px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const span = PROTRACTOR_END_DEG - PROTRACTOR_START_DEG;
    for (let rel = 0; rel <= span; rel += 5) {
      const ang = (PROTRACTOR_START_DEG + rel) * degToRad;
      const major = rel % 15 === 0;
      const halfStep = rel % 5 === 0 && !major;
      const accent = rel === 45 || rel === 90;
      const innerR = accent ? pR - 8 : major ? pR - 5 : pR - 2.5;
      const outerR = accent
        ? pR + 14
        : major
          ? pR + 10.5
          : pR + (halfStep ? 4.5 : 3);

      ctx.strokeStyle = accent
        ? `rgba(${VERMILION}, ${(0.9 * alphaMul).toFixed(3)})`
        : major
          ? `rgba(${BONE}, ${(0.5 * alphaMul).toFixed(3)})`
          : `rgba(${BONE}, ${(0.2 * alphaMul).toFixed(3)})`;
      ctx.lineWidth = accent ? 1.5 : major ? 1.15 : 0.75;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * innerR, Math.sin(ang) * innerR);
      ctx.lineTo(Math.cos(ang) * outerR, Math.sin(ang) * outerR);
      ctx.stroke();

      if (accent && !isMobile) {
        const dotR = pR + 17.5;
        ctx.fillStyle = `rgba(${VERMILION}, ${(0.92 * alphaMul).toFixed(3)})`;
        ctx.fillRect(
          Math.cos(ang) * dotR - 1.6,
          Math.sin(ang) * dotR - 1.6,
          3.2,
          3.2,
        );
      }

      if (!isMobile && rel > 0 && rel % 30 === 0 && rel <= 90) {
        ctx.fillStyle =
          rel === 90
            ? `rgba(${VERMILION}, ${(0.78 * alphaMul).toFixed(3)})`
            : `rgba(${BONE}, ${(0.48 * alphaMul).toFixed(3)})`;
        ctx.fillText(
          `${rel}°`,
          Math.cos(ang) * (pR + 28),
          Math.sin(ang) * (pR + 28),
        );
      }
    }

    // 6. 精密游标步进指针（机械卡榫回弹节奏 + 指针尾臂 + 外轨游标刻度 + 方芯节点）
    let notchDeg = 0;
    if (advance) {
      const stepIdx = Math.floor(now / STEP_PERIOD_MS);
      const t = Math.min(1, (now % STEP_PERIOD_MS) / STEP_TRANSITION_MS);
      // 极轻微的机械卡位过冲回弹（无浮夸弹性）
      const c1 = 1.15;
      const c3 = c1 + 1;
      const detent = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      const fromDeg = PROTRACTOR_STEPS[stepIdx % PROTRACTOR_STEPS.length];
      const toDeg = PROTRACTOR_STEPS[(stepIdx + 1) % PROTRACTOR_STEPS.length];
      notchDeg = fromDeg + (toDeg - fromDeg) * detent;
    }
    const ptrDeg = PROTRACTOR_START_DEG + 52 + notchDeg + scroll * 22;
    ctx.rotate(ptrDeg * degToRad);

    // 径向指针尾臂（连接内基准轨与主刻度）
    ctx.strokeStyle = `rgba(${BONE}, ${(0.72 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(pR - 34, 0);
    ctx.lineTo(pR - 14, 0);
    ctx.stroke();

    // 游标小方芯节点（呼应右侧塔尖旋转红芯方框）
    ctx.fillStyle = "rgba(18, 16, 16, 0.96)";
    ctx.fillRect(pR - 23.5, -3.5, 7, 7);
    ctx.strokeStyle = `rgba(${BONE}, ${(0.78 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(pR - 23.5, -3.5, 7, 7);
    ctx.fillStyle = `rgba(${VERMILION}, ${(0.95 * alphaMul).toFixed(3)})`;
    ctx.fillRect(pR - 21.5, -1.5, 3, 3);

    // 锐利信号红指示三角头（带硬边偏移暗影）
    ctx.fillStyle = `rgba(${SHADOW}, ${(0.65 * alphaMul).toFixed(3)})`;
    tracePoly(ctx, [
      [pR + 1, 1.5],
      [pR - 13, -4],
      [pR - 13, 6.5],
    ]);
    ctx.fill();

    ctx.fillStyle = `rgba(${VERMILION}, ${(0.98 * alphaMul).toFixed(3)})`;
    tracePoly(ctx, [
      [pR - 0.5, 0],
      [pR - 14.5, -5.2],
      [pR - 14.5, 5.2],
    ]);
    ctx.fill();

    // 指针尾端骨白细槽口（提升仪器机械精度）
    ctx.strokeStyle = `rgba(${BONE}, ${(0.82 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(pR - 13, 0);
    ctx.lineTo(pR - 7.5, 0);
    ctx.stroke();

    // 外轨同步游标短划（骑跨在外环钢轨上）
    ctx.strokeStyle = `rgba(${VERMILION}, ${(0.92 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pR + 2, 0);
    ctx.lineTo(pR + 14.5, 0);
    ctx.stroke();

    // 外侧细游标夹弧（±3.5°）
    ctx.strokeStyle = `rgba(${BONE}, ${(0.42 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, pR + 12, -3.5 * degToRad, 3.5 * degToRad);
    ctx.stroke();

    ctx.restore();
  };

  /* 未来主义塔尖广播（1 道极淡暗红光楔 + 5 条透视放射力线 + 5 道断续无线电波弧，移动端 3） */
  const drawFuturistBroadcast = (
    ctx: CanvasRenderingContext2D,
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

    // 1 道极淡暗红速度光楔（+y 向下，144°..154° 扇向左中主舞台）
    const rLen0 = Math.hypot(w, h) * 1.15;
    ctx.fillStyle = `rgba(${VERMILION}, ${(isMobile ? 0.032 : 0.055) * ease})`;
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

    // 5 条透视放射力线（移动端 3 条）
    const rays = isMobile ? [134, 152, 170] : [128, 140, 152, 164, 176];
    for (let idx = 0; idx < rays.length; idx++) {
      const rad = (rays[idx] * Math.PI) / 180;
      const isRed = idx % 2 === 0;
      ctx.strokeStyle = isRed
        ? `rgba(${VERMILION}, ${(0.24 * alphaScale).toFixed(3)})`
        : `rgba(${BONE}, ${(0.12 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = isRed ? 1.25 : 0.85;
      if (!isRed && idx === 3) ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(rad) * 28, oy + Math.sin(rad) * 28);
      ctx.lineTo(ox + Math.cos(rad) * rLen0, oy + Math.sin(rad) * rLen0);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 5 道无缝向外扩散的信号红 / 骨白断续无线电波弧（移动端 3 道，带短刻线）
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
        : Math.max(0.14, 0.28 - normIdx * 0.025);
      const finalAlpha = baseAlpha * env * alphaScale;

      const parity = ((waveId % 3) + 3) % 3;
      const aStart = (118 + (isCrimson ? 0 : 5)) * (Math.PI / 180);
      const aEnd = (182 - parity * 4) * (Math.PI / 180);

      ctx.strokeStyle = isCrimson
        ? `rgba(${VERMILION}, ${finalAlpha.toFixed(3)})`
        : `rgba(${BONE}, ${finalAlpha.toFixed(3)})`;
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

  /* 原版直斜双弦塔特林钢塔（含首屏与换页机械组装，已移除跨屏弹射红线） */
  const drawTatlinTruss = (
    ctx: CanvasRenderingContext2D,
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

    // 组装过程导向虚线轨迹（锁定后自动消失）
    if (inv > 0.01) {
      ctx.save();
      ctx.strokeStyle = `rgba(${VERMILION}, ${(0.42 * inv).toFixed(3)})`;
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(bx0, by0);
      ctx.lineTo(tx0, ty0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 原版直斜双弦钢桁架
    ctx.translate(trussOffX, trussOffY);

    ctx.strokeStyle = `rgba(${SHADOW}, ${(0.7 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 4;
    const [sb0x, sb0y] = pt(0, -1);
    const [st0x, st0y] = pt(1, -1);
    ctx.beginPath();
    ctx.moveTo(sb0x + 8, sb0y + 8);
    ctx.lineTo(st0x + 8, st0y + 8);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${STEEL}, ${(0.78 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 2.6;
    for (const side of [-1, 1]) {
      const [p0x, p0y] = pt(0, side);
      const [p1x, p1y] = pt(1, side);
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.lineTo(p1x, p1y);
      ctx.stroke();
    }

    ctx.strokeStyle = `rgba(${BONE}, ${(0.34 * alphaScale).toFixed(3)})`;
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

      ctx.strokeStyle = `rgba(${STEEL}, ${(0.56 * alphaScale).toFixed(3)})`;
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
          ? `rgba(${VERMILION}, ${(0.9 * alphaScale).toFixed(3)})`
          : `rgba(${BONE}, ${(0.56 * alphaScale).toFixed(3)})`;
        const r = useRed ? 2.4 : 1.7;
        ctx.fillRect(l0x - r, l0y - r, r * 2, r * 2);
        ctx.fillRect(r0x - r, r0y - r, r * 2, r * 2);
      }
    }

    ctx.restore();
  };

  /* 咬合塔特林钢塔的 3 块硬边投影 Proun 几何体（信号红悬臂巨梁 / 骨白轴测副梁 / 炭灰红芯方体） */
  const drawProunSlabs = (
    ctx: CanvasRenderingContext2D,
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
      ctx.fillStyle = `rgba(${SHADOW}, 0.88)`;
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
      `rgba(${VERMILION}, ${isMobile ? 0.46 : 0.92})`,
      `rgba(${BONE}, ${isMobile ? 0.52 : 0.86})`,
      8,
    );

    // 2. 骨白轴测副梁
    const [wCx, wCy] = pt(0.165, -0.45);
    slab(
      wCx - pulseShift * 0.35 + scrollShift * 0.28,
      wCy - scrollShift * 0.22,
      isMobile ? 96 : 168,
      isMobile ? 16 : 22,
      angle + Math.PI * 0.5,
      `rgba(${BONE}, ${isMobile ? 0.38 : 0.88})`,
      `rgba(${VERMILION}, ${isMobile ? 0.48 : 0.9})`,
      6,
    );

    // 3. 炭灰工业方体 + 信号红内芯
    const [gCx, gCy] = pt(0.693, 0.22);
    const gShiftY = pulseShift * 0.3 + scrollShift * 0.2;
    slab(
      gCx,
      gCy + gShiftY,
      isMobile ? 44 : 64,
      isMobile ? 44 : 64,
      0.18,
      "rgba(28, 30, 34, 0.96)",
      `rgba(${BONE}, 0.78)`,
      7,
    );
    ctx.save();
    ctx.translate(gCx, gCy + gShiftY);
    ctx.rotate(0.18);
    ctx.fillStyle = `rgba(${VERMILION}, 0.96)`;
    const core = isMobile ? 14 : 18;
    ctx.fillRect(-core * 0.5, -core * 0.5, core, core);
    ctx.restore();

    ctx.restore();
  };

  /* 钢塔中轴与顶部水平线交汇处的旋转红芯方框广播节点 */
  const drawBroadcastCollar = (
    ctx: CanvasRenderingContext2D,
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
    ctx.fillStyle = "rgba(18, 16, 16, 0.96)";
    ctx.fillRect(-9, -9, 18, 18);
    ctx.strokeStyle = `rgba(${BONE}, ${(0.88 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-9, -9, 18, 18);
    ctx.fillStyle = `rgba(${VERMILION}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();
  };

  /* 极简外框：细左标尺 + 顶部水平细线 + 四角 L 形套印标 */
  const drawMinimalFrame = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
  ) => {
    const rx = getRulerX(w);
    const topLineY = Math.round(h * 0.09) + 0.5;

    ctx.save();

    // 左侧全高细标尺
    ctx.strokeStyle = `rgba(${BONE}, 0.22)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx, h);
    ctx.stroke();

    // 顶部水平架构细线
    ctx.strokeStyle = `rgba(${BONE}, 0.14)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, topLineY);
    ctx.lineTo(w, topLineY);
    ctx.stroke();

    // 四角干净 L 形套印角标
    const arm = 22;
    const pad = 16;
    ctx.strokeStyle = `rgba(${BONE}, 0.52)`;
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
    const targetScroll = readScrollProgress();
    if (advance) {
      const easeScroll = 1 - Math.pow(0.84, Math.max(dt, 0.25));
      smoothedScroll += (targetScroll - smoothedScroll) * easeScroll;
    } else {
      smoothedScroll = targetScroll;
    }

    // 首屏与每次站内切换重播 1.2s 机械组装入场（减少动态效果下直接锁定）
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

    drawLeftProtractor(ctx, w, h, now, smoothedScroll, ease, advance);
    drawFuturistBroadcast(ctx, w, h, bOx, bOy, now, advance, ease);
    drawTatlinTruss(ctx, w, h, ease);
    drawProunSlabs(ctx, w, h, now, smoothedScroll, ease);
    drawBroadcastCollar(ctx, bOx, bOy, angle, isMobile, now, advance);
    drawMinimalFrame(ctx, w, h);
  };

  return { resize, render };
}
