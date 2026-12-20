import { createRng, type SceneRenderer } from "./types";

type PrintGlyph = {
  x: number;
  y: number;
  size: number;
  speed: number;
  axis: 0 | 1; // 0: strictly horizontal, 1: strictly vertical (90° Manhattan motion)
  dir: 1 | -1;
  alpha: number;
  kind: 0 | 1 | 2; // 0: solid matte vermilion square, 1: bone + cross, 2: hollow slate square
};

// 1920s 包豪斯 / 构成主义哑光石版海报色板（零斜线、零霓虹发光、零金色）
const VERMILION = "217, 56, 41"; // #D93829
const BONE = "232, 224, 207"; // #E8E0CF
const SLATE = "92, 96, 104"; // #5C6068

export function createConstructivismScene(): SceneRenderer {
  let glyphs: PrintGlyph[] = [];

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1928);
    const count = isMobile ? 22 : 42;
    glyphs = Array.from({ length: count }, (_, i) => ({
      x: rand() * w,
      y: rand() * h,
      size: i % 5 === 0 ? 6 + rand() * 4 : 3.5 + rand() * 3.5,
      speed: 0.22 + rand() * 0.42,
      axis: (i % 2) as 0 | 1,
      dir: (i % 4 < 2 ? 1 : -1) as 1 | -1,
      alpha: 0.3 + rand() * 0.48,
      kind: (i % 3) as 0 | 1 | 2,
    }));
  };

  // 平滑带短暂停顿感的机械正交往复缓动
  const mechanicalEase = (t: number) => {
    const s = Math.sin(t);
    return Math.sign(s) * Math.pow(Math.abs(s), 0.78);
  };

  const drawOrthogonalGrid = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const vLines = [0.03, 0.24, 0.72, 0.965];
    const hLines = [0.1, 0.44, 0.86];

    ctx.save();
    ctx.strokeStyle = `rgba(${BONE}, 0.13)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const vx of vLines) {
      const x = Math.round(w * vx) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (const hy of hLines) {
      const y = Math.round(h * hy) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // 印刷裁切角标（┌ ┐ └ ┘）与交点微方块
    const pulse = 0.55 + 0.45 * Math.sin(now * 0.0012);
    for (let i = 0; i < vLines.length; i++) {
      for (let j = 0; j < hLines.length; j++) {
        const ix = Math.round(w * vLines[i]);
        const iy = Math.round(h * hLines[j]);
        const isRed = (i + j) % 2 === 0;
        ctx.fillStyle = isRed
          ? `rgba(${VERMILION}, ${(0.72 * pulse).toFixed(3)})`
          : `rgba(${BONE}, 0.42)`;
        ctx.fillRect(ix - 2.5, iy - 2.5, 5, 5);
      }
    }

    // 四角标准海报套印 L 形角标
    const arm = 18;
    const pad = 16;
    ctx.strokeStyle = `rgba(${BONE}, 0.42)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    // TL
    ctx.moveTo(pad, pad + arm);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + arm, pad);
    // TR
    ctx.moveTo(w - pad - arm, pad);
    ctx.lineTo(w - pad, pad);
    ctx.lineTo(w - pad, pad + arm);
    // BL
    ctx.moveTo(pad, h - pad - arm);
    ctx.lineTo(pad, h - pad);
    ctx.lineTo(pad + arm, h - pad);
    // BR
    ctx.moveTo(w - pad - arm, h - pad);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(w - pad, h - pad - arm);
    ctx.stroke();
    ctx.restore();
  };

  const drawKineticMonoliths = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 6 组严格沿水平 / 垂直轨道机械平移的哑光海报色块
    ctx.save();

    // 1. 右上赤红横梁（水平平移）
    const trShift = mechanicalEase(now * 0.00038) * w * 0.025;
    const trX = w * 0.72 + trShift;
    const trY = h * 0.1;
    const trW = w * 0.245;
    const trH = Math.min(34, h * 0.038);
    ctx.fillStyle = `rgba(${VERMILION}, 0.34)`;
    ctx.fillRect(trX, trY, trW, trH);
    ctx.strokeStyle = `rgba(${BONE}, 0.48)`;
    ctx.lineWidth = 1;
    ctx.strokeRect(trX + 0.5, trY + 0.5, trW, trH);

    // 2. 右上骨白竖向对冲柱（垂直平移）
    const tcShift = mechanicalEase(now * 0.00031 + 1.2) * h * 0.022;
    ctx.fillStyle = `rgba(${BONE}, 0.14)`;
    ctx.fillRect(w * 0.965 - 14, h * 0.06 + tcShift, 14, h * 0.24);
    ctx.fillStyle = `rgba(${VERMILION}, 0.65)`;
    ctx.fillRect(w * 0.965 - 14, h * 0.06 + tcShift, 14, 6);

    // 3. 左下阶梯赤红与炭灰建筑块（水平微移，半透明置底不遮挡文字）
    const blShift = mechanicalEase(now * 0.00028 + 2.4) * w * 0.016;
    ctx.fillStyle = `rgba(${VERMILION}, 0.26)`;
    ctx.fillRect(0 + blShift * 0.4, h * 0.86, w * 0.18, h * 0.055);
    ctx.fillStyle = `rgba(${SLATE}, 0.3)`;
    ctx.fillRect(w * 0.03 - blShift * 0.3, h * 0.915, w * 0.11, h * 0.055);
    ctx.strokeStyle = `rgba(${VERMILION}, 0.62)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.86 + 0.5);
    ctx.lineTo(w * 0.24, h * 0.86 + 0.5);
    ctx.stroke();

    // 4. 右侧骨白垂直结构柱（垂直滑动）
    const rvShift = mechanicalEase(now * 0.00025 + 0.7) * h * 0.06;
    const rvX = w * 0.965 - 4;
    const rvY = h * 0.44 + rvShift;
    ctx.fillStyle = `rgba(${BONE}, 0.36)`;
    ctx.fillRect(rvX, rvY, 8, h * 0.18);
    ctx.fillStyle = `rgba(${VERMILION}, 0.85)`;
    ctx.fillRect(rvX, rvY, 8, 12);

    // 5. 顶部水平赤红细游标条（沿 y = 0.10 水平滑行）
    const railPos = 0.24 + (0.5 + 0.5 * Math.sin(now * 0.00035)) * 0.42;
    ctx.fillStyle = `rgba(${VERMILION}, 0.82)`;
    ctx.fillRect(w * railPos, h * 0.1 - 2, Math.max(54, w * 0.06), 4);

    // 6. 底部水平板岩悬挑条（沿 y = 0.86 水平滑行）
    const bPos = 0.46 + (0.5 + 0.5 * Math.cos(now * 0.00029)) * 0.22;
    const bW = w * 0.14;
    ctx.fillStyle = `rgba(${SLATE}, 0.42)`;
    ctx.fillRect(w * bPos, h * 0.86 - 6, bW, 6);
    ctx.fillStyle = `rgba(${BONE}, 0.72)`;
    ctx.fillRect(w * bPos, h * 0.86 - 6, 18, 6);

    ctx.restore();
  };

  const drawSuprematistGraphic = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 右侧实心哑光赤红圆点（至上主义标志符号，零虚化零光晕）沿水平骨白轨道往复滑动
    const railX0 = w * 0.73;
    const railX1 = w * 0.94;
    const railY = h * 0.86;
    const dotX =
      railX0 + (railX1 - railX0) * (0.5 + 0.5 * Math.sin(now * 0.00048));

    ctx.save();
    ctx.strokeStyle = `rgba(${BONE}, 0.44)`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(railX0, railY);
    ctx.lineTo(railX1, railY);
    ctx.stroke();

    ctx.fillStyle = `rgba(${VERMILION}, 0.9)`;
    ctx.beginPath();
    ctx.arc(dotX, railY, 11, 0, Math.PI * 2);
    ctx.fill();

    // 右下包豪斯阶梯横条韵律堆叠（6 条平直哑光水平条）
    const baseRight = Math.round(w * 0.955);
    const baseY = Math.round(h * 0.73);
    for (let i = 0; i < 6; i++) {
      const wave = 0.52 + 0.48 * Math.sin(now * 0.0014 + i * 0.65);
      const maxLen = 28 + (i % 3) * 18;
      const len = Math.round(12 + maxLen * wave);
      const y = baseY + i * 11;
      ctx.fillStyle =
        i === 0 || i === 3
          ? `rgba(${VERMILION}, 0.78)`
          : i % 2 === 0
            ? `rgba(${BONE}, 0.54)`
            : `rgba(${SLATE}, 0.62)`;
      ctx.fillRect(baseRight - len, y, len, 4);
    }

    // 顶部右侧建筑毫米标尺刻度（严格水平垂直）
    const rulerX = Math.round(w * 0.72);
    const rulerY = Math.round(h * 0.1 + 42);
    const ticks = 28;
    const step = Math.max(8, Math.floor((w * 0.24) / ticks));
    ctx.fillStyle = `rgba(${BONE}, 0.34)`;
    for (let i = 0; i < ticks; i++) {
      const major = i % 5 === 0;
      const th = major ? 9 : 4;
      ctx.fillRect(rulerX + i * step, rulerY, 1, th);
    }

    // 左右最外缘极细垂直印刷色标（完全避开侧栏文字）
    const edgeBars = 14;
    const edgeStep = 18;
    const edgeStart = h * 0.5 - (edgeBars - 1) * edgeStep * 0.5;
    for (let i = 0; i < edgeBars; i++) {
      const y = edgeStart + i * edgeStep;
      const active = Math.sin(now * 0.0016 + i * 0.5) > 0.25 ? 1.0 : 0.42;
      const len = i % 4 === 0 ? 12 : 6;
      ctx.fillStyle =
        i % 4 === 0
          ? `rgba(${VERMILION}, ${(0.76 * active).toFixed(3)})`
          : `rgba(${BONE}, ${(0.32 * active).toFixed(3)})`;
      ctx.fillRect(4, y, len, 2);
      ctx.fillRect(w - 4 - len, y, len, 2);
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
    drawOrthogonalGrid(ctx, w, h, now);
    drawKineticMonoliths(ctx, w, h, now);
    drawSuprematistGraphic(ctx, w, h, now);

    // 严格水平/垂直（曼哈顿正交）移动的锐利印刷图元（零虚化、零斜飞）
    for (const g of glyphs) {
      if (advance) {
        if (g.axis === 0) {
          g.x = (g.x + g.speed * g.dir * dt + w) % w;
        } else {
          g.y = (g.y + g.speed * g.dir * dt + h) % h;
        }
      }
      ctx.save();
      ctx.translate(Math.round(g.x), Math.round(g.y));
      if (g.kind === 0) {
        ctx.fillStyle = `rgba(${VERMILION}, ${(g.alpha * 0.85).toFixed(3)})`;
        ctx.fillRect(-g.size * 0.5, -g.size * 0.5, g.size, g.size);
      } else if (g.kind === 1) {
        const hl = g.size * 0.72;
        ctx.strokeStyle = `rgba(${BONE}, ${(g.alpha * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-hl, 0);
        ctx.lineTo(hl, 0);
        ctx.moveTo(0, -hl);
        ctx.lineTo(0, hl);
        ctx.stroke();
      } else {
        ctx.strokeStyle = `rgba(${SLATE}, ${(g.alpha * 0.8).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.strokeRect(
          -g.size * 0.55,
          -g.size * 0.55,
          g.size * 1.1,
          g.size * 1.1,
        );
      }
      ctx.restore();
    }
  };

  return { resize, render };
}
