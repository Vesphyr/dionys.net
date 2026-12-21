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

// 方案 C（定制版）：利西茨基《Proun》× 塔特林斜向钢桁架与斜拉索 × 未来主义电波 × 构成主义复合漂浮构件
// 零发光、零位图、纯构成主义四色（炭黑 / 钢灰 / 骨白 / 信号红）
const VERMILION = "232, 54, 37"; // #E83625
const BONE = "239, 229, 208"; // #EFE5D0
const STEEL = "108, 118, 132"; // #6C7684
const SHADOW = "8, 7, 7";

const MONO_FONT =
  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace';

const PROTRACTOR_START_DEG = 102;
const PROTRACTOR_END_DEG = 237; // 135°
const PROTRACTOR_STEPS = [0, 6, 12, 6, 0, -6] as const;
const STEP_PERIOD_MS = 3600;
const STEP_TRANSITION_MS = 260;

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

function getDiskGeometry(w: number, h: number) {
  const isMobile = w < 768;
  const cx = isMobile ? w * 0.56 : w * 0.43;
  const cy = isMobile ? h * 0.34 : h * 0.38;
  const r = isMobile ? Math.min(w, h) * 0.34 : h * 0.34;
  const pR = r + (isMobile ? 22 : 45);
  return { isMobile, cx, cy, r, pR };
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
  let prims: PrintPrimitive[] = [];
  let smoothedScroll = readScrollProgress();
  let staticCanvas: HTMLCanvasElement | null = null;
  let cachedW = 0;
  let cachedH = 0;

  const drawMonumentalBackdrop = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
  ) => {
    const { isMobile, cx, cy, r } = getDiskGeometry(w, h);
    ctx.save();

    // 1a. 非对称哑光炭灰斜向纪念碑宽带（贯穿中左空旷区）
    tracePoly(ctx, [
      [w * 0.08, 0],
      [w * 0.3, 0],
      [w * 0.67, h],
      [w * 0.44, h],
    ]);
    ctx.fillStyle = isMobile
      ? "rgba(24, 21, 21, 0.52)"
      : "rgba(24, 21, 21, 0.74)";
    ctx.fill();
    ctx.strokeStyle = `rgba(${BONE}, ${isMobile ? 0.08 : 0.13})`;
    ctx.lineWidth = 1;
    ctx.stroke();

    // 1b. 偏左上非居中至上主义切割圆盘（纯哑光平涂、零发光）
    const cutAngle = -0.46; // 约 -26.4°
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, cutAngle + 0.14, cutAngle + Math.PI + 0.14);
    ctx.closePath();
    ctx.fillStyle = isMobile
      ? "rgba(26, 23, 23, 0.62)"
      : "rgba(26, 23, 23, 0.88)";
    ctx.fill();
    ctx.strokeStyle = `rgba(${BONE}, ${isMobile ? 0.1 : 0.16})`;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // 对侧轻微错位切面（构成主义剪纸裂变感，极暗炭灰）
    ctx.beginPath();
    ctx.arc(
      cx + 12,
      cy - 8,
      r * 0.96,
      cutAngle - Math.PI + 0.14,
      cutAngle + 0.14,
    );
    ctx.closePath();
    ctx.fillStyle = isMobile
      ? "rgba(19, 17, 17, 0.46)"
      : "rgba(19, 17, 17, 0.66)";
    ctx.fill();
    ctx.strokeStyle = `rgba(${STEEL}, ${isMobile ? 0.15 : 0.22})`;
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // 内部同心制图细弧（严格打断，避免闭合圆环）
    ctx.strokeStyle = `rgba(${BONE}, ${isMobile ? 0.08 : 0.12})`;
    ctx.lineWidth = 0.9;
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, Math.PI * 0.72, Math.PI * 1.48);
    ctx.stroke();
    ctx.setLineDash([]);

    // 左上开放区 42° 锐利信号红弧线
    ctx.strokeStyle = `rgba(${VERMILION}, ${isMobile ? 0.48 : 0.68})`;
    ctx.lineWidth = isMobile ? 2.0 : 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 7, Math.PI * 0.96, Math.PI * 1.19);
    ctx.stroke();

    // 细微中心制图十字标
    ctx.strokeStyle = `rgba(${BONE}, ${isMobile ? 0.12 : 0.2})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy);
    ctx.lineTo(cx + 10, cy);
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx, cy + 10);
    ctx.stroke();
    ctx.restore();

    // 1c. 贯通全屏双轨斜向结构钢轴线
    const ax0 = w * 0.11;
    const ay0 = h * 0.09;
    const ax1 = w * 0.9;
    const ay1 = h * 0.96;
    const adx = ax1 - ax0;
    const ady = ay1 - ay0;
    const alen = Math.hypot(adx, ady) || 1;
    const anx = -ady / alen;
    const any = adx / alen;
    const railHalf = 5.5;
    const axisMul = isMobile ? 0.65 : 1;

    ctx.strokeStyle = `rgba(${STEEL}, ${(0.34 * axisMul).toFixed(3)})`;
    ctx.lineWidth = 1.15;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(ax0 + anx * railHalf * s, ay0 + any * railHalf * s);
      ctx.lineTo(ax1 + anx * railHalf * s, ay1 + any * railHalf * s);
      ctx.stroke();
    }

    const segs = 28;
    ctx.strokeStyle = `rgba(${BONE}, ${(0.12 * axisMul).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const px = ax0 + adx * t;
      const py = ay0 + ady * t;
      ctx.moveTo(px - anx * railHalf, py - any * railHalf);
      ctx.lineTo(px + anx * railHalf, py + any * railHalf);
    }
    ctx.stroke();

    for (let i = 6; i < segs; i += 6) {
      const t = i / segs;
      const px = ax0 + adx * t;
      const py = ay0 + ady * t;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.PI * 0.25);
      ctx.fillStyle =
        i % 12 === 0
          ? `rgba(${VERMILION}, ${(0.72 * axisMul).toFixed(3)})`
          : `rgba(${BONE}, ${(0.42 * axisMul).toFixed(3)})`;
      ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
      ctx.restore();
    }

    ctx.restore();
  };

  const drawStaticProtractorDial = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
  ) => {
    const { isMobile, cx, cy, pR } = getDiskGeometry(w, h);
    ctx.save();

    // 135° 非闭合机械游标分度弧（抱合斜向主轴）
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = `rgba(${BONE}, ${isMobile ? 0.16 : 0.24})`;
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

    ctx.strokeStyle = `rgba(${STEEL}, ${isMobile ? 0.14 : 0.22})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      pR + 12,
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
      const isAccentTick = rel === 60 || rel === 90;
      ctx.strokeStyle = isAccentTick
        ? `rgba(${VERMILION}, ${isMobile ? 0.56 : 0.84})`
        : major
          ? `rgba(${BONE}, ${isMobile ? 0.28 : 0.44})`
          : `rgba(${BONE}, ${isMobile ? 0.12 : 0.19})`;
      ctx.lineWidth = major ? 1.2 : 0.85;
      ctx.beginPath();
      ctx.moveTo(
        Math.cos(ang) * (pR - tLen * 0.35),
        Math.sin(ang) * (pR - tLen * 0.35),
      );
      ctx.lineTo(Math.cos(ang) * (pR + tLen), Math.sin(ang) * (pR + tLen));
      ctx.stroke();

      if (!isMobile && rel > 0 && rel % 15 === 0 && rel <= 75) {
        const lx = Math.cos(ang) * (pR + 25);
        const ly = Math.sin(ang) * (pR + 25);
        ctx.fillStyle = `rgba(${BONE}, 0.38)`;
        ctx.fillText(`${rel}°`, lx, ly);
      }
    }
    ctx.restore();

    ctx.restore();
  };

  const drawStaticEdgeFraming = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
  ) => {
    const isMobile = w < 768;
    const rx = getRulerX(w);
    ctx.save();

    // 左侧全高垂直建筑刻度尺
    ctx.strokeStyle = `rgba(${BONE}, 0.26)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx, h);
    ctx.stroke();

    ctx.font = `500 8.5px ${MONO_FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (let y = 32; y < h; y += 24) {
      const major = (y - 32) % 96 === 0;
      const labeled = !isMobile && (y - 32) % 192 === 0;
      ctx.strokeStyle = major
        ? `rgba(${VERMILION}, 0.78)`
        : `rgba(${BONE}, 0.24)`;
      ctx.beginPath();
      ctx.moveTo(rx, y + 0.5);
      ctx.lineTo(rx + (major ? 11 : 5), y + 0.5);
      ctx.stroke();

      if (labeled && w >= 1200) {
        const idx = Math.floor((y - 32) / 24);
        ctx.fillStyle = `rgba(${BONE}, 0.34)`;
        ctx.fillText(String(idx).padStart(2, "0"), rx + 14, y + 0.5);
      }
    }

    // 左下角紧凑装订脊红楔（严格收拢在 x <= 38px）
    const spineW = Math.min(38, Math.max(24, w * 0.026));
    const tipY = h - 46;
    ctx.fillStyle = `rgba(${SHADOW}, 0.76)`;
    tracePoly(ctx, [
      [0, h - 92 + 4],
      [spineW + 4, tipY + 4],
      [0, h + 4],
    ]);
    ctx.fill();

    ctx.fillStyle = `rgba(${VERMILION}, 0.86)`;
    tracePoly(ctx, [
      [0, h - 92],
      [spineW, tipY],
      [0, h],
    ]);
    ctx.fill();
    ctx.strokeStyle = `rgba(${BONE}, 0.58)`;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // 顶部与右侧锐利 90° 架构细线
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

    // 四角标准海报套印 L 形角标
    const arm = 20;
    const pad = 16;
    ctx.strokeStyle = `rgba(${BONE}, 0.56)`;
    ctx.lineWidth = 1.5;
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

    // 克制的工业蓝图工程编号（仅桌面端显示，单行避开红楔）
    if (!isMobile) {
      ctx.font = `600 9.5px ${MONO_FONT}`;
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillStyle = `rgba(${BONE}, 0.44)`;
      ctx.fillText(
        "FIG. 01 // AXIS 17° · № 1924",
        w - 52,
        Math.round(h * 0.09) + 12,
      );
    }

    ctx.restore();
  };

  const buildStaticCache = (w: number, h: number) => {
    cachedW = w;
    cachedH = h;
    if (typeof document === "undefined") {
      staticCanvas = null;
      return;
    }
    const isMobile = w < 768;
    const dpr =
      typeof window !== "undefined"
        ? Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 2)
        : 1;
    const offscreen = staticCanvas ?? document.createElement("canvas");
    offscreen.width = Math.max(1, Math.round(w * dpr));
    offscreen.height = Math.max(1, Math.round(h * dpr));
    const octx = offscreen.getContext("2d");
    if (!octx) {
      staticCanvas = null;
      return;
    }
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.clearRect(0, 0, w, h);

    drawMonumentalBackdrop(octx, w, h);
    drawStaticProtractorDial(octx, w, h);
    drawStaticTatlinTrussAndCables(octx, w, h);
    drawStaticEdgeFraming(octx, w, h);
    staticCanvas = offscreen;
  };

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1919);
    // 沿构成主义主轴（水平 / 垂直 / -17° 塔轴 / 45° 斜线）定向运动的复合构件
    const axes = [0, Math.PI * 0.5, -0.3, Math.PI * 0.25] as const;
    const count = isMobile ? 16 : 30;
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
            ? (isMobile ? 9 : 13) + rand() * 5
            : (isMobile ? 6.5 : 8.5) + rand() * 3.5,
        speed: 0.16 + rand() * 0.28,
        dir: (i % 2 === 0 ? 1 : -1) as 1 | -1,
        angle,
        alpha: 0.44 + rand() * 0.36,
        kind,
        phase: rand() * Math.PI * 2,
        solidRed: i % 3 === 0,
      };
    });
    buildStaticCache(w, h);
  };

  const drawSteppingProtractorPointer = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    scroll: number,
    advance: boolean,
  ) => {
    const { isMobile, cx, cy, pR } = getDiskGeometry(w, h);
    let notchDeg = 0;
    if (advance) {
      const stepIdx = Math.floor(now / STEP_PERIOD_MS);
      const stepFrac = Math.min(1, (now % STEP_PERIOD_MS) / STEP_TRANSITION_MS);
      const smooth = stepFrac * stepFrac * (3 - 2 * stepFrac);
      const fromDeg = PROTRACTOR_STEPS[stepIdx % PROTRACTOR_STEPS.length];
      const toDeg = PROTRACTOR_STEPS[(stepIdx + 1) % PROTRACTOR_STEPS.length];
      notchDeg = fromDeg + (toDeg - fromDeg) * smooth;
    }
    const ptrDeg = PROTRACTOR_START_DEG + 48 + notchDeg + scroll * 22;
    const ptrAng = (ptrDeg * Math.PI) / 180;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ptrAng);
    ctx.fillStyle = `rgba(${VERMILION}, ${isMobile ? 0.68 : 0.9})`;
    ctx.beginPath();
    ctx.moveTo(pR - 1, 0);
    ctx.lineTo(pR - 13, -5);
    ctx.lineTo(pR - 13, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const drawStaticTatlinTrussAndCables = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
  ) => {
    const { isMobile, bx0, by0, tx0, ty0, pt } = getTatlinTrussGeometry(w, h);
    const rx = getRulerX(w);
    const alphaScale = isMobile ? 0.62 : 1;

    ctx.save();

    // 1. 跨屏斜拉钢索（自原版直斜钢塔左弦锚定至左侧建筑刻度尺）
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
      const [sx, sy] = pt(a.t, -1);

      ctx.strokeStyle = a.red
        ? `rgba(${VERMILION}, ${(0.28 * alphaScale).toFixed(3)})`
        : `rgba(${BONE}, ${(0.14 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = a.red ? 1.1 : 0.85;
      if (a.dashed) ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(rx, a.ly);
      ctx.stroke();
      ctx.setLineDash([]);

      // 左侧刻度尺铆接锚座
      ctx.fillStyle = a.red
        ? `rgba(${VERMILION}, ${(0.88 * alphaScale).toFixed(3)})`
        : `rgba(${BONE}, ${(0.54 * alphaScale).toFixed(3)})`;
      ctx.fillRect(rx - 3, a.ly - 3.5, 6, 7);
      ctx.strokeStyle = `rgba(${BONE}, ${(0.45 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(rx + 6, a.ly - 4);
      ctx.lineTo(rx + 12, a.ly);
      ctx.lineTo(rx + 6, a.ly + 4);
      ctx.stroke();

      // 钢塔左弦索耳节点
      ctx.fillStyle = a.red
        ? `rgba(${VERMILION}, ${(0.92 * alphaScale).toFixed(3)})`
        : `rgba(${BONE}, ${(0.65 * alphaScale).toFixed(3)})`;
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
    }

    // 2. 原版右侧耸立的斜向塔特林双弦工业钢桁架
    // 钢架暗色平涂投影（硬边偏移阴影，零模糊）
    ctx.strokeStyle = `rgba(${SHADOW}, ${(0.7 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 4;
    const [sb0x, sb0y] = pt(0, -1);
    const [st0x, st0y] = pt(1, -1);
    ctx.beginPath();
    ctx.moveTo(sb0x + 8, sb0y + 8);
    ctx.lineTo(st0x + 8, st0y + 8);
    ctx.stroke();

    // 双主弦钢梁
    ctx.strokeStyle = `rgba(${STEEL}, ${(0.72 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 2.6;
    for (const side of [-1, 1]) {
      const [p0x, p0y] = pt(0, side);
      const [p1x, p1y] = pt(1, side);
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.lineTo(p1x, p1y);
      ctx.stroke();
    }

    // 脊骨中轴线
    ctx.strokeStyle = `rgba(${BONE}, ${(0.34 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(bx0, by0);
    ctx.lineTo(tx0, ty0);
    ctx.stroke();

    // X 形精密交叉桁架 + 交替信号红/骨白铆钉节点
    const bays = 10;
    for (let i = 0; i < bays; i++) {
      const t0 = i / bays;
      const t1 = (i + 1) / bays;
      const [l0x, l0y] = pt(t0, -1);
      const [r0x, r0y] = pt(t0, 1);
      const [l1x, l1y] = pt(t1, -1);
      const [r1x, r1y] = pt(t1, 1);

      ctx.strokeStyle = `rgba(${STEEL}, ${(0.52 * alphaScale).toFixed(3)})`;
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
          ? `rgba(${VERMILION}, ${(0.88 * alphaScale).toFixed(3)})`
          : `rgba(${BONE}, ${(0.55 * alphaScale).toFixed(3)})`;
        const r = useRed ? 2.4 : 1.7;
        ctx.fillRect(l0x - r, l0y - r, r * 2, r * 2);
        ctx.fillRect(r0x - r, r0y - r, r * 2, r * 2);
      }
    }

    ctx.restore();
  };

  const drawBroadcastCollar = (
    ctx: CanvasRenderingContext2D,
    apexX: number,
    apexY: number,
    angle: number,
    isMobile: boolean,
  ) => {
    const alphaScale = isMobile ? 0.65 : 1;
    ctx.save();
    ctx.translate(apexX, apexY);
    ctx.rotate(angle + Math.PI * 0.5);
    ctx.fillStyle = "rgba(22, 19, 19, 0.95)";
    ctx.fillRect(-8, -8, 16, 16);
    ctx.strokeStyle = `rgba(${BONE}, ${(0.75 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-8, -8, 16, 16);
    ctx.fillStyle = `rgba(${VERMILION}, ${(0.96 * alphaScale).toFixed(3)})`;
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  };

  const drawFuturistBroadcast = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    ox: number,
    oy: number,
    now: number,
    advance: boolean,
  ) => {
    const isMobile = w < 768;
    const alphaScale = isMobile ? 0.65 : 1;
    ctx.save();

    // 1 道极克制的暗红速度光楔（+y 向下，144°..154° 扇向左中主舞台）
    const rLen0 = Math.hypot(w, h) * 1.15;
    ctx.fillStyle = `rgba(${VERMILION}, ${isMobile ? 0.032 : 0.055})`;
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

    // 克制的透视放射速度线
    const rays = isMobile ? [134, 152, 170] : [128, 140, 152, 164, 176];
    for (let idx = 0; idx < rays.length; idx++) {
      const rad = (rays[idx] * Math.PI) / 180;
      const isRed = idx % 2 === 0;
      ctx.strokeStyle = isRed
        ? `rgba(${VERMILION}, ${(0.22 * alphaScale).toFixed(3)})`
        : `rgba(${BONE}, ${(0.1 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = isRed ? 1.25 : 0.85;
      if (!isRed && idx === 3) ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(rad) * 28, oy + Math.sin(rad) * 28);
      ctx.lineTo(ox + Math.cos(rad) * rLen0, oy + Math.sin(rad) * rLen0);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 塔尖同心断续无线电波传播弧（无缝缓入缓出向外传播）
    const arcCount = isMobile ? 3 : 5;
    const arcGap = isMobile ? 96 : 80;
    const rMin = 64;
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
        ? Math.max(0.18, 0.44 - normIdx * 0.036)
        : Math.max(0.1, 0.24 - normIdx * 0.018);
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

  const drawProunSlabsAndWedge = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    scroll: number,
  ) => {
    const { isMobile, angle, pt } = getTatlinTrussGeometry(w, h);
    const scrollShift = (scroll - 0.5) * (isMobile ? 16 : 30);
    const pulseShift = mechEase(now * 0.00044) * 14;

    const drawProunSlab = (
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
      ctx.fillStyle = `rgba(${SHADOW}, 0.85)`;
      ctx.fillRect(-sw * 0.5 + shadowOff, -sh * 0.5 + shadowOff, sw, sh);
      ctx.fillStyle = fill;
      ctx.fillRect(-sw * 0.5, -sh * 0.5, sw, sh);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-sw * 0.5, -sh * 0.5, sw, sh);
      ctx.restore();
    };

    ctx.save();

    // 右上利西茨基锐角红楔（横插钢塔上段，完全避开中央文字与封面）
    if (!isMobile) {
      const [wTipX, wTipY] = pt(0.84, -0.35);
      const tipX = wTipX - scrollShift * 0.45;
      const tipY = wTipY + scrollShift * 0.14;
      const topY = h * 0.14;
      const botY = h * 0.27;
      ctx.fillStyle = `rgba(${SHADOW}, 0.78)`;
      tracePoly(ctx, [
        [w, topY + 6],
        [tipX + 6, tipY + 6],
        [w, botY + 6],
      ]);
      ctx.fill();

      ctx.fillStyle = `rgba(${VERMILION}, 0.78)`;
      tracePoly(ctx, [
        [w, topY],
        [tipX, tipY],
        [w, botY],
      ]);
      ctx.fill();
      ctx.strokeStyle = `rgba(${BONE}, 0.56)`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.strokeStyle = `rgba(${VERMILION}, 0.52)`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - 38, tipY + 14);
      ctx.stroke();
    }

    // 主信号红悬臂巨梁（平涂锐利 + 滚动联动）
    const [bCx, bCy] = pt(0.56, 0.25);
    drawProunSlab(
      bCx + pulseShift * 0.55 - scrollShift * 0.5,
      bCy + scrollShift * 0.42,
      isMobile ? 132 : 210,
      isMobile ? 26 : 38,
      angle + Math.PI * 0.5,
      `rgba(${VERMILION}, ${isMobile ? 0.32 : 0.88})`,
      `rgba(${BONE}, ${isMobile ? 0.34 : 0.72})`,
      8,
    );

    // 骨白轴测副梁
    const [wCx, wCy] = pt(0.36, -0.35);
    drawProunSlab(
      wCx - pulseShift * 0.4 + scrollShift * 0.35,
      wCy - scrollShift * 0.3,
      isMobile ? 102 : 162,
      isMobile ? 18 : 24,
      angle + Math.PI * 0.5,
      `rgba(${BONE}, ${isMobile ? 0.26 : 0.78})`,
      `rgba(${VERMILION}, ${isMobile ? 0.32 : 0.82})`,
      6,
    );

    // 上部炭灰工业方体 + 信号红内芯
    const [gCx, gCy] = pt(0.76, -0.15);
    const gShiftY = pulseShift * 0.4 + scrollShift * 0.28;
    drawProunSlab(
      gCx,
      gCy + gShiftY,
      isMobile ? 48 : 74,
      isMobile ? 48 : 74,
      0.18,
      "rgba(32, 34, 38, 0.92)",
      `rgba(${BONE}, 0.62)`,
      7,
    );
    ctx.save();
    ctx.translate(gCx, gCy + gShiftY);
    ctx.rotate(0.18);
    ctx.fillStyle = `rgba(${VERMILION}, 0.92)`;
    ctx.fillRect(-10, -10, 20, 20);
    ctx.restore();

    ctx.restore();
  };

  const drawDynamicHudAndHalftone = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    rx: number,
    now: number,
    scroll: number,
  ) => {
    const isMobile = w < 768;
    ctx.save();

    // 左侧滚动联动赤红游标卡尺指针与百分比读数（信号红）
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

    // 顶部滑动赤红海报游标条
    const slide = mechEase(now * 0.00032) * 18;
    ctx.fillStyle = `rgba(${VERMILION}, 0.9)`;
    ctx.fillRect(
      w * 0.67 + slide,
      Math.round(h * 0.09) - 3,
      Math.max(84, w * 0.1),
      6,
    );

    // 右侧滚动联动垂直骨白游标柱（顶部与中刻统一信号红）
    const rightLineX = Math.round(w * 0.962) + 0.5;
    const barH = Math.round(h * 0.14);
    const trackTop = Math.round(h * 0.14);
    const trackBot = Math.round(h * 0.64);
    const vTop = Math.round(trackTop + (trackBot - trackTop) * scroll);
    ctx.fillStyle = `rgba(${BONE}, 0.42)`;
    ctx.fillRect(rightLineX - 4, vTop, 8, barH);
    ctx.fillStyle = `rgba(${VERMILION}, 0.94)`;
    ctx.fillRect(rightLineX - 4, vTop, 8, 12);
    ctx.fillStyle = `rgba(${VERMILION}, 0.9)`;
    ctx.fillRect(rightLineX - 4, vTop + Math.round(barH * 0.5) - 1, 8, 2);

    // 右侧包豪斯印刷半调波浪点阵（8×4），仅信号红与骨白
    const cols = 8;
    const rows = 4;
    const gap = 14;
    const ox = w - 34 - (cols - 1) * gap;
    const oy = h - (isMobile ? 124 : 154) - (rows - 1) * gap;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wave = 0.5 + 0.5 * Math.sin(now * 0.0018 + c * 0.55 + r * 0.7);
        const rad = 1.35 + wave * 2.4;
        ctx.fillStyle =
          (r + c) % 4 === 0
            ? `rgba(${VERMILION}, ${(0.48 + wave * 0.44).toFixed(3)})`
            : `rgba(${BONE}, ${(0.22 + wave * 0.34).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ox + c * gap, oy + r * gap, rad, 0, Math.PI * 2);
        ctx.fill();
      }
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
    if (w !== cachedW || h !== cachedH) {
      buildStaticCache(w, h);
    }

    const targetScroll = readScrollProgress();
    if (advance) {
      const ease = 1 - Math.pow(0.84, Math.max(dt, 0.25));
      smoothedScroll += (targetScroll - smoothedScroll) * ease;
    } else {
      smoothedScroll = targetScroll;
    }

    if (staticCanvas) {
      ctx.drawImage(staticCanvas, 0, 0, w, h);
    } else {
      drawMonumentalBackdrop(ctx, w, h);
      drawStaticProtractorDial(ctx, w, h);
      drawStaticTatlinTrussAndCables(ctx, w, h);
      drawStaticEdgeFraming(ctx, w, h);
    }

    const rx = getRulerX(w);
    const { isMobile, angle, apexX, apexY } = getTatlinTrussGeometry(w, h);
    drawSteppingProtractorPointer(ctx, w, h, now, smoothedScroll, advance);
    drawFuturistBroadcast(ctx, w, h, apexX, apexY, now, advance);
    drawBroadcastCollar(ctx, apexX, apexY, angle, isMobile);
    drawProunSlabsAndWedge(ctx, w, h, now, smoothedScroll);
    drawDynamicHudAndHalftone(ctx, w, h, rx, now, smoothedScroll);

    // 构成主义复合漂浮构件（利西茨基红楔 / 套印双块 / 铆接拉杆 / 切割半圆 / 印刷套准靶标 / 工业折箭）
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

      // 中央阅读通道平滑降透，避免干扰白色正文
      const distToCenter = Math.abs(p.x - w * 0.47) / Math.max(1, w * 0.25);
      const centerFactor =
        distToCenter >= 1 ? 1 : 0.24 + 0.76 * (distToCenter * distToCenter);
      const pulse = advance ? 0.92 + 0.08 * Math.sin(now * 0.001 + p.phase) : 1;
      const a = Math.min(0.95, p.alpha * centerFactor * pulse);
      const sh = Math.min(0.72, a * 0.85);
      const s = p.size;

      ctx.save();
      ctx.translate(p.x, p.y);

      if (p.kind === 0) {
        // 0. 利西茨基锐角红楔 + 平衡尾杆（顺行进方向突刺）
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

        // 锐利骨白尾线与小锚块
        ctx.strokeStyle = `rgba(${BONE}, ${(a * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(-s * 1.45, 0);
        ctx.lineTo(s * 0.55, 0);
        ctx.stroke();
        ctx.fillStyle = `rgba(${BONE}, ${(a * 0.78).toFixed(3)})`;
        ctx.fillRect(-s * 1.55, -1.5, 3, 3);
      } else if (p.kind === 1) {
        // 1. 错位丝网套印 Proun 双色块面（硬边偏移投影 + 骨白/红错位叠印）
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

        // 错位信号红小套印块
        const rw = s * 0.58;
        const rh = s * 0.58;
        ctx.fillStyle = `rgba(${p.solidRed ? VERMILION : BONE}, ${(a * 0.9).toFixed(3)})`;
        ctx.fillRect(bw * 0.14, -bh * 0.78, rw, rh);
        ctx.strokeStyle = `rgba(${p.solidRed ? BONE : VERMILION}, ${(a * 0.65).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.strokeRect(bw * 0.14, -bh * 0.78, rw, rh);
      } else if (p.kind === 2) {
        // 2. 斜向钢构拉杆 + 双端空心铆接座 + 中心信号红节点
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

        // 中段细骨白交叉短肋
        ctx.strokeStyle = `rgba(${BONE}, ${(a * 0.62).toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(-s * 0.35, -3.5);
        ctx.lineTo(-s * 0.35, 3.5);
        ctx.moveTo(s * 0.35, -3.5);
        ctx.lineTo(s * 0.35, 3.5);
        ctx.stroke();

        // 双端方框铆座
        ctx.fillStyle = "rgba(18, 16, 16, 0.95)";
        ctx.strokeStyle = `rgba(${BONE}, ${(a * 0.8).toFixed(3)})`;
        ctx.lineWidth = 1.0;
        for (const ex of [-hl, hl]) {
          ctx.fillRect(ex - 2.5, -2.5, 5, 5);
          ctx.strokeRect(ex - 2.5, -2.5, 5, 5);
        }
        // 中心信号红菱形铆钉
        ctx.save();
        ctx.rotate(Math.PI * 0.25);
        ctx.fillStyle = `rgba(${VERMILION}, ${a.toFixed(3)})`;
        ctx.fillRect(-2.2, -2.2, 4.4, 4.4);
        ctx.restore();
      } else if (p.kind === 3) {
        // 3. 至上主义切割半圆 + 贯穿切线（无发光哑光平涂）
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

        // 延伸切线与对侧小红刻
        ctx.beginPath();
        ctx.moveTo(-rad * 1.6, 0);
        ctx.lineTo(rad * 1.6, 0);
        ctx.stroke();
        ctx.fillStyle = `rgba(${VERMILION}, ${a.toFixed(3)})`;
        ctx.fillRect(rad * 0.3, 2, 4, 2.5);
      } else if (p.kind === 4) {
        // 4. 丝网印刷套准靶标（圆环 + 悬伸十字 + 红象限弧）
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

        // 套准象限信号红短弧与红芯
        ctx.strokeStyle = `rgba(${VERMILION}, ${(a * 0.92).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, rad, -Math.PI * 0.5, 0);
        ctx.stroke();
        ctx.fillStyle = `rgba(${VERMILION}, ${a.toFixed(3)})`;
        ctx.fillRect(-1.5, -1.5, 3, 3);
      } else {
        // 5. 工业导向双折箭（》形构成主义海报指引符）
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

  return { resize, render };
}
