import { createRng, type SceneRenderer } from "./types";

type GoldLeaf = {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  tumble: number;
  tumbleSpeed: number;
  alpha: number;
  phase: number;
  swirlAmp: number;
  swirlFreq: number;
  kind: 0 | 1 | 2; // 0: tumbling gold foil, 1: crimson ember, 2: soft candle bokeh
};

export function createBaroqueScene(): SceneRenderer {
  let leaves: GoldLeaf[] = [];

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const count = isMobile ? 52 : 112;
    const rand = createRng(1642);

    leaves = Array.from({ length: count }, (_, i) => ({
      x: rand() * w,
      y: rand() * h,
      size: i % 9 === 0 ? 14 + rand() * 24 : 2.6 + rand() * 5.2,
      vx: 0.32 + rand() * 0.56,
      vy: 0.18 + rand() * 0.36,
      angle: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 0.045,
      tumble: rand() * Math.PI * 2,
      tumbleSpeed: 0.02 + rand() * 0.04,
      alpha: i % 9 === 0 ? 0.08 + rand() * 0.1 : 0.32 + rand() * 0.56,
      phase: rand() * Math.PI * 2,
      swirlAmp: 0.45 + rand() * 0.8,
      swirlFreq: 0.001 + rand() * 0.0012,
      kind: (i % 9 === 0 ? 2 : i % 4 === 0 ? 1 : 0) as 0 | 1 | 2,
    }));
  };

  const drawBerniniGlory = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 贝尔尼尼/凡尔赛式太阳光辉放射（源自左上穹顶，向整页倾泻戏剧性巴洛克金光）
    const ox = w * 0.08;
    const oy = h * 0.06;
    const maxLen = Math.hypot(w, h) * 1.12;
    const rayCount = 18;
    const breath = 0.8 + 0.2 * Math.sin(now * 0.00065);
    const pivot = Math.sin(now * 0.00024) * 0.06;

    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // 1. 剧场光源核心金晕
    const sun = ctx.createRadialGradient(
      ox,
      oy,
      0,
      ox,
      oy,
      Math.max(w, h) * 0.62,
    );
    sun.addColorStop(0, `rgba(255, 224, 138, ${(0.34 * breath).toFixed(3)})`);
    sun.addColorStop(0.28, `rgba(232, 166, 62, ${(0.18 * breath).toFixed(3)})`);
    sun.addColorStop(0.62, `rgba(164, 48, 28, ${(0.08 * breath).toFixed(3)})`);
    sun.addColorStop(1, "rgba(18, 6, 6, 0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // 2. 放射状鎏金圣光束（宽窄交替，宛如贝尔尼尼铜鎏金射线）
    for (let i = 0; i < rayCount; i++) {
      const baseAngle = -0.15 + (i / (rayCount - 1)) * 1.78 + pivot;
      const spread = i % 2 === 0 ? 0.036 : 0.016;
      const rayPulse = 0.55 + 0.45 * Math.sin(now * 0.0009 + i * 0.72);
      const a = (i % 2 === 0 ? 0.13 : 0.085) * rayPulse * breath;

      const x1 = ox + Math.cos(baseAngle - spread) * maxLen;
      const y1 = oy + Math.sin(baseAngle - spread) * maxLen;
      const x2 = ox + Math.cos(baseAngle + spread) * maxLen;
      const y2 = oy + Math.sin(baseAngle + spread) * maxLen;

      const grad = ctx.createLinearGradient(
        ox,
        oy,
        ox + Math.cos(baseAngle) * maxLen * 0.82,
        oy + Math.sin(baseAngle) * maxLen * 0.82,
      );
      grad.addColorStop(0, `rgba(255, 220, 128, ${a.toFixed(4)})`);
      grad.addColorStop(0.45, `rgba(228, 162, 62, ${(a * 0.36).toFixed(4)})`);
      grad.addColorStop(1, "rgba(228, 162, 62, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    }

    // 2.5. 宫廷黄金炼金星盘法阵（与贝尔尼尼圣光同源缓慢旋动）
    const sealR = Math.min(w, h) * 0.28;
    ctx.save();
    ctx.translate(ox + w * 0.08, oy + h * 0.1);
    ctx.rotate(now * 0.00008);
    for (const ratio of [1.0, 0.9, 0.62]) {
      ctx.beginPath();
      ctx.arc(0, 0, sealR * ratio, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 224, 136, ${(0.28 * breath).toFixed(3)})`;
      ctx.lineWidth = ratio === 1 ? 1.4 : 0.9;
      ctx.stroke();
    }
    // 八芒太阳炼金星芒
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = i % 2 === 0 ? sealR * 0.88 : sealR * 0.34;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = `rgba(252, 212, 118, ${(0.34 * breath).toFixed(3)})`;
    ctx.lineWidth = 1.05;
    ctx.stroke();
    ctx.restore();

    // 3. 丝绒底部缓慢游走的鎏金流光带（S 形巴洛克丝带）
    for (let r = 0; r < 2; r++) {
      ctx.beginPath();
      const baseY = h * (0.34 + r * 0.38);
      for (let x = 0; x <= w; x += 36) {
        const y =
          baseY +
          Math.sin(x * 0.004 + now * 0.00065 + r * 2.4) * 58 +
          Math.cos(x * 0.002 - now * 0.0004) * 28;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const ribGrad = ctx.createLinearGradient(0, baseY - 60, w, baseY + 60);
      ribGrad.addColorStop(0, "rgba(244, 198, 94, 0)");
      ribGrad.addColorStop(0.35, "rgba(248, 208, 114, 0.16)");
      ribGrad.addColorStop(0.65, "rgba(218, 122, 58, 0.13)");
      ribGrad.addColorStop(1, "rgba(244, 198, 94, 0)");
      ctx.strokeStyle = ribGrad;
      ctx.lineWidth = r === 0 ? 2.2 : 1.4;
      ctx.stroke();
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
    drawBerniniGlory(ctx, w, h, now);

    // 3D 翻面闪烁的巴洛克金箔雨、朱红烛火与暖金散景光斑
    for (const p of leaves) {
      if (advance) {
        const swirlX = Math.sin(now * p.swirlFreq + p.phase) * p.swirlAmp;
        const swirlY = Math.cos(now * p.swirlFreq * 0.85 + p.phase) * 0.26;
        p.x = (p.x + (p.vx + swirlX * 0.45) * dt + w) % w;
        p.y = (p.y + (p.vy + swirlY) * dt + h) % h;
        p.angle += p.spin * dt;
        p.tumble += p.tumbleSpeed * dt;
      }

      if (p.kind === 2) {
        // 剧场深景柔焦暖金烛光散景
        const pulse = 0.65 + 0.35 * Math.sin(now * 0.001 + p.phase);
        const a = p.alpha * pulse;
        const bokeh = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
        bokeh.addColorStop(0, `rgba(255, 214, 118, ${a.toFixed(3)})`);
        bokeh.addColorStop(
          0.55,
          `rgba(226, 146, 56, ${(a * 0.45).toFixed(3)})`,
        );
        bokeh.addColorStop(1, "rgba(226, 146, 56, 0)");
        ctx.fillStyle = bokeh;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      const glint = 0.35 + 0.65 * Math.abs(Math.sin(p.tumble));
      const a = p.alpha * glint;

      if (p.kind === 0) {
        // 3D 翻滚的鎏金箔片（带亮白镜面反光瞬间）
        const flip = 0.22 + 0.78 * Math.abs(Math.cos(p.tumble));
        const specular = flip > 0.9;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = specular
          ? `rgba(255, 246, 206, ${Math.min(1, a * 1.15).toFixed(3)})`
          : `rgba(244, 198, 96, ${(a * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 0.7);
        ctx.lineTo(p.size * 0.48 * flip, 0);
        ctx.lineTo(0, p.size * 0.7);
        ctx.lineTo(-p.size * 0.48 * flip, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        const halo = ctx.createRadialGradient(
          p.x,
          p.y,
          0,
          p.x,
          p.y,
          p.size * 2.4,
        );
        halo.addColorStop(0, `rgba(250, 206, 108, ${(a * 0.42).toFixed(3)})`);
        halo.addColorStop(1, "rgba(250, 206, 108, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 猩红天鹅绒烛火火星
        const radius = p.size * 2.2;
        const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
        halo.addColorStop(0, `rgba(242, 118, 76, ${a.toFixed(3)})`);
        halo.addColorStop(0.45, `rgba(202, 54, 40, ${(a * 0.32).toFixed(3)})`);
        halo.addColorStop(1, "rgba(202, 54, 40, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  return { resize, render };
}
