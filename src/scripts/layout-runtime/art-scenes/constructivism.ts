import { createRng, type SceneRenderer } from "./types";

type PrintPrimitive = {
  x: number;
  y: number;
  size: number;
  speed: number;
  dir: 1 | -1;
  angle: number; // aligned to Constructivist axes: 0°, 90°, -17° (Tatlin), 45°
  alpha: number;
  kind: 0 | 1 | 2 | 3 | 4 | 5;
  phase: number;
  solidRed: boolean;
};

type Point2D = readonly [number, number];

// 构成主义海报升级版（1 + 2 + 5 + 6，每次换页重播机械组装入场）：
// 利西茨基巨型红楔刺骨白裂解圆 + 纯色平涂色域分割 + 首屏机械组装入场 + 罗德琴科喇叭与色带 + 原版塔特林钢塔与斜拉索
// 零发光、零位图、纯构成主义四色（炭黑 / 钢灰 / 骨白 / 信号红）
const VERMILION = "232, 54, 37"; // #E83625
const BONE = "239, 229, 208"; // #EFE5D0
const STEEL = "108, 118, 132"; // #6C7684
const SHADOW = "8, 7, 7";

const MONO_FONT =
  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace';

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
  const baseHalfW = isMobile ? 34 : 52;
  const topHalfW = isMobile ? 16 : 24;
  const pt = (t: number, side: number): Point2D => {
    const half = baseHalfW + (topHalfW - baseHalfW) * t;
    return [bx0 + dx * t + nx * half * side, by0 + dy * t + ny * half * side];
  };
  const angle = Math.atan2(uy, ux);
  return {
    isMobile,
    bx0,
    by0,
    tx0,
    ty0,
    angle,
    pt,
  };
}

export function createConstructivismScene(): SceneRenderer {
  let prims: PrintPrimitive[] = [];
  let smoothedScroll = readScrollProgress();
  let seenGeneration = assemblyGeneration;
  let assemblyStartMs: number | null = null;
  let assemblyDone = prefersReducedMotion();

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1919);
    const axes = [0, Math.PI * 0.5, -0.3, Math.PI * 0.25] as const;
    // 精简数量，把舞台留给巨型红楔、纯色块面与喇叭主形体
    const count = isMobile ? 10 : 16;
    prims = Array.from({ length: count }, (_, i) => {
      const kind = (i % 6) as PrintPrimitive["kind"];
      const angle =
        kind === 0 || kind === 5
          ? axes[i % 3 === 0 ? 2 : i % 2 === 0 ? 0 : 3]
          : kind === 2
            ? axes[i % 2 === 0 ? 2 : 3]
            : axes[i % axes.length];
      return {
        x: rand() * w,
        y: rand() * h,
        size:
          i % 4 === 0
            ? (isMobile ? 9.5 : 14) + rand() * 4.5
            : (isMobile ? 7 : 9.5) + rand() * 3.5,
        speed: 0.16 + rand() * 0.26,
        dir: (i % 2 === 0 ? 1 : -1) as 1 | -1,
        angle,
        alpha: 0.48 + rand() * 0.34,
        kind,
        phase: rand() * Math.PI * 2,
        solidRed: i % 3 === 0,
      };
    });
  };

  /* 灵感 2：大面积纯色平涂分割画面 */
  const drawColorBlocks = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    ease: number,
  ) => {
    const isMobile = w < 768;
    const inv = 1 - ease;
    ctx.save();

    // 2a. 炭黑-深灰硬边斜向中带分隔左右
    ctx.save();
    ctx.translate(-inv * 90, 0);
    tracePoly(ctx, [
      [w * 0.19, 0],
      [w * 0.34, 0],
      [w * 0.56, h],
      [w * 0.38, h],
    ]);
    ctx.fillStyle = isMobile ? "rgba(25, 22, 22, 0.55)" : "#191616";
    ctx.fill();
    ctx.strokeStyle = `rgba(${BONE}, ${isMobile ? 0.14 : 0.24})`;
    ctx.lineWidth = isMobile ? 1 : 1.5;
    ctx.stroke();
    ctx.restore();

    // 2b. 右上角大片骨白斜切色域（移动端收拢在「风格」按钮下方/右侧，避免贴碰「关于」）
    ctx.save();
    ctx.translate(inv * 220, -inv * 140);
    const topPts: readonly Point2D[] = isMobile
      ? [
          [w * 0.79, 0],
          [w, 0],
          [w, h * 0.24],
          [w * 0.89, h * 0.16],
        ]
      : [
          [w * 0.72, 0],
          [w, 0],
          [w, h * 0.42],
          [w * 0.86, h * 0.3],
        ];
    ctx.fillStyle = `rgba(${SHADOW}, ${isMobile ? 0.6 : 1})`;
    tracePoly(
      ctx,
      topPts.map(([px, py]) => [px - 10, py + 10] as const),
    );
    ctx.fill();
    ctx.fillStyle = isMobile ? "rgba(239, 229, 208, 0.76)" : "#efe5d0";
    tracePoly(ctx, topPts);
    ctx.fill();

    // 骨白色域上的信号红粗横条
    ctx.fillStyle = "#e83625";
    tracePoly(
      ctx,
      isMobile
        ? [
            [w * 0.81, h * 0.08],
            [w, h * 0.08],
            [w, h * 0.115],
            [w * 0.84, h * 0.115],
          ]
        : [
            [w * 0.74, h * 0.09],
            [w, h * 0.09],
            [w, h * 0.14],
            [w * 0.77, h * 0.14],
          ],
    );
    ctx.fill();
    ctx.restore();

    // 2c. 左下角巨型斜向纯红三角（避开「站点统计」红图标，底层加羽化暗衬保「分类」清晰）
    ctx.save();
    ctx.translate(-inv * 190, inv * 130);
    const botPts: readonly Point2D[] = isMobile
      ? [
          [0, h * 0.8],
          [w * 0.4, h],
          [0, h],
        ]
      : [
          [0, h * 0.68],
          [w * 0.28, h],
          [0, h],
        ];
    ctx.fillStyle = `rgba(${SHADOW}, ${isMobile ? 0.6 : 1})`;
    tracePoly(
      ctx,
      botPts.map(([px, py]) => [px + 10, py - 8] as const),
    );
    ctx.fill();
    ctx.fillStyle = isMobile ? "rgba(232, 54, 37, 0.46)" : "#e83625";
    tracePoly(ctx, botPts);
    ctx.fill();
    ctx.strokeStyle = isMobile ? "rgba(239, 229, 208, 0.42)" : "#efe5d0";
    ctx.lineWidth = isMobile ? 2 : 3;
    ctx.beginPath();
    ctx.moveTo(botPts[0][0], botPts[0][1]);
    ctx.lineTo(botPts[1][0], botPts[1][1]);
    ctx.stroke();
    ctx.restore();

    // 侧栏左下宽羽化暗衬，确保红色「分类 / 站点统计」图标与白字在纯红角块之上锐利可读
    if (!isMobile) {
      const sScrim = ctx.createLinearGradient(0, h * 0.6, 0, h);
      sScrim.addColorStop(0, "rgba(10, 9, 9, 0)");
      sScrim.addColorStop(0.24, "rgba(10, 9, 9, 0.72)");
      sScrim.addColorStop(1, "rgba(10, 9, 9, 0.82)");
      ctx.fillStyle = sScrim;
      ctx.fillRect(0, h * 0.6, w * 0.25, h * 0.4);
    }

    // 2d. 右下角钢灰 + 信号红平衡方域
    ctx.save();
    ctx.translate(inv * 120, inv * 120);
    const rw = isMobile ? w * 0.14 : w * 0.11;
    const rh = isMobile ? h * 0.16 : h * 0.28;
    const rx = w - rw;
    const ry = h - rh;
    ctx.fillStyle = isMobile ? "rgba(44, 49, 56, 0.65)" : "#2c3138";
    ctx.fillRect(rx, ry, rw, rh);
    ctx.fillStyle = isMobile ? "rgba(232, 54, 37, 0.68)" : "#e83625";
    ctx.fillRect(rx, ry, rw, isMobile ? 6 : 10);
    ctx.restore();

    ctx.restore();
  };

  /* 原版直斜塔特林双弦工业钢桁架 + 跨屏斜拉索（含首屏机械组装） */
  const drawTatlinTrussAndCables = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    ease: number,
    rawProgress: number,
  ) => {
    const { isMobile, bx0, by0, tx0, ty0, pt } = getTatlinTrussGeometry(w, h);
    const rx = getRulerX(w);
    const alphaScale = isMobile ? 0.5 : 0.78;
    const inv = 1 - ease;
    const trussOffX = inv * 105;
    const trussOffY = inv * 85;
    const cableFrac = Math.min(1, Math.max(0, (rawProgress - 0.12) / 0.72));
    const cableEase = easeMechOut(cableFrac);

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

    // 1. 跨屏斜拉钢索（自左标尺锚座向钢塔左弦弹射连接）
    const anchors = isMobile
      ? [
          { t: 0.8, ly: h * 0.26, red: true, dashed: false },
          { t: 0.48, ly: h * 0.62, red: false, dashed: true },
        ]
      : [
          { t: 0.84, ly: h * 0.24, red: true, dashed: false },
          { t: 0.6, ly: h * 0.48, red: false, dashed: true },
          { t: 0.36, ly: h * 0.76, red: false, dashed: false },
        ];

    for (const a of anchors) {
      const [rawSx, rawSy] = pt(a.t, -1);
      const sx = rawSx + trussOffX;
      const sy = rawSy + trussOffY;
      const curX = rx + (sx - rx) * cableEase;
      const curY = a.ly + (sy - a.ly) * cableEase;

      ctx.strokeStyle = a.red
        ? `rgba(${VERMILION}, ${(0.34 * alphaScale).toFixed(3)})`
        : `rgba(${BONE}, ${(0.18 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = a.red ? 1.15 : 0.85;
      if (a.dashed) ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(rx, a.ly);
      ctx.lineTo(curX, curY);
      ctx.stroke();
      ctx.setLineDash([]);

      // 左侧刻度尺铆接锚座
      ctx.fillStyle = a.red
        ? `rgba(${VERMILION}, ${(0.88 * alphaScale).toFixed(3)})`
        : `rgba(${BONE}, ${(0.56 * alphaScale).toFixed(3)})`;
      ctx.fillRect(rx - 3, a.ly - 3.5, 6, 7);

      // 飞入连接尖端 / 锁定节点
      ctx.fillStyle = a.red
        ? `rgba(${VERMILION}, ${(0.92 * alphaScale).toFixed(3)})`
        : `rgba(${BONE}, ${(0.68 * alphaScale).toFixed(3)})`;
      ctx.fillRect(curX - 3, curY - 3, 6, 6);

      if (cableEase < 0.99 && !isMobile) {
        ctx.strokeStyle = `rgba(${VERMILION}, ${(0.32 * (1 - cableEase)).toFixed(3)})`;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(curX, curY);
        ctx.lineTo(sx, sy);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 2. 原版直斜双弦钢桁架
    ctx.translate(trussOffX, trussOffY);

    ctx.strokeStyle = `rgba(${SHADOW}, ${(0.72 * alphaScale).toFixed(3)})`;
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

    ctx.strokeStyle = `rgba(${BONE}, ${(0.36 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.0;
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

  /* 灵感 6：罗德琴科喇叭 + 4 条粗实扇形色带（置于首张封面左侧空隙完整外露） */
  const drawRodchenkoMegaphone = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    advance: boolean,
    ease: number,
  ) => {
    const isMobile = w < 768;
    // 桌面端位于 01 标题区与右上封面之间的空白走廊（x≈0.708w, y≈0.19h），完整露出黑红喇叭本体
    const mx = isMobile ? w * 0.91 : w * 0.706;
    const my = isMobile ? h * 0.14 : h * 0.192;
    const fanScale = ease * (isMobile ? 0.55 : 1);
    const fanLen = Math.hypot(w, h) * 1.15 * ease;
    const breathe = advance ? 0.9 + 0.1 * Math.sin(now * 0.0014) : 1;

    ctx.save();

    // 4 条粗实平面扇形色带（+y 向下，122°..178° 扫向主舞台）
    const bands = isMobile
      ? [
          { a0: 128, a1: 142, rgb: VERMILION, a: 0.18 },
          { a0: 146, a1: 162, rgb: BONE, a: 0.08 },
        ]
      : [
          { a0: 122, a1: 132, rgb: VERMILION, a: 0.28 },
          { a0: 135, a1: 147, rgb: BONE, a: 0.11 },
          { a0: 150, a1: 164, rgb: VERMILION, a: 0.2 },
          { a0: 167, a1: 178, rgb: BONE, a: 0.13 },
        ];

    for (const b of bands) {
      const r0 = (b.a0 * Math.PI) / 180;
      const r1 = (b.a1 * Math.PI) / 180;
      const alpha = b.a * breathe * (0.35 + 0.65 * ease);
      ctx.fillStyle = `rgba(${b.rgb}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(
        mx - 22 * (isMobile ? 0.7 : 1),
        my + 12 * (isMobile ? 0.7 : 1),
      );
      ctx.lineTo(mx + Math.cos(r0) * fanLen, my + Math.sin(r0) * fanLen);
      ctx.lineTo(mx + Math.cos(r1) * fanLen, my + Math.sin(r1) * fanLen);
      ctx.closePath();
      ctx.fill();
    }

    // 粗重黑红构成主义喇叭几何本体
    const coneScale = isMobile ? 0.56 : 0.76;
    ctx.save();
    ctx.translate(mx + (1 - ease) * 48, my - (1 - ease) * 24);
    ctx.rotate((154 * Math.PI) / 180);
    ctx.scale(coneScale * (0.7 + 0.3 * ease), coneScale * (0.7 + 0.3 * ease));

    // 硬黑投影
    ctx.fillStyle = `rgba(${SHADOW}, ${(0.9 * (fanScale > 0 ? 1 : 0)).toFixed(3)})`;
    tracePoly(ctx, [
      [-12, -10 + 7],
      [68, -36 + 7],
      [68, 36 + 7],
      [-12, 10 + 7],
    ]);
    ctx.fill();

    // 炭黑后腔 + 信号红斜截前段 + 骨白硬框
    ctx.fillStyle = "#161414";
    tracePoly(ctx, [
      [-12, -10],
      [68, -36],
      [68, 36],
      [-12, 10],
    ]);
    ctx.fill();

    ctx.fillStyle = "#e83625";
    tracePoly(ctx, [
      [26, -22],
      [68, -36],
      [68, 36],
      [26, 22],
    ]);
    ctx.fill();

    ctx.strokeStyle = "#efe5d0";
    ctx.lineWidth = 2.6;
    tracePoly(ctx, [
      [-12, -10],
      [68, -36],
      [68, 36],
      [-12, 10],
    ]);
    ctx.stroke();

    // 喇叭口内腔与骨白口环
    ctx.fillStyle = "#0a0909";
    ctx.beginPath();
    ctx.ellipse(68, 0, 10, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#efe5d0";
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // 握柄支架
    ctx.fillStyle = "#e83625";
    ctx.fillRect(-26, -5, 16, 10);
    ctx.strokeStyle = "#efe5d0";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-26, -5, 16, 10);

    ctx.restore();
    ctx.restore();
  };

  /* 灵感 1：利西茨基《红楔攻打白军》压倒性主形体（含滚动逼近与首屏组装残影） */
  const drawHeroRedWedgeAndDisk = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scroll: number,
    ease: number,
  ) => {
    const isMobile = w < 768;
    const inv = 1 - ease;
    const wcx = (isMobile ? w * 0.56 : w * 0.56) - scroll * 10 - inv * 120;
    const wcy = (isMobile ? h * 0.44 : h * 0.5) - inv * 78;
    const wR = isMobile ? Math.min(w, h) * 0.34 : h * 0.31;

    ctx.save();

    // 组装过程：圆盘目标虚线框与飞入轨迹（1.2s 后自动消失）
    if (inv > 0.01 && !isMobile) {
      const targetCx = w * 0.56;
      const targetCy = h * 0.5;
      ctx.save();
      ctx.strokeStyle = `rgba(${BONE}, ${(0.24 * inv).toFixed(3)})`;
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(targetCx, targetCy, wR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(targetCx - 150, targetCy - 98);
      ctx.lineTo(targetCx, targetCy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 1a. 巨型骨白裂解圆盘（外环高饱和骨白，内环暗衬保白字可读）
    ctx.save();
    ctx.fillStyle = `rgba(${SHADOW}, ${isMobile ? 0.52 : 0.85})`;
    ctx.beginPath();
    ctx.arc(wcx + 10, wcy + 10, wR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(${BONE}, ${isMobile ? 0.09 : 0.17})`;
    ctx.beginPath();
    ctx.arc(wcx, wcy, wR, 0, Math.PI * 2);
    ctx.fill();

    // 右侧开放区满饱和骨白厚弧段
    ctx.strokeStyle = `rgba(${BONE}, ${isMobile ? 0.52 : 0.94})`;
    ctx.lineWidth = isMobile ? 16 : 26;
    ctx.beginPath();
    ctx.arc(
      wcx,
      wcy,
      wR - (isMobile ? 8 : 13),
      -Math.PI * 0.38,
      Math.PI * 0.44,
    );
    ctx.stroke();

    // 左侧极克制闭合弧
    ctx.strokeStyle = `rgba(${BONE}, ${isMobile ? 0.24 : 0.42})`;
    ctx.lineWidth = isMobile ? 2 : 3;
    ctx.beginPath();
    ctx.arc(wcx, wcy, wR, Math.PI * 0.46, Math.PI * 1.56);
    ctx.stroke();
    ctx.restore();

    // 1b. 出血巨型纯红楔（随滚动微微逼近骨白圆盘，首屏带 2 道飞入残影）
    const thrustX = -scroll * (isMobile ? 14 : 28) + inv * 280;
    const thrustY = scroll * 4 - inv * 28;
    const baseWedge: readonly Point2D[] = isMobile
      ? [
          [w * 1.08, h * 0.18],
          [w * 1.08, h * 0.46],
          [w * 0.62, h * 0.44],
        ]
      : [
          [w * 1.04, h * 0.04],
          [w * 1.04, h * 0.47],
          [w * 0.52, h * 0.52],
        ];

    if (inv > 0.01) {
      [130, 65].forEach((ghostOff, idx) => {
        ctx.fillStyle = `rgba(${VERMILION}, ${((idx === 0 ? 0.14 : 0.32) * inv).toFixed(3)})`;
        tracePoly(
          ctx,
          baseWedge.map(
            ([px, py]) => [px + thrustX + ghostOff, py + thrustY] as const,
          ),
        );
        ctx.fill();
      });
    }

    const wedge: readonly Point2D[] = baseWedge.map(
      ([px, py]) => [px + thrustX, py + thrustY] as const,
    );
    ctx.fillStyle = `rgba(${SHADOW}, ${isMobile ? 0.6 : 1})`;
    tracePoly(
      ctx,
      wedge.map(([px, py]) => [px + 12, py + 12] as const),
    );
    ctx.fill();

    ctx.fillStyle = isMobile ? "rgba(232, 54, 37, 0.54)" : "#e83625";
    tracePoly(ctx, wedge);
    ctx.fill();
    ctx.strokeStyle = isMobile ? "rgba(239, 229, 208, 0.58)" : "#efe5d0";
    ctx.lineWidth = isMobile ? 2 : 3;
    ctx.stroke();

    // 1c. 撞击裂变飞片（从红楔尖端向圆盘内迸射 3 枚锐利几何片）
    if (ease > 0.55) {
      const shardFrac = Math.min(1, (ease - 0.55) / 0.45);
      const sx = -scroll * (isMobile ? 14 : 28);
      const shards: { pts: readonly Point2D[]; col: string }[] = [
        {
          pts: [
            [w * 0.5 + sx - shardFrac * 6, h * 0.525],
            [w * 0.47 + sx - shardFrac * 12, h * 0.55],
            [w * 0.515 + sx - shardFrac * 4, h * 0.555],
          ],
          col: "#e83625",
        },
        {
          pts: [
            [w * 0.485 + sx - shardFrac * 8, h * 0.495],
            [w * 0.46 + sx - shardFrac * 14, h * 0.475],
            [w * 0.495 + sx - shardFrac * 4, h * 0.47],
          ],
          col: "#efe5d0",
        },
        {
          pts: [
            [w * 0.54 + sx, h * 0.46 - shardFrac * 6],
            [w * 0.555 + sx, h * 0.42 - shardFrac * 10],
            [w * 0.575 + sx, h * 0.455 - shardFrac * 4],
          ],
          col: "#e83625",
        },
      ];
      if (!isMobile) {
        ctx.save();
        ctx.globalAlpha = shardFrac;
        for (const sh of shards) {
          ctx.fillStyle = sh.col;
          tracePoly(ctx, sh.pts);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 贯穿撞击点的骨白斜切力线
    if (!isMobile) {
      ctx.strokeStyle = `rgba(${BONE}, 0.72)`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.41, h * 0.565);
      ctx.lineTo(w * 1.0, h * 0.24);
      ctx.stroke();
    }

    // 1d. 正文区温和羽化暗衬保护（无边框，确保白色标题与摘要锐利零眩光）
    if (isMobile) {
      ctx.fillStyle = "rgba(10, 9, 9, 0.44)";
      ctx.fillRect(0, 0, w, h);
    } else {
      const scrim = ctx.createLinearGradient(w * 0.24, 0, w * 0.72, 0);
      scrim.addColorStop(0, "rgba(10, 9, 9, 0)");
      scrim.addColorStop(0.16, "rgba(10, 9, 9, 0.62)");
      scrim.addColorStop(0.78, "rgba(10, 9, 9, 0.58)");
      scrim.addColorStop(1, "rgba(10, 9, 9, 0)");
      ctx.fillStyle = scrim;
      ctx.fillRect(w * 0.24, 0, w * 0.48, h);
    }

    ctx.restore();
  };

  /* 外框标尺、游标卡尺、角落套印标与半调点阵 */
  const drawEdgeFramingAndHud = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    rx: number,
    now: number,
    scroll: number,
  ) => {
    const isMobile = w < 768;
    ctx.save();

    // 左侧全高垂直标尺
    ctx.strokeStyle = `rgba(${BONE}, 0.22)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx, h);
    ctx.stroke();

    for (let y = 96; y < h; y += 192) {
      ctx.strokeStyle = `rgba(${VERMILION}, 0.85)`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rx - 4, y + 0.5);
      ctx.lineTo(rx + 14, y + 0.5);
      ctx.stroke();
    }

    // 左侧滚动联动赤红游标卡尺指针与百分比读数
    const minY = 76;
    const maxY = Math.max(minY + 40, h - 108);
    const cy = Math.round(minY + (maxY - minY) * scroll) + 0.5;
    ctx.fillStyle = `rgba(${VERMILION}, 0.94)`;
    tracePoly(ctx, [
      [rx, cy],
      [rx - 8, cy - 4.5],
      [rx - 8, cy + 4.5],
    ]);
    ctx.fill();

    ctx.strokeStyle = `rgba(${BONE}, 0.72)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx, cy);
    ctx.lineTo(rx + 18, cy);
    ctx.stroke();

    if (w >= 1200) {
      const pct = Math.min(99, Math.round(scroll * 100));
      ctx.font = `700 8.5px ${MONO_FONT}`;
      ctx.fillStyle = `rgba(${VERMILION}, 0.92)`;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(String(pct).padStart(2, "0"), rx + 2, cy - 3);
    }

    // 顶部与右侧 90° 架构细线
    const topLineY = Math.round(h * 0.09) + 0.5;
    const rightLineX = Math.round(w * 0.962) + 0.5;
    ctx.strokeStyle = `rgba(${BONE}, 0.16)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, topLineY);
    ctx.lineTo(w, topLineY);
    ctx.moveTo(rightLineX, 0);
    ctx.lineTo(rightLineX, h);
    ctx.stroke();

    // 顶部滑动赤红海报游标条
    const slide = mechEase(now * 0.00032) * 18;
    ctx.fillStyle = `rgba(${VERMILION}, 0.92)`;
    ctx.fillRect(
      w * 0.67 + slide,
      Math.round(h * 0.09) - 3,
      Math.max(84, w * 0.1),
      6,
    );

    // 四角加粗海报套印 L 形角标
    const arm = 24;
    const pad = 16;
    ctx.strokeStyle = `rgba(${BONE}, 0.58)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, pad + arm);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + arm, pad);
    ctx.moveTo(pad, h - pad - arm);
    ctx.lineTo(pad, h - pad);
    ctx.lineTo(pad + arm, h - pad);
    ctx.moveTo(w - pad - arm, h - pad);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(w - pad, h - pad - arm);
    ctx.stroke();
    // 右上角标压在骨白色域上，切换为炭黑保障对比度
    ctx.strokeStyle = isMobile ? `rgba(${BONE}, 0.58)` : "#121010";
    ctx.beginPath();
    ctx.moveTo(w - pad - arm, pad);
    ctx.lineTo(w - pad, pad);
    ctx.lineTo(w - pad, pad + arm);
    ctx.stroke();

    // 工程编号（移至左上导航线与头像之间的纯净暗底留白，避开右上封面与红条）
    if (!isMobile) {
      ctx.font = `600 9.5px ${MONO_FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = `rgba(${BONE}, 0.56)`;
      ctx.fillText(
        "FIG. 01 // AXIS 17° · № 1924",
        rx + 44,
        Math.round(h * 0.09) + 9,
      );
    }

    // 右侧滚动联动垂直游标柱
    const barH = Math.round(h * 0.14);
    const trackTop = Math.round(h * 0.14);
    const trackBot = Math.round(h * 0.64);
    const vTop = Math.round(trackTop + (trackBot - trackTop) * scroll);
    ctx.fillStyle = `rgba(${BONE}, 0.44)`;
    ctx.fillRect(rightLineX - 4, vTop, 8, barH);
    ctx.fillStyle = `rgba(${VERMILION}, 0.94)`;
    ctx.fillRect(rightLineX - 4, vTop, 8, 12);

    ctx.restore();
  };

  /* 6 类构成主义复合漂浮构件 */
  const drawCompositeFloaters = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    dt: number,
    advance: boolean,
  ) => {
    const padWrap = 48;
    const spanW = w + padWrap * 2;
    const spanH = h + padWrap * 2;

    for (const p of prims) {
      if (advance) {
        const step = p.speed * p.dir * dt;
        p.x =
          ((((p.x + Math.cos(p.angle) * step + padWrap) % spanW) + spanW) %
            spanW) -
          padWrap;
        p.y =
          ((((p.y + Math.sin(p.angle) * step + padWrap) % spanH) + spanH) %
            spanH) -
          padWrap;
      }

      const distToCenter = Math.abs(p.x - w * 0.47) / Math.max(1, w * 0.25);
      const centerFactor =
        distToCenter >= 1 ? 1 : 0.22 + 0.78 * (distToCenter * distToCenter);
      const pulse = advance ? 0.92 + 0.08 * Math.sin(now * 0.001 + p.phase) : 1;
      const a = Math.min(0.95, p.alpha * centerFactor * pulse);
      const sh = Math.min(0.72, a * 0.85);
      const s = p.size;

      ctx.save();
      ctx.translate(p.x, p.y);

      if (p.kind === 0) {
        ctx.rotate(p.angle + (p.dir < 0 ? Math.PI : 0));
        ctx.fillStyle = `rgba(${SHADOW}, ${sh.toFixed(3)})`;
        tracePoly(ctx, [
          [s * 1.15 + 2, 2],
          [-s * 0.85 + 2, -s * 0.48 + 2],
          [-s * 0.85 + 2, s * 0.48 + 2],
        ]);
        ctx.fill();
        ctx.fillStyle = `rgba(${VERMILION}, ${a.toFixed(3)})`;
        tracePoly(ctx, [
          [s * 1.15, 0],
          [-s * 0.85, -s * 0.48],
          [-s * 0.85, s * 0.48],
        ]);
        ctx.fill();
        ctx.strokeStyle = `rgba(${BONE}, ${(a * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(-s * 1.45, 0);
        ctx.lineTo(s * 0.55, 0);
        ctx.stroke();
        ctx.fillStyle = `rgba(${BONE}, ${(a * 0.78).toFixed(3)})`;
        ctx.fillRect(-s * 1.55, -1.5, 3, 3);
      } else if (p.kind === 1) {
        ctx.rotate(p.angle);
        const bw = s * 1.15;
        const bh = s * 0.72;
        ctx.fillStyle = `rgba(${SHADOW}, ${sh.toFixed(3)})`;
        ctx.fillRect(-bw * 0.5 + 2.5, -bh * 0.5 + 2.5, bw, bh);
        ctx.fillStyle = `rgba(26, 23, 23, ${(a * 0.9).toFixed(3)})`;
        ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
        ctx.strokeStyle = `rgba(${BONE}, ${(a * 0.78).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.strokeRect(-bw * 0.5, -bh * 0.5, bw, bh);
        const rw = s * 0.58;
        const rh = s * 0.58;
        ctx.fillStyle = `rgba(${p.solidRed ? VERMILION : BONE}, ${(a * 0.9).toFixed(3)})`;
        ctx.fillRect(bw * 0.14, -bh * 0.78, rw, rh);
        ctx.strokeStyle = `rgba(${p.solidRed ? BONE : VERMILION}, ${(a * 0.65).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.strokeRect(bw * 0.14, -bh * 0.78, rw, rh);
      } else if (p.kind === 2) {
        ctx.rotate(p.angle);
        const hl = s * 1.3;
        ctx.strokeStyle = `rgba(${SHADOW}, ${sh.toFixed(3)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-hl + 1.5, 1.5);
        ctx.lineTo(hl + 1.5, 1.5);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${STEEL}, ${(a * 0.92).toFixed(3)})`;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(-hl, 0);
        ctx.lineTo(hl, 0);
        ctx.stroke();
        ctx.fillStyle = "rgba(18, 16, 16, 0.95)";
        ctx.strokeStyle = `rgba(${BONE}, ${(a * 0.8).toFixed(3)})`;
        ctx.lineWidth = 1.0;
        for (const ex of [-hl, hl]) {
          ctx.fillRect(ex - 2.5, -2.5, 5, 5);
          ctx.strokeRect(ex - 2.5, -2.5, 5, 5);
        }
        ctx.save();
        ctx.rotate(Math.PI * 0.25);
        ctx.fillStyle = `rgba(${VERMILION}, ${a.toFixed(3)})`;
        ctx.fillRect(-2.2, -2.2, 4.4, 4.4);
        ctx.restore();
      } else if (p.kind === 3) {
        ctx.rotate(p.angle);
        const rad = s * 0.72;
        ctx.fillStyle = `rgba(${SHADOW}, ${sh.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(2, 2, rad, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgba(${p.solidRed ? VERMILION : STEEL}, ${(a * 0.78).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, rad, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(${BONE}, ${(a * 0.68).toFixed(3)})`;
        ctx.lineWidth = 0.95;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-rad * 1.6, 0);
        ctx.lineTo(rad * 1.6, 0);
        ctx.stroke();
        ctx.fillStyle = `rgba(${VERMILION}, ${a.toFixed(3)})`;
        ctx.fillRect(rad * 0.3, 2, 4, 2.5);
      } else if (p.kind === 4) {
        const rad = s * 0.56;
        const arm = rad + 4.5;
        ctx.strokeStyle = `rgba(${BONE}, ${(a * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.moveTo(-arm, 0);
        ctx.lineTo(arm, 0);
        ctx.moveTo(0, -arm);
        ctx.lineTo(0, arm);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${VERMILION}, ${(a * 0.92).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, rad, -Math.PI * 0.5, 0);
        ctx.stroke();
        ctx.fillStyle = `rgba(${VERMILION}, ${a.toFixed(3)})`;
        ctx.fillRect(-1.5, -1.5, 3, 3);
      } else {
        ctx.rotate(p.angle + (p.dir < 0 ? Math.PI : 0));
        const cw = s * 0.58;
        const ch = s * 0.58;
        ctx.lineCap = "square";
        ctx.lineJoin = "miter";
        ctx.strokeStyle = `rgba(${SHADOW}, ${sh.toFixed(3)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-cw * 0.5 + 1.8, -ch + 1.8);
        ctx.lineTo(cw * 0.35 + 1.8, 1.8);
        ctx.lineTo(-cw * 0.5 + 1.8, ch + 1.8);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${VERMILION}, ${a.toFixed(3)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-cw * 0.5, -ch);
        ctx.lineTo(cw * 0.35, 0);
        ctx.lineTo(-cw * 0.5, ch);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${BONE}, ${(a * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-cw * 1.15, -ch * 0.72);
        ctx.lineTo(-cw * 0.52, 0);
        ctx.lineTo(-cw * 1.15, ch * 0.72);
        ctx.stroke();
      }

      ctx.restore();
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
    const targetScroll = readScrollProgress();
    if (advance) {
      const easeScroll = 1 - Math.pow(0.84, Math.max(dt, 0.25));
      smoothedScroll += (targetScroll - smoothedScroll) * easeScroll;
    } else {
      smoothedScroll = targetScroll;
    }

    // 灵感 5：首屏与每次换页触发机械组装入场（约 1.2s 自动咬合锁定；减少动态效果下直接锁定）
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

    const rx = getRulerX(w);

    drawColorBlocks(ctx, w, h, ease);
    drawTatlinTrussAndCables(ctx, w, h, ease, rawProgress);
    drawRodchenkoMegaphone(ctx, w, h, now, advance, ease);
    drawHeroRedWedgeAndDisk(ctx, w, h, smoothedScroll, ease);
    drawEdgeFramingAndHud(ctx, w, h, rx, now, smoothedScroll);
    drawCompositeFloaters(ctx, w, h, now, dt, advance);
  };

  return { resize, render };
}
