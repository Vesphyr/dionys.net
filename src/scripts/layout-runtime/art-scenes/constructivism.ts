import { createRng, type SceneRenderer } from "./types";

type PrintPrimitive = {
  x: number;
  y: number;
  size: number;
  speed: number;
  dir: 1 | -1;
  axis: 0 | 1; // 0: horizontal, 1: vertical
  alpha: number;
  kind: 0 | 1 | 2; // 0: vermilion triangle, 1: bone square, 2: hollow drafting crosshair
};

// 利西茨基《Proun》× 塔特林钢塔 × 罗德琴科丝网蓝图（零发光、零居中圆盘、滚动画布联动）
const VERMILION = "232, 54, 37"; // #E83625
const BONE = "239, 229, 208"; // #EFE5D0
const STEEL = "108, 118, 132"; // #6C7684
const OCHRE = "212, 162, 58"; // #D4A23A（第四辅色：铆钉与游标微点缀）
const SHADOW = "8, 7, 7";

const MONO_FONT =
  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace';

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

export function createConstructivismScene(): SceneRenderer {
  let prims: PrintPrimitive[] = [];
  let smoothedScroll = readScrollProgress();

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1919);
    const count = isMobile ? 24 : 45;
    prims = Array.from({ length: count }, (_, i) => ({
      x: rand() * w,
      y: rand() * h,
      size: i % 5 === 0 ? 7 + rand() * 4.5 : 3.5 + rand() * 3.5,
      speed: 0.22 + rand() * 0.4,
      dir: (i % 4 < 2 ? 1 : -1) as 1 | -1,
      axis: (i % 2) as 0 | 1,
      alpha: 0.34 + rand() * 0.46,
      kind: (i % 3) as 0 | 1 | 2,
    }));
  };

  const mechEase = (t: number) => {
    const s = Math.sin(t);
    return Math.sign(s) * Math.pow(Math.abs(s), 0.78);
  };

  const drawRightTatlinTrussAndProun = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    scroll: number,
  ) => {
    const isMobile = w < 768;
    ctx.save();

    // 1. 右侧耸立的斜向塔特林双弦工业钢桁架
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

    const pt = (t: number, side: number) => {
      const half = baseHalfW + (topHalfW - baseHalfW) * t;
      return [
        bx0 + dx * t + nx * half * side,
        by0 + dy * t + ny * half * side,
      ] as const;
    };

    // 钢架暗色平涂投影（硬边偏移阴影，零模糊）
    ctx.strokeStyle = `rgba(${SHADOW}, 0.7)`;
    ctx.lineWidth = 4;
    const [sb0x, sb0y] = pt(0, -1);
    const [st0x, st0y] = pt(1, -1);
    ctx.beginPath();
    ctx.moveTo(sb0x + 8, sb0y + 8);
    ctx.lineTo(st0x + 8, st0y + 8);
    ctx.stroke();

    // 双主弦钢梁
    ctx.strokeStyle = `rgba(${STEEL}, 0.72)`;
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
    ctx.strokeStyle = `rgba(${BONE}, 0.34)`;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(bx0, by0);
    ctx.lineTo(tx0, ty0);
    ctx.stroke();

    // X 形精密交叉桁架 + 交替赭黄/骨白铆钉节点
    const bays = 10;
    for (let i = 0; i < bays; i++) {
      const t0 = i / bays;
      const t1 = (i + 1) / bays;
      const [l0x, l0y] = pt(t0, -1);
      const [r0x, r0y] = pt(t0, 1);
      const [l1x, l1y] = pt(t1, -1);
      const [r1x, r1y] = pt(t1, 1);

      ctx.strokeStyle = `rgba(${STEEL}, 0.52)`;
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
        const useOchre = i % 3 === 0;
        ctx.fillStyle = useOchre
          ? `rgba(${OCHRE}, 0.88)`
          : `rgba(${BONE}, 0.55)`;
        const r = useOchre ? 2.4 : 1.7;
        ctx.fillRect(l0x - r, l0y - r, r * 2, r * 2);
        ctx.fillRect(r0x - r, r0y - r, r * 2, r * 2);
      }
    }

    // 2. 与钢塔咬合的利西茨基《Proun》轴测浮动几何块面（时间往复 + 滚动机械视差）
    const angle = Math.atan2(uy, ux);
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

    // 3. 右上利西茨基锐角红楔（横插钢塔上段，完全避开中央文字与封面）
    if (!isMobile) {
      const [wTipX, wTipY] = pt(0.84, -0.35);
      const tipX = wTipX - scrollShift * 0.45;
      const tipY = wTipY + scrollShift * 0.14;
      const topY = h * 0.14;
      const botY = h * 0.27;
      ctx.fillStyle = `rgba(${SHADOW}, 0.78)`;
      ctx.beginPath();
      ctx.moveTo(w, topY + 6);
      ctx.lineTo(tipX + 6, tipY + 6);
      ctx.lineTo(w, botY + 6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = `rgba(${VERMILION}, 0.78)`;
      ctx.beginPath();
      ctx.moveTo(w, topY);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(w, botY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(${BONE}, 0.56)`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 延伸锐利制图张力线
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

    // 4. 克制的工业蓝图工程编号（仅桌面端显示，单行避开红楔）
    if (!isMobile) {
      ctx.font = `600 9.5px ${MONO_FONT}`;
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillStyle = `rgba(${BONE}, 0.42)`;
      ctx.fillText(
        "FIG. 01 // AXIS 17° · № 1924",
        w - 52,
        Math.round(h * 0.09) + 12,
      );
    }

    ctx.restore();
  };

  const drawLeftRulerAndCaliper = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scroll: number,
  ) => {
    const isMobile = w < 768;
    ctx.save();

    // 左侧全高垂直建筑刻度尺
    const rx = Math.round(Math.min(w * 0.022, 30)) + 0.5;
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

    // 左下角紧凑装订脊红楔（严格收拢在 x <= 38px，不遮挡侧栏「分类」与返回顶部）
    const spineW = Math.min(38, Math.max(24, w * 0.026));
    const tipY = h - 46;
    ctx.fillStyle = `rgba(${SHADOW}, 0.76)`;
    ctx.beginPath();
    ctx.moveTo(0, h - 92 + 4);
    ctx.lineTo(spineW + 4, tipY + 4);
    ctx.lineTo(0, h + 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = `rgba(${VERMILION}, 0.86)`;
    ctx.beginPath();
    ctx.moveTo(0, h - 92);
    ctx.lineTo(spineW, tipY);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(${BONE}, 0.58)`;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // 滚动联动：左侧赤红游标卡尺指针
    const minY = 76;
    const maxY = Math.max(minY + 40, h - 108);
    const cy = Math.round(minY + (maxY - minY) * scroll) + 0.5;
    ctx.fillStyle = `rgba(${VERMILION}, 0.94)`;
    ctx.beginPath();
    ctx.moveTo(rx, cy);
    ctx.lineTo(rx - 8, cy - 4.5);
    ctx.lineTo(rx - 8, cy + 4.5);
    ctx.closePath();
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
      ctx.fillStyle = `rgba(${OCHRE}, 0.78)`;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(String(pct).padStart(2, "0"), rx + 2, cy - 3);
    }

    ctx.restore();
  };

  const drawOrthogonalFrameAndHalftone = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    scroll: number,
  ) => {
    const isMobile = w < 768;
    ctx.save();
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

    // 顶部滑动赤红海报游标条
    const slide = mechEase(now * 0.00032) * 18;
    ctx.fillStyle = `rgba(${VERMILION}, 0.9)`;
    ctx.fillRect(
      w * 0.67 + slide,
      Math.round(h * 0.09) - 3,
      Math.max(84, w * 0.1),
      6,
    );

    // 右侧滚动联动垂直骨白游标柱（顶部信号红锁头 + 赭黄中刻）
    const barH = Math.round(h * 0.14);
    const trackTop = Math.round(h * 0.14);
    const trackBot = Math.round(h * 0.64);
    const vTop = Math.round(trackTop + (trackBot - trackTop) * scroll);
    ctx.fillStyle = `rgba(${BONE}, 0.42)`;
    ctx.fillRect(rightLineX - 4, vTop, 8, barH);
    ctx.fillStyle = `rgba(${VERMILION}, 0.94)`;
    ctx.fillRect(rightLineX - 4, vTop, 8, 12);
    ctx.fillStyle = `rgba(${OCHRE}, 0.9)`;
    ctx.fillRect(rightLineX - 4, vTop + Math.round(barH * 0.5) - 1, 8, 2);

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

    // 右侧包豪斯印刷半调波浪点阵（8×4），上移至音乐球上方空白处，32 颗完整外露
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
            : r === 1 && c === cols - 2
              ? `rgba(${OCHRE}, ${(0.52 + wave * 0.36).toFixed(3)})`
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
    const targetScroll = readScrollProgress();
    if (advance) {
      const ease = 1 - Math.pow(0.84, Math.max(dt, 0.25));
      smoothedScroll += (targetScroll - smoothedScroll) * ease;
    } else {
      smoothedScroll = targetScroll;
    }

    drawRightTatlinTrussAndProun(ctx, w, h, now, smoothedScroll);
    drawLeftRulerAndCaliper(ctx, w, h, smoothedScroll);
    drawOrthogonalFrameAndHalftone(ctx, w, h, now, smoothedScroll);

    // 锐利版画矢量小图元（严格沿 X/Y 正交轨道平动，零发光）
    for (const p of prims) {
      if (advance) {
        if (p.axis === 0) p.x = (p.x + p.speed * p.dir * dt + w) % w;
        else p.y = (p.y + p.speed * p.dir * dt + h) % h;
      }
      // 中央文字通道保持极低视觉噪点
      const inCenter = p.x > w * 0.24 && p.x < w * 0.68;
      const a = p.alpha * (inCenter ? 0.34 : 0.88);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 0) {
        ctx.fillStyle = `rgba(${VERMILION}, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 0.65);
        ctx.lineTo(p.size * 0.65, p.size * 0.55);
        ctx.lineTo(-p.size * 0.65, p.size * 0.55);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 1) {
        ctx.fillStyle = `rgba(${BONE}, ${(a * 0.72).toFixed(3)})`;
        ctx.fillRect(
          -p.size * 0.42,
          -p.size * 0.42,
          p.size * 0.84,
          p.size * 0.84,
        );
      } else {
        const hl = p.size * 0.66;
        ctx.strokeStyle = `rgba(${BONE}, ${(a * 0.76).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-hl, 0);
        ctx.lineTo(hl, 0);
        ctx.moveTo(0, -hl);
        ctx.lineTo(0, hl);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  return { resize, render };
}
