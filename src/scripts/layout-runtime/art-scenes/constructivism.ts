import { createRng, type SceneRenderer } from "./types";

type VectorGlyph = {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
  phase: number;
  kind: 0 | 1 | 2 | 3; // 0: solid vermilion square, 1: bone crosshair +, 2: hollow steel rect, 3: red chevron
};

type RailLine = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  speed: number;
  phase: number;
  red: boolean;
};

// 构成主义经典红黑米白海报色板（零金色、零柔和仙尘）
const VERMILION = "230, 57, 43"; // #E6392B
const BONE = "237, 231, 217"; // #EDE7D9
const STEEL = "116, 128, 144"; // #748090

export function createConstructivismScene(): SceneRenderer {
  let glyphs: VectorGlyph[] = [];
  let rails: RailLine[] = [];

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1922);

    const count = isMobile ? 38 : 75;
    glyphs = Array.from({ length: count }, (_, i) => ({
      x: rand() * w,
      y: rand() * h,
      size: i % 4 === 0 ? 7 + rand() * 7 : 3.5 + rand() * 5.0,
      speed: 0.35 + rand() * 0.72,
      alpha: 0.28 + rand() * 0.48,
      phase: rand() * Math.PI * 2,
      kind: (i % 4) as 0 | 1 | 2 | 3,
    }));

    // 严格平行的构成主义对角结构轨（约 -28°）
    rails = [
      {
        x0: -0.06 * w,
        y0: 0.96 * h,
        x1: 0.98 * w,
        y1: 0.34 * h,
        speed: 0.16,
        phase: 0.08,
        red: true,
      },
      {
        x0: -0.06 * w,
        y0: 0.74 * h,
        x1: 1.04 * w,
        y1: 0.08 * h,
        speed: 0.125,
        phase: 0.46,
        red: false,
      },
      {
        x0: 0.12 * w,
        y0: 1.06 * h,
        x1: 1.06 * w,
        y1: 0.5 * h,
        speed: 0.145,
        phase: 0.78,
        red: false,
      },
      {
        x0: -0.04 * w,
        y0: 0.44 * h,
        x1: 0.78 * w,
        y1: -0.06 * h,
        speed: 0.185,
        phase: 0.26,
        red: true,
      },
    ];
  };

  const drawOpticalLightBlades = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 锐利硬边斜向光学投影刀刃（非模糊光团）
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    const blades = [
      {
        cx: 0.34,
        cy: 0.58,
        len: 1.4,
        thick: 0.085,
        rgb: BONE,
        alpha: 0.085,
        phase: 0.0,
      },
      {
        cx: 0.62,
        cy: 0.34,
        len: 1.3,
        thick: 0.055,
        rgb: VERMILION,
        alpha: 0.11,
        phase: 2.2,
      },
      {
        cx: 0.48,
        cy: 0.72,
        len: 1.25,
        thick: 0.04,
        rgb: BONE,
        alpha: 0.065,
        phase: 4.1,
      },
    ];

    const axisAngle = -0.49; // ~ -28°
    for (const b of blades) {
      const shift = Math.sin(now * 0.00028 + b.phase) * w * 0.06;
      const pulse = 0.8 + 0.2 * Math.sin(now * 0.00055 + b.phase);
      const halfL = w * b.len * 0.5;
      const halfT = Math.min(h * b.thick, 82) * 0.5;

      ctx.save();
      ctx.translate(w * b.cx + shift, h * b.cy);
      ctx.rotate(axisAngle);
      const grad = ctx.createLinearGradient(-halfL, 0, halfL, 0);
      grad.addColorStop(0, `rgba(${b.rgb}, 0)`);
      grad.addColorStop(
        0.25,
        `rgba(${b.rgb}, ${(b.alpha * pulse).toFixed(4)})`,
      );
      grad.addColorStop(
        0.75,
        `rgba(${b.rgb}, ${(b.alpha * 0.8 * pulse).toFixed(4)})`,
      );
      grad.addColorStop(1, `rgba(${b.rgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(-halfL, -halfT, halfL * 2, halfT * 2);
      ctx.restore();
    }

    ctx.restore();
  };

  const drawProunKineticBars = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 利西茨基《Proun》风格沿 -28° 主轴律动滑动的红/骨白/冷钢建筑块面
    const axisAngle = -0.49;
    const bars = [
      {
        x: 0.18,
        y: 0.72,
        len: 420,
        th: 44,
        amp: 34,
        spd: 0.00032,
        ph: 0.0,
        rgb: VERMILION,
        fillA: 0.34,
        strokeRgb: BONE,
        strokeA: 0.42,
      },
      {
        x: 0.36,
        y: 0.46,
        len: 540,
        th: 18,
        amp: 48,
        spd: 0.00024,
        ph: 1.5,
        rgb: BONE,
        fillA: 0.16,
        strokeRgb: BONE,
        strokeA: 0.56,
      },
      {
        x: 0.68,
        y: 0.28,
        len: 360,
        th: 58,
        amp: 28,
        spd: 0.00029,
        ph: 3.1,
        rgb: VERMILION,
        fillA: 0.28,
        strokeRgb: VERMILION,
        strokeA: 0.78,
      },
      {
        x: 0.56,
        y: 0.66,
        len: 480,
        th: 26,
        amp: 42,
        spd: 0.00021,
        ph: 4.3,
        rgb: STEEL,
        fillA: 0.28,
        strokeRgb: BONE,
        strokeA: 0.38,
      },
      {
        x: 0.22,
        y: 0.22,
        len: 290,
        th: 12,
        amp: 30,
        spd: 0.00035,
        ph: 5.5,
        rgb: VERMILION,
        fillA: 0.58,
        strokeRgb: BONE,
        strokeA: 0.4,
      },
    ];

    ctx.save();
    for (const b of bars) {
      const slide = Math.sin(now * b.spd + b.ph) * b.amp;
      const ox = w * b.x + Math.cos(axisAngle) * slide;
      const oy = h * b.y + Math.sin(axisAngle) * slide;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(axisAngle);

      const scale = Math.min(1, w / 1280);
      const len = b.len * scale;
      const th = b.th * scale;

      ctx.fillStyle = `rgba(${b.rgb}, ${b.fillA})`;
      ctx.beginPath();
      ctx.moveTo(-len * 0.5, -th * 0.5);
      ctx.lineTo(len * 0.5, -th * 0.5);
      ctx.lineTo(len * 0.5 - th * 0.6, th * 0.5);
      ctx.lineTo(-len * 0.5 - th * 0.6, th * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(${b.strokeRgb}, ${b.strokeA})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 锐利端头强调线
      ctx.strokeStyle = `rgba(${VERMILION}, 0.85)`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(len * 0.5, -th * 0.5);
      ctx.lineTo(len * 0.5 - th * 0.6, th * 0.5);
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  };

  const drawCornerFlywheel = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 非对称右上角裁切机械飞轮弧（绝不在画面中央画圆！）
    const cx = w * 0.94;
    const cy = h * 0.08;
    const r = Math.min(w, h) * 0.36;
    const rot = now * 0.00009;

    ctx.save();
    ctx.translate(cx, cy);

    // 反向旋转的粗笔触赤红与骨白机械弧
    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(${VERMILION}, 0.62)`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.3, 2.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r, 3.2, 4.9);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${BONE}, 0.38)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0.8, 3.8);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-rot * 1.4);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const major = i % 3 === 0;
      const r0 = r * (major ? 0.84 : 0.89);
      const r1 = r * 0.95;
      ctx.strokeStyle = major
        ? `rgba(${VERMILION}, 0.78)`
        : `rgba(${BONE}, 0.34)`;
      ctx.lineWidth = major ? 2.2 : 1.0;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  };

  const drawRailsAndHalftone = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 对角桁架导轨 + 高对比度信号段疾驰
    for (const r of rails) {
      ctx.strokeStyle = r.red
        ? `rgba(${VERMILION}, 0.24)`
        : `rgba(${BONE}, 0.16)`;
      ctx.lineWidth = r.red ? 1.1 : 0.85;
      ctx.beginPath();
      ctx.moveTo(r.x0, r.y0);
      ctx.lineTo(r.x1, r.y1);
      ctx.stroke();

      const t = (now * 0.001 * r.speed + r.phase) % 1;
      const t0 = Math.max(0, t - 0.1);
      const sx = r.x0 + (r.x1 - r.x0) * t0;
      const sy = r.y0 + (r.y1 - r.y0) * t0;
      const ex = r.x0 + (r.x1 - r.x0) * t;
      const ey = r.y0 + (r.y1 - r.y0) * t;
      ctx.strokeStyle = r.red
        ? `rgba(${VERMILION}, 0.92)`
        : `rgba(${BONE}, 0.86)`;
      ctx.lineWidth = r.red ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }

    // 右下包豪斯印刷半调点阵（6×4）
    const cols = 6;
    const rows = 4;
    const gap = 16;
    const ox = w - 28 - (cols - 1) * gap;
    const oy = h - 28 - (rows - 1) * gap;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const pulse =
          0.35 + 0.65 * Math.abs(Math.sin(now * 0.0014 + c * 0.45 + r * 0.7));
        const rad = (r + c) % 3 === 0 ? 2.8 : 1.7;
        ctx.fillStyle =
          (r + c) % 4 === 0
            ? `rgba(${VERMILION}, ${(0.72 * pulse).toFixed(3)})`
            : `rgba(${BONE}, ${(0.38 * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ox + c * gap, oy + r * gap, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 左右极外缘机械红白刻度条（避开侧栏文字）
    const ticks = 18;
    const stepY = 14;
    const startY = h * 0.5 - (ticks - 1) * stepY * 0.5;
    for (const side of [-1, 1]) {
      for (let i = 0; i < ticks; i++) {
        const len =
          4 +
          12 *
            Math.abs(Math.sin(now * 0.0018 + i * 0.6 + (side < 0 ? 0 : 1.6))) *
            (i % 4 === 0 ? 1 : 0.48);
        const y = startY + i * stepY;
        ctx.fillStyle =
          i % 4 === 0
            ? `rgba(${VERMILION}, 0.72)`
            : `rgba(${BONE}, ${i % 2 === 0 ? 0.36 : 0.18})`;
        if (side < 0) ctx.fillRect(6, y, len, 2.0);
        else ctx.fillRect(w - 6 - len, y, len, 2.0);
      }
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
    drawOpticalLightBlades(ctx, w, h, now);
    drawProunKineticBars(ctx, w, h, now);
    drawCornerFlywheel(ctx, w, h, now);
    drawRailsAndHalftone(ctx, w, h, now);

    // 严格平行的 -28° 锐利矢量印刷图元（无任何模糊发光圆球！）
    const axisX = Math.cos(-0.49);
    const axisY = Math.sin(-0.49);
    for (const g of glyphs) {
      if (advance) {
        g.x = (g.x + axisX * g.speed * dt + w) % w;
        g.y = (g.y + axisY * g.speed * dt + h) % h;
      }
      const a = g.alpha * (0.62 + 0.38 * Math.sin(now * 0.0016 + g.phase));
      ctx.save();
      ctx.translate(g.x, g.y);

      if (g.kind === 0) {
        // 实心赤红微方块
        ctx.fillStyle = `rgba(${VERMILION}, ${(a * 0.78).toFixed(3)})`;
        ctx.fillRect(-g.size * 0.5, -g.size * 0.5, g.size, g.size);
      } else if (g.kind === 1) {
        // 骨白套印十字准星 +
        const hLen = g.size * 0.72;
        ctx.strokeStyle = `rgba(${BONE}, ${(a * 0.74).toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(-hLen, 0);
        ctx.lineTo(hLen, 0);
        ctx.moveTo(0, -hLen);
        ctx.lineTo(0, hLen);
        ctx.stroke();
      } else if (g.kind === 2) {
        // 空心冷钢工程矩形
        ctx.strokeStyle = `rgba(${STEEL}, ${(a * 0.76).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.strokeRect(
          -g.size * 0.7,
          -g.size * 0.42,
          g.size * 1.4,
          g.size * 0.84,
        );
      } else {
        // 赤红直角折标 >
        ctx.rotate(-0.49);
        ctx.strokeStyle = `rgba(${VERMILION}, ${(a * 0.76).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-g.size * 0.4, -g.size * 0.5);
        ctx.lineTo(g.size * 0.4, 0);
        ctx.lineTo(-g.size * 0.4, g.size * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  return { resize, render };
}
