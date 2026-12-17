import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type GothicMote = {
  x: number;
  y: number;
  r: number;
  vy: number;
  alpha: number;
  phase: number;
  speed: number;
  swayAmp: number;
  swayFreq: number;
  kind: 0 | 1 | 2 | 3; // 0: candle gold, 1: ruby glass, 2: sapphire glass, 3: sharp cross star
};

type IncenseWisp = {
  x: number;
  y: number;
  radius: number;
  vy: number;
  phase: number;
  amp: number;
  alpha: number;
};

const STAINED_GLASS_COLORS = [
  "196, 36, 74", // Cathedral Ruby
  "78, 96, 212", // Chartres Sapphire
  "142, 54, 178", // Royal Amethyst
  "224, 174, 88", // Liturgical Gold
];

export function createGothicScene(): SceneRenderer {
  let motes: GothicMote[] = [];
  let wisps: IncenseWisp[] = [];
  let cachedPetalRadius = -1;
  let cachedPetalCtx: CanvasRenderingContext2D | null = null;
  let cachedPetalGrads: CanvasGradient[] = [];

  const getWispSprite = () =>
    getGlowSprite(
      "gothic-wisp",
      [
        [0, "rgba(182, 166, 206, 1)"],
        [1, "rgba(182, 166, 206, 0)"],
      ],
      128,
    );

  const getMoteSprite = (kind: GothicMote["kind"]) => {
    if (kind === 1) {
      return getGlowSprite("gothic-mote-ruby", [
        [0, "rgba(236, 98, 134, 1)"],
        [0.38, "rgba(236, 98, 134, 0.32)"],
        [1, "rgba(236, 98, 134, 0)"],
      ]);
    }
    if (kind === 2) {
      return getGlowSprite("gothic-mote-sapphire", [
        [0, "rgba(128, 152, 246, 1)"],
        [0.38, "rgba(128, 152, 246, 0.32)"],
        [1, "rgba(128, 152, 246, 0)"],
      ]);
    }
    return getGlowSprite("gothic-mote-gold", [
      [0, "rgba(238, 218, 182, 1)"],
      [0.38, "rgba(238, 218, 182, 0.32)"],
      [1, "rgba(238, 218, 182, 0)"],
    ]);
  };

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const moteCount = isMobile ? 48 : 96;
    const rand = createRng(1319);

    motes = Array.from({ length: moteCount }, (_, i) => ({
      x: rand() * w,
      y: rand() * h,
      r: 1.0 + rand() * 2.4,
      vy: -(0.16 + rand() * 0.34),
      alpha: 0.28 + rand() * 0.54,
      phase: rand() * Math.PI * 2,
      speed: 0.001 + rand() * 0.0014,
      swayAmp: 0.14 + rand() * 0.3,
      swayFreq: 0.0006 + rand() * 0.0009,
      kind: (i % 6 === 0 ? 3 : i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as
        0 | 1 | 2 | 3,
    }));

    const wispCount = isMobile ? 6 : 12;
    wisps = Array.from({ length: wispCount }, () => {
      const radius = 90 + rand() * 140;
      return {
        x: rand() * w,
        y: rand() * (h + radius * 2) - radius,
        radius,
        vy: -(0.1 + rand() * 0.18),
        phase: rand() * Math.PI * 2,
        amp: 24 + rand() * 44,
        alpha: 0.035 + rand() * 0.045,
      };
    });
  };

  const drawRoseWindow = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const cx = w * 0.5;
    const cy = Math.min(h * 0.27, 255);
    const radius = Math.min(w * 0.32, h * 0.44, 380);
    const slowRot = now * 0.000045;
    const shimmer = 0.9 + 0.1 * Math.sin(now * 0.00045);

    ctx.save();
    ctx.translate(cx, cy);

    // 1. 玫瑰花窗背后的彩色透光光晕
    const aura = ctx.createRadialGradient(
      0,
      0,
      radius * 0.05,
      0,
      0,
      radius * 1.35,
    );
    aura.addColorStop(0, `rgba(222, 168, 96, ${(0.22 * shimmer).toFixed(3)})`);
    aura.addColorStop(
      0.32,
      `rgba(186, 38, 78, ${(0.24 * shimmer).toFixed(3)})`,
    );
    aura.addColorStop(
      0.65,
      `rgba(82, 58, 168, ${(0.14 * shimmer).toFixed(3)})`,
    );
    aura.addColorStop(1, "rgba(12, 8, 20, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.35, 0, Math.PI * 2);
    ctx.fill();

    // 2. 十二瓣彩绘玻璃花窗（随时间缓慢流转折射光）
    const petals = 12;
    if (
      cachedPetalCtx !== ctx ||
      Math.abs(radius - cachedPetalRadius) > 0.5 ||
      cachedPetalGrads.length !== petals
    ) {
      cachedPetalCtx = ctx;
      cachedPetalRadius = radius;
      cachedPetalGrads = Array.from({ length: petals }, (_, i) => {
        const a0 = (i / petals) * Math.PI * 2;
        const a1 = ((i + 1) / petals) * Math.PI * 2;
        const mid = (a0 + a1) * 0.5;
        const color = STAINED_GLASS_COLORS[i % STAINED_GLASS_COLORS.length];
        const pGrad = ctx.createRadialGradient(
          Math.cos(mid) * radius * 0.5,
          Math.sin(mid) * radius * 0.5,
          0,
          0,
          0,
          radius,
        );
        pGrad.addColorStop(0, `rgba(${color}, 0.28)`);
        pGrad.addColorStop(1, `rgba(${color}, 0.07)`);
        return pGrad;
      });
    }

    ctx.save();
    ctx.rotate(slowRot);
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2;
      const a1 = ((i + 1) / petals) * Math.PI * 2;
      const mid = (a0 + a1) * 0.5;
      const color = STAINED_GLASS_COLORS[i % STAINED_GLASS_COLORS.length];
      const pulse = 0.85 + 0.15 * Math.sin(now * 0.0005 + i * 0.8);

      // 尖瓣彩窗玻璃片
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * radius * 0.26, Math.sin(a0) * radius * 0.26);
      ctx.quadraticCurveTo(
        Math.cos(mid - 0.11) * radius * 0.68,
        Math.sin(mid - 0.11) * radius * 0.68,
        Math.cos(mid) * radius * 0.94,
        Math.sin(mid) * radius * 0.94,
      );
      ctx.quadraticCurveTo(
        Math.cos(mid + 0.11) * radius * 0.68,
        Math.sin(mid + 0.11) * radius * 0.68,
        Math.cos(a1) * radius * 0.26,
        Math.sin(a1) * radius * 0.26,
      );
      ctx.closePath();

      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = prevAlpha * pulse;
      ctx.fillStyle = cachedPetalGrads[i];
      ctx.fill();
      ctx.globalAlpha = prevAlpha;

      // 铅条与石雕窗棂
      ctx.strokeStyle = `rgba(224, 202, 164, ${(0.38 * shimmer).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 外圈三叶玫瑰孔
      const ox = Math.cos(mid) * radius * 0.76;
      const oy = Math.sin(mid) * radius * 0.76;
      ctx.beginPath();
      ctx.arc(ox, oy, radius * 0.085, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${color}, ${(0.24 * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(232, 212, 178, ${(0.44 * shimmer).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();

    // 3. 反向旋转的内层圣殿几何星轮 + 外环哥特秘法星象法阵
    ctx.save();
    ctx.rotate(-slowRot * 1.4);
    for (const ring of [1.14, 1.08, 0.98, 0.92, 0.58, 0.28, 0.11]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * ring, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(226, 204, 166, ${(ring > 1.05 ? 0.34 : ring > 0.9 ? 0.52 : 0.36).toFixed(3)})`;
      ctx.lineWidth = ring > 0.9 && ring < 1.02 ? 1.8 : 1.0;
      ctx.stroke();
    }
    // 外环 36 道星盘刻度与六芒秘法星阵
    ctx.strokeStyle = `rgba(234, 212, 174, ${(0.38 * shimmer).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r0 = radius * (i % 3 === 0 ? 1.06 : 1.09);
      const r1 = radius * 1.14;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    // 秘法六芒星（双交错三角形）
    for (let offset = 0; offset < 2; offset++) {
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + offset * (Math.PI / 3);
        const x = Math.cos(a) * radius * 1.07;
        const y = Math.sin(a) * radius * 1.07;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(230, 122, 154, ${(0.34 * shimmer).toFixed(3)})`;
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }
    // 四方位新月与星点徽记
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const mx = Math.cos(a) * radius * 1.14;
      const my = Math.sin(a) * radius * 1.14;
      ctx.beginPath();
      ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(246, 224, 182, ${(0.72 * shimmer).toFixed(3)})`;
      ctx.fill();
    }
    // 中心八角尖星
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = i % 2 === 0 ? radius * 0.27 : radius * 0.11;
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(234, 196, 128, ${(0.22 * shimmer).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = "rgba(242, 222, 184, 0.58)";
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  };

  const drawVolumetricBeams = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const shafts = [
      { ox: -0.26, spread: 0.16, rgb: "184, 38, 76", alpha: 0.14, phase: 0.0 },
      { ox: -0.09, spread: 0.15, rgb: "94, 108, 220", alpha: 0.11, phase: 1.4 },
      { ox: 0.04, spread: 0.18, rgb: "234, 198, 134", alpha: 0.11, phase: 2.8 },
      { ox: 0.2, spread: 0.16, rgb: "152, 54, 184", alpha: 0.12, phase: 4.1 },
      { ox: 0.34, spread: 0.14, rgb: "184, 38, 76", alpha: 0.1, phase: 5.2 },
    ];

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const s of shafts) {
      const breath = 0.8 + 0.2 * Math.sin(now * 0.00035 + s.phase);
      const drift = Math.sin(now * 0.00025 + s.phase) * w * 0.025;
      const a = s.alpha * breath;
      const topX = w * 0.5 + s.ox * w * 0.45 + drift * 0.3;
      const botX = w * 0.5 + s.ox * w * 1.45 + drift;
      const halfTop = w * s.spread * 0.22;
      const halfBot = w * s.spread * 0.95;

      const grad = ctx.createLinearGradient(topX, 0, botX, h);
      grad.addColorStop(0, `rgba(${s.rgb}, ${a.toFixed(4)})`);
      grad.addColorStop(0.55, `rgba(${s.rgb}, ${(a * 0.36).toFixed(4)})`);
      grad.addColorStop(1, `rgba(${s.rgb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(topX - halfTop, 0);
      ctx.lineTo(topX + halfTop, 0);
      ctx.lineTo(botX + halfBot, h);
      ctx.lineTo(botX - halfBot, h);
      ctx.closePath();
      ctx.fill();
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
    drawRoseWindow(ctx, w, h, now);
    drawVolumetricBeams(ctx, w, h, now);

    const wispSprite = getWispSprite();

    // 缓缓升腾的教堂乳香轻烟
    for (const wisp of wisps) {
      if (advance) {
        wisp.y += wisp.vy * dt;
        if (wisp.y < -wisp.radius) {
          wisp.y = h + wisp.radius;
        }
      }
      const wx = wisp.x + Math.sin(now * 0.00035 + wisp.phase) * wisp.amp;
      drawGlowSprite(ctx, wispSprite, wx, wisp.y, wisp.radius, wisp.alpha);
    }

    // 垂直摇曳升腾的圣殿烛尘与十字星芒
    for (const p of motes) {
      if (advance) {
        const sway = Math.sin(now * p.swayFreq + p.phase) * p.swayAmp;
        p.x = (p.x + sway * dt + w) % w;
        p.y = (p.y + p.vy * dt + h) % h;
      }

      const pulse = 0.52 + 0.48 * Math.sin(now * p.speed + p.phase);
      const a = p.alpha * pulse;
      const radius = p.r * 4.4;
      drawGlowSprite(ctx, getMoteSprite(p.kind), p.x, p.y, radius, a);

      if (p.kind === 3) {
        const arm = p.r * 5.6 * (0.7 + 0.3 * pulse);
        ctx.strokeStyle = `rgba(252, 240, 214, ${(a * 0.92).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - arm * 1.45);
        ctx.lineTo(p.x, p.y + arm * 1.45);
        ctx.moveTo(p.x - arm * 0.85, p.y);
        ctx.lineTo(p.x + arm * 0.85, p.y);
        ctx.stroke();
      }
    }
  };

  return { resize, render };
}
