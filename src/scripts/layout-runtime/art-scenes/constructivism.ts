import { createRng, type SceneRenderer } from "./types";

type PrintPrimitive = {
  x: number;
  y: number;
  size: number;
  speed: number;
  dir: 1 | -1;
  axis: 0 | 1; // 0: horizontal, 1: vertical
  alpha: number;
  kind: 0 | 1 | 2; // 0: vermilion triangle, 1: bone square, 2: hollow + crosshair
};

// 利西茨基《红楔子攻入白圈》× 塔特林钢塔 × 莫霍利-纳吉舞台光束
const VERMILION = "235, 52, 38"; // #EB3426
const BONE = "242, 234, 217"; // #F2EAD9
const STEEL = "116, 125, 138"; // #747D8A
const CHARCOAL = "24, 22, 22";

export function createConstructivismScene(): SceneRenderer {
  let prims: PrintPrimitive[] = [];

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1919);
    const count = isMobile ? 32 : 65;
    prims = Array.from({ length: count }, (_, i) => ({
      x: rand() * w,
      y: rand() * h,
      size: i % 5 === 0 ? 7 + rand() * 5 : 3.5 + rand() * 4.0,
      speed: 0.24 + rand() * 0.44,
      dir: (i % 4 < 2 ? 1 : -1) as 1 | -1,
      axis: (i % 2) as 0 | 1,
      alpha: 0.32 + rand() * 0.5,
      kind: (i % 3) as 0 | 1 | 2,
    }));
  };

  const mechEase = (t: number) => {
    const s = Math.sin(t);
    return Math.sign(s) * Math.pow(Math.abs(s), 0.78);
  };

  const drawSpotlightBlade = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 莫霍利-纳吉锐利硬边舞台投影光刃（低透明度克制，绝不发糊）
    const shift = Math.sin(now * 0.00026) * w * 0.035;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const g = ctx.createLinearGradient(w * 0.14, 0, w * 0.68, h * 0.92);
    g.addColorStop(0, "rgba(242, 234, 217, 0.11)");
    g.addColorStop(0.55, "rgba(242, 234, 217, 0.045)");
    g.addColorStop(1, "rgba(242, 234, 217, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(w * 0.04 + shift, 0);
    ctx.lineTo(w * 0.26 + shift, 0);
    ctx.lineTo(w * 0.8 + shift * 0.5, h);
    ctx.lineTo(w * 0.44 + shift * 0.5, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const drawPiercingRedWedgeMonument = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 主视觉：偏右开放舞台的分裂石版圆盘 + 利西茨基赤红尖楔强力刺入！
    const cx = w * 0.56;
    const cy = h * 0.44;
    const r = Math.min(w, h) * 0.29;
    const rot = now * 0.000055;
    const thrust = mechEase(now * 0.00048) * 14;

    ctx.save();

    // 1. 分裂石版印刷圆盘（平涂哑光灰钢与骨白切面，绝非发光魔法光环）
    ctx.save();
    ctx.translate(cx, cy);

    // 底层骨白偏心半圆
    ctx.fillStyle = `rgba(${BONE}, 0.1)`;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, Math.PI * 0.65, Math.PI * 1.85);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(${BONE}, 0.42)`;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 右下深炭灰工业切块半圆
    ctx.fillStyle = `rgba(${CHARCOAL}, 0.72)`;
    ctx.beginPath();
    ctx.arc(10, 6, r * 0.84, -Math.PI * 0.18, Math.PI * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(${STEEL}, 0.62)`;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 旋转的赤红/骨白工业齿轮刻弧（局部弧段，保留锐利留白缺口）
    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(${VERMILION}, 0.78)`;
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.07, -0.75, 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.07, 2.35, 3.6);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${BONE}, 0.48)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.15, 0.25, 2.15);
    ctx.stroke();

    for (let i = 0; i < 36; i++) {
      if (i % 9 >= 6) continue; // 故意留白形成构成主义工业缺口
      const a = (i / 36) * Math.PI * 2;
      const major = i % 3 === 0;
      const r0 = r * (major ? 0.96 : 1.0);
      const r1 = r * 1.05;
      ctx.strokeStyle = major
        ? `rgba(${VERMILION}, 0.74)`
        : `rgba(${BONE}, 0.36)`;
      ctx.lineWidth = major ? 2.0 : 1.0;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();

    // 精密制图十字刻度线
    ctx.strokeStyle = `rgba(${BONE}, 0.22)`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-r * 1.32, 0);
    ctx.lineTo(r * 1.32, 0);
    ctx.moveTo(0, -r * 1.32);
    ctx.lineTo(0, r * 1.32);
    ctx.stroke();
    ctx.restore();

    // 2. 经典《红楔子》：从左下角直刺分裂圆盘中心的炽烈朱红锐角巨楔！
    const dx = cx - w * 0.08;
    const dy = cy - h * 0.92;
    const dLen = Math.hypot(dx, dy) || 1;
    const ux = dx / dLen;
    const uy = dy / dLen;
    const nx = -uy;
    const ny = ux;

    const tipX = cx + ux * (r * 0.14 + thrust);
    const tipY = cy + uy * (r * 0.14 + thrust);
    const baseDist = dLen * 0.92;
    const baseHalfW = Math.min(h * 0.095, 86);
    const b1x = tipX - ux * baseDist + nx * baseHalfW;
    const b1y = tipY - uy * baseDist + ny * baseHalfW;
    const b2x = tipX - ux * baseDist - nx * baseHalfW;
    const b2y = tipY - uy * baseDist - ny * baseHalfW;

    const wedgeGrad = ctx.createLinearGradient(
      (b1x + b2x) * 0.5,
      (b1y + b2y) * 0.5,
      tipX,
      tipY,
    );
    wedgeGrad.addColorStop(0, "rgba(182, 32, 24, 0.22)");
    wedgeGrad.addColorStop(0.55, "rgba(235, 52, 38, 0.42)");
    wedgeGrad.addColorStop(1, "rgba(248, 72, 52, 0.72)");
    ctx.fillStyle = wedgeGrad;
    ctx.beginPath();
    ctx.moveTo(b1x, b1y);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(b2x, b2y);
    ctx.closePath();
    ctx.fill();

    // 双重锐利版画套印描边
    ctx.strokeStyle = `rgba(${BONE}, 0.62)`;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.strokeStyle = `rgba(${VERMILION}, 0.9)`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(b1x - nx * 8, b1y - ny * 8);
    ctx.lineTo(tipX + ux * 18, tipY + uy * 18);
    ctx.stroke();

    // 3. 撞击迸射出的 5 枚锋利几何碎片（位于刺穿点右上方）
    const shards = [
      { dist: 0.42, off: -0.22, w: 36, h: 12, red: true },
      { dist: 0.76, off: 0.14, w: 58, h: 9, red: false },
      { dist: 1.02, off: -0.1, w: 22, h: 22, red: true },
      { dist: 1.24, off: 0.28, w: 46, h: 7, red: false },
      { dist: 0.62, off: -0.44, w: 18, h: 10, red: false },
    ];
    for (let i = 0; i < shards.length; i++) {
      const sh = shards[i];
      const kick = mechEase(now * 0.0005 + i * 0.6) * 8;
      const sx = tipX + ux * (r * sh.dist + kick) + nx * (r * sh.off);
      const sy = tipY + uy * (r * sh.dist + kick) + ny * (r * sh.off);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.atan2(uy, ux) + (i % 2 === 0 ? 0.08 : -0.12));
      ctx.fillStyle = sh.red
        ? `rgba(${VERMILION}, 0.8)`
        : `rgba(${BONE}, 0.42)`;
      ctx.fillRect(-sh.w * 0.5, -sh.h * 0.5, sh.w, sh.h);
      ctx.strokeStyle = `rgba(${BONE}, 0.58)`;
      ctx.lineWidth = 0.9;
      ctx.strokeRect(-sh.w * 0.5, -sh.h * 0.5, sh.w, sh.h);
      ctx.restore();
    }

    ctx.restore();
  };

  const drawOrthogonalFrameAndHalftone = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    ctx.save();
    // 顶部与右侧锐利 90° 架构细线
    ctx.strokeStyle = `rgba(${BONE}, 0.16)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(h * 0.09) + 0.5);
    ctx.lineTo(w, Math.round(h * 0.09) + 0.5);
    ctx.moveTo(Math.round(w * 0.96) + 0.5, 0);
    ctx.lineTo(Math.round(w * 0.96) + 0.5, h);
    ctx.moveTo(Math.round(w * 0.032) + 0.5, 0);
    ctx.lineTo(Math.round(w * 0.032) + 0.5, h);
    ctx.stroke();

    // 顶右赤红实心海报横条（轻微平移）
    const slide = mechEase(now * 0.00034) * 18;
    ctx.fillStyle = `rgba(${VERMILION}, 0.84)`;
    ctx.fillRect(w * 0.68 + slide, h * 0.09 - 3, Math.max(88, w * 0.1), 6);

    // 右侧垂直骨白游标柱
    const vSlide = mechEase(now * 0.00028 + 1.1) * h * 0.06;
    ctx.fillStyle = `rgba(${BONE}, 0.42)`;
    ctx.fillRect(w * 0.96 - 4, h * 0.4 + vSlide, 8, h * 0.16);
    ctx.fillStyle = `rgba(${VERMILION}, 0.9)`;
    ctx.fillRect(w * 0.96 - 4, h * 0.4 + vSlide, 8, 12);

    // 四角标准海报套印 L 形角标
    const arm = 20;
    const pad = 16;
    ctx.strokeStyle = `rgba(${BONE}, 0.52)`;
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

    // 右下包豪斯印刷半调波浪点阵（7×4）
    const cols = 7;
    const rows = 4;
    const gap = 14;
    const ox = w - 34 - (cols - 1) * gap;
    const oy = h - 32 - (rows - 1) * gap;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wave = 0.5 + 0.5 * Math.sin(now * 0.0018 + c * 0.55 + r * 0.7);
        const rad = 1.4 + wave * 2.4;
        ctx.fillStyle =
          (r + c) % 4 === 0
            ? `rgba(${VERMILION}, ${(0.45 + wave * 0.45).toFixed(3)})`
            : `rgba(${BONE}, ${(0.22 + wave * 0.32).toFixed(3)})`;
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
    drawSpotlightBlade(ctx, w, h, now);
    drawPiercingRedWedgeMonument(ctx, w, h, now);
    drawOrthogonalFrameAndHalftone(ctx, w, h, now);

    // 锐利版画矢量小图元（赤红三角、骨白方块、空心十字）
    for (const p of prims) {
      if (advance) {
        if (p.axis === 0) p.x = (p.x + p.speed * p.dir * dt + w) % w;
        else p.y = (p.y + p.speed * p.dir * dt + h) % h;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 0) {
        ctx.fillStyle = `rgba(${VERMILION}, ${(p.alpha * 0.82).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 0.65);
        ctx.lineTo(p.size * 0.65, p.size * 0.55);
        ctx.lineTo(-p.size * 0.65, p.size * 0.55);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 1) {
        ctx.fillStyle = `rgba(${BONE}, ${(p.alpha * 0.6).toFixed(3)})`;
        ctx.fillRect(
          -p.size * 0.42,
          -p.size * 0.42,
          p.size * 0.84,
          p.size * 0.84,
        );
      } else {
        const hl = p.size * 0.68;
        ctx.strokeStyle = `rgba(${BONE}, ${(p.alpha * 0.66).toFixed(3)})`;
        ctx.lineWidth = 1.15;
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
