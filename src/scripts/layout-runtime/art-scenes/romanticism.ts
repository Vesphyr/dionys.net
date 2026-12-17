import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type StormStar = {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
};

type StormParticle = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
  phase: number;
  kind: 0 | 1; // 0: windswept storm streak, 1: golden twilight spark
};

type CloudPuff = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  vx: number;
  alpha: number;
  warm: boolean;
};

export function createRomanticismScene(): SceneRenderer {
  let stars: StormStar[] = [];
  let constellationEdges: Array<[number, number]> = [];
  let particles: StormParticle[] = [];
  let clouds: CloudPuff[] = [];

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1818);

    stars = Array.from({ length: isMobile ? 30 : 64 }, () => ({
      x: rand() * w,
      y: rand() * h * 0.45,
      r: 0.6 + rand() * 1.4,
      phase: rand() * Math.PI * 2,
      speed: 0.0012 + rand() * 0.0022,
    }));

    constellationEdges = [];
    const starLimit = Math.min(stars.length, 24);
    for (let i = 0; i < starLimit; i++) {
      for (let j = i + 1; j < starLimit; j++) {
        const dx = stars[i].x - stars[j].x;
        const dy = stars[i].y - stars[j].y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 2200 && d2 < 24000) {
          constellationEdges.push([i, j]);
        }
      }
    }

    clouds = Array.from({ length: isMobile ? 7 : 14 }, (_, i) => ({
      x: rand() * w,
      y: h * (0.08 + rand() * 0.34),
      rx: w * (0.16 + rand() * 0.22),
      ry: h * (0.06 + rand() * 0.08),
      vx: 0.14 + rand() * 0.24,
      alpha: 0.08 + rand() * 0.1,
      warm: i % 3 === 0,
    }));

    particles = Array.from({ length: isMobile ? 48 : 98 }, (_, i) => ({
      x: rand() * w,
      y: rand() * h,
      r: 0.9 + rand() * 1.8,
      vx: 1.25 + rand() * 2.1,
      vy: 0.28 + rand() * 0.56,
      len: 18 + rand() * 34,
      alpha: 0.18 + rand() * 0.44,
      phase: rand() * Math.PI * 2,
      kind: (i % 3 === 0 ? 1 : 0) as 0 | 1,
    }));
  };

  const drawTurnerHorizon = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    dt: number,
    advance: boolean,
  ) => {
    // 1. 高空星辰、银色星座连线与秘法新月光环（弗里德里希星月夜空）
    for (const s of stars) {
      const tw = 0.35 + 0.65 * Math.sin(now * s.speed + s.phase);
      ctx.fillStyle = `rgba(232, 238, 250, ${(0.62 * tw).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 柔和星座连线（连接相邻亮星，勾勒雾海上空的星象秘图）
    if (constellationEdges.length > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(184, 214, 248, 0.14)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      for (const [i, j] of constellationEdges) {
        ctx.moveTo(stars[i].x, stars[i].y);
        ctx.lineTo(stars[j].x, stars[j].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 左上夜空秘法弯月与缓慢旋转的月相星环
    const moonX = w * 0.16;
    const moonY = h * 0.18;
    const moonR = Math.min(w, h) * 0.042;
    const moonBreath = 0.78 + 0.22 * Math.sin(now * 0.0006);
    ctx.save();
    ctx.translate(moonX, moonY);
    const moonAura = ctx.createRadialGradient(
      0,
      0,
      moonR * 0.2,
      0,
      0,
      moonR * 4.2,
    );
    moonAura.addColorStop(
      0,
      `rgba(255, 232, 182, ${(0.28 * moonBreath).toFixed(3)})`,
    );
    moonAura.addColorStop(
      0.45,
      `rgba(154, 194, 242, ${(0.12 * moonBreath).toFixed(3)})`,
    );
    moonAura.addColorStop(1, "rgba(12, 20, 32, 0)");
    ctx.fillStyle = moonAura;
    ctx.beginPath();
    ctx.arc(0, 0, moonR * 4.2, 0, Math.PI * 2);
    ctx.fill();

    // 旋转月相符文细环
    ctx.save();
    ctx.rotate(now * 0.00009);
    ctx.strokeStyle = `rgba(242, 212, 154, ${(0.34 * moonBreath).toFixed(3)})`;
    ctx.lineWidth = 0.9;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, moonR * 1.95, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, moonR * 1.52, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(182, 214, 248, ${(0.26 * moonBreath).toFixed(3)})`;
    ctx.stroke();
    ctx.restore();

    // 新月本体（两圆相切弧线）
    ctx.fillStyle = `rgba(255, 242, 208, ${(0.88 * moonBreath).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, moonR, 0.35, Math.PI * 1.65, false);
    ctx.quadraticCurveTo(
      -moonR * 0.22,
      0,
      Math.cos(0.35) * moonR,
      Math.sin(0.35) * moonR,
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. 透纳式破云琥珀金曦与偶尔掠过远空的风暴微雷光晕
    const sunX = w * (0.56 + 0.03 * Math.sin(now * 0.0002));
    const sunY = h * 0.32;
    const sunBreath = 0.84 + 0.16 * Math.sin(now * 0.00055);
    const sunRadius = Math.max(w, h) * 0.55;

    const horizon = ctx.createRadialGradient(
      sunX,
      sunY,
      0,
      sunX,
      sunY,
      sunRadius,
    );
    horizon.addColorStop(
      0,
      `rgba(255, 214, 146, ${(0.34 * sunBreath).toFixed(3)})`,
    );
    horizon.addColorStop(
      0.28,
      `rgba(232, 152, 86, ${(0.22 * sunBreath).toFixed(3)})`,
    );
    horizon.addColorStop(
      0.58,
      `rgba(116, 86, 118, ${(0.12 * sunBreath).toFixed(3)})`,
    );
    horizon.addColorStop(1, "rgba(12, 20, 32, 0)");
    ctx.fillStyle = horizon;
    ctx.fillRect(0, 0, w, h);

    // 极柔和的远空云层雷光呼吸（周期约 11 秒，绝不刺眼）
    const flashCycle = (now * 0.00009) % 1;
    const thunder =
      flashCycle > 0.94
        ? Math.sin(((flashCycle - 0.94) / 0.06) * Math.PI) * 0.12
        : 0;
    if (thunder > 0.005) {
      const thGrad = ctx.createRadialGradient(
        w * 0.24,
        h * 0.16,
        0,
        w * 0.24,
        h * 0.16,
        w * 0.45,
      );
      thGrad.addColorStop(0, `rgba(178, 212, 255, ${thunder.toFixed(4)})`);
      thGrad.addColorStop(1, "rgba(178, 212, 255, 0)");
      ctx.fillStyle = thGrad;
      ctx.fillRect(0, 0, w, h * 0.6);
    }

    // 3. 缓缓漂移的风暴浓云团
    const warmCloudSprite = getGlowSprite(
      "romantic-cloud-warm",
      [
        [0, "rgba(244, 178, 108, 1)"],
        [0.6, "rgba(122, 92, 104, 0.48)"],
        [1, "rgba(18, 28, 42, 0)"],
      ],
      128,
    );
    const coolCloudSprite = getGlowSprite(
      "romantic-cloud-cool",
      [
        [0, "rgba(42, 64, 92, 1)"],
        [0.65, "rgba(22, 34, 52, 0.48)"],
        [1, "rgba(12, 20, 32, 0)"],
      ],
      128,
    );
    for (const c of clouds) {
      if (advance) {
        c.x += c.vx * dt;
        if (c.x - c.rx > w) c.x = -c.rx;
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(1, c.ry / c.rx);
      drawGlowSprite(
        ctx,
        c.warm ? warmCloudSprite : coolCloudSprite,
        0,
        0,
        c.rx,
        c.warm ? c.alpha * 1.15 : c.alpha * 1.45,
      );
      ctx.restore();
    }
  };

  const drawSeaOfFog = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 4 层汹涌流动的云海雾浪（由远及近，顶缘镶着破云暮光亮边）
    const layers = [
      {
        baseY: h * 0.54,
        amp: 34,
        speed: 0.00022,
        freq: 0.0021,
        topRgb: "242, 184, 118",
        topAlpha: 0.14,
        rimAlpha: 0.34,
      },
      {
        baseY: h * 0.65,
        amp: 42,
        speed: 0.00034,
        freq: 0.0017,
        topRgb: "126, 162, 204",
        topAlpha: 0.18,
        rimAlpha: 0.24,
      },
      {
        baseY: h * 0.77,
        amp: 36,
        speed: 0.00048,
        freq: 0.0024,
        topRgb: "74, 110, 152",
        topAlpha: 0.24,
        rimAlpha: 0.16,
      },
      {
        baseY: h * 0.89,
        amp: 26,
        speed: 0.00062,
        freq: 0.003,
        topRgb: "38, 62, 92",
        topAlpha: 0.32,
        rimAlpha: 0.1,
      },
    ];

    const step = Math.max(36, Math.round(w / 32));
    for (const layer of layers) {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + step; x += step) {
        const wave =
          Math.sin(x * layer.freq + now * layer.speed) * layer.amp +
          Math.cos(x * layer.freq * 0.58 - now * layer.speed * 0.72) *
            (layer.amp * 0.48);
        ctx.lineTo(x, layer.baseY + wave);
      }
      ctx.lineTo(w, h);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, layer.baseY - layer.amp, 0, h);
      grad.addColorStop(0, `rgba(${layer.topRgb}, ${layer.topAlpha})`);
      grad.addColorStop(
        0.55,
        `rgba(${layer.topRgb}, ${(layer.topAlpha * 0.42).toFixed(3)})`,
      );
      grad.addColorStop(1, "rgba(8, 13, 21, 0)");
      ctx.fillStyle = grad;
      ctx.fill();

      // 雾浪 crest 的破云金边
      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const wave =
          Math.sin(x * layer.freq + now * layer.speed) * layer.amp +
          Math.cos(x * layer.freq * 0.58 - now * layer.speed * 0.72) *
            (layer.amp * 0.48);
        if (x === 0) ctx.moveTo(x, layer.baseY + wave);
        else ctx.lineTo(x, layer.baseY + wave);
      }
      ctx.strokeStyle = `rgba(248, 206, 146, ${layer.rimAlpha})`;
      ctx.lineWidth = 1.25;
      ctx.stroke();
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
    drawTurnerHorizon(ctx, w, h, now, dt, advance);
    drawSeaOfFog(ctx, w, h, now);

    // 阵风斜掠的银蓝微雨丝与暮光火星
    const sparkSprite = getGlowSprite("romantic-spark", [
      [0, "rgba(252, 204, 134, 1)"],
      [0.4, "rgba(232, 162, 92, 0.34)"],
      [1, "rgba(232, 162, 92, 0)"],
    ]);
    const gust = 1 + 0.38 * Math.sin(now * 0.00055);
    ctx.lineCap = "round";
    for (const p of particles) {
      if (advance) {
        p.x = (p.x + p.vx * gust * dt + w) % w;
        p.y = (p.y + p.vy * dt + h) % h;
      }

      const pulse = 0.58 + 0.42 * Math.sin(now * 0.0014 + p.phase);
      const a = p.alpha * pulse;

      if (p.kind === 0) {
        const tx = p.x - p.vx * p.len * 0.72;
        const ty = p.y - p.vy * p.len * 0.72;
        const mx = (p.x + tx) * 0.5;
        const my = (p.y + ty) * 0.5;
        ctx.lineWidth = 1.05;
        ctx.strokeStyle = `rgba(196, 222, 250, ${(a * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(mx, my);
        ctx.stroke();

        ctx.strokeStyle = `rgba(196, 222, 250, ${(a * 0.32).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      } else {
        drawGlowSprite(ctx, sparkSprite, p.x, p.y, p.r * 5.2, a);
      }
    }
  };

  return { resize, render };
}
