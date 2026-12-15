import type { ArtStyleId } from "../../utils/setting-utils";

type MotionParticle = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  speed: number;
  angle: number;
  spin: number;
  swayAmp: number;
  swayFreq: number;
  variant: number;
  length: number;
};

declare global {
  interface Window {
    __goldDustBgRunning?: boolean;
  }
}

function readCurrentArtStyle(): ArtStyleId {
  const attr = document.documentElement.getAttribute("data-art-style");
  if (
    attr === "baroque" ||
    attr === "romanticism" ||
    attr === "art-nouveau" ||
    attr === "gothic"
  ) {
    return attr;
  }
  return "gothic";
}

function createRng(seedValue: number): () => number {
  let seed = seedValue >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function createParticlesForStyle(
  style: ArtStyleId,
  w: number,
  h: number,
): MotionParticle[] {
  const isMobile = w < 768;

  if (style === "gothic") {
    // 哥特：垂直缓缓升腾的教堂烛火与香炉星芒
    const count = isMobile ? 34 : 68;
    const rand = createRng(101);
    return Array.from({ length: count }, (_, i) => ({
      x: rand() * w,
      y: rand() * h,
      r: 0.9 + rand() * 2.1,
      vx: 0,
      vy: -(0.14 + rand() * 0.3),
      alpha: 0.24 + rand() * 0.48,
      phase: rand() * Math.PI * 2,
      speed: 0.0009 + rand() * 0.001,
      angle: 0,
      spin: 0,
      swayAmp: 0.16 + rand() * 0.28,
      swayFreq: 0.0006 + rand() * 0.0008,
      variant: i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0, // 2: 十字星芒, 1: 绯红彩窗点, 0: 香槟烛尘
      length: 0,
    }));
  }

  if (style === "baroque") {
    // 巴洛克：斜射聚光中旋舞翻转的鎏金金箔碎片与丝绒微尘
    const count = isMobile ? 38 : 78;
    const rand = createRng(202);
    return Array.from({ length: count }, (_, i) => ({
      x: rand() * w,
      y: rand() * h,
      r: 1.2 + rand() * 2.6,
      vx: 0.26 + rand() * 0.42,
      vy: 0.14 + rand() * 0.28,
      alpha: 0.26 + rand() * 0.52,
      phase: rand() * Math.PI * 2,
      speed: 0.0018 + rand() * 0.0022,
      angle: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 0.038,
      swayAmp: 0.35 + rand() * 0.55,
      swayFreq: 0.0011 + rand() * 0.001,
      variant: i % 4 === 0 ? 1 : 0, // 1: 朱红烛光点, 0: 旋转鎏金箔片
      length: 3 + rand() * 4.5,
    }));
  }

  if (style === "romanticism") {
    // 浪漫主义：乘风斜掠的风暴微雨细丝与暮光浮尘
    const count = isMobile ? 36 : 74;
    const rand = createRng(303);
    return Array.from({ length: count }, (_, i) => ({
      x: rand() * w,
      y: rand() * h,
      r: 0.8 + rand() * 1.6,
      vx: 0.95 + rand() * 1.45,
      vy: 0.22 + rand() * 0.42,
      alpha: 0.16 + rand() * 0.38,
      phase: rand() * Math.PI * 2,
      speed: 0.001 + rand() * 0.0012,
      angle: 0,
      spin: 0,
      swayAmp: 0.22 + rand() * 0.35,
      swayFreq: 0.0005 + rand() * 0.0006,
      variant: i % 3 === 0 ? 1 : 0, // 1: 破云暮光尘, 0: 斜掠风丝
      length: 14 + rand() * 26,
    }));
  }

  // art-nouveau：穆夏有机藤蔓曲线游弋的鎏金花瓣与祖母绿萤火
  const count = isMobile ? 28 : 56;
  const rand = createRng(404);
  return Array.from({ length: count }, (_, i) => ({
    x: rand() * w,
    y: rand() * h,
    r: 1.4 + rand() * 2.4,
    vx: 0.1 + rand() * 0.22,
    vy: -(0.08 + rand() * 0.18),
    alpha: 0.22 + rand() * 0.44,
    phase: rand() * Math.PI * 2,
    speed: 0.0011 + rand() * 0.0014,
    angle: rand() * Math.PI * 2,
    spin: (rand() - 0.5) * 0.014,
    swayAmp: 0.38 + rand() * 0.52,
    swayFreq: 0.0008 + rand() * 0.0009,
    variant: i % 3 === 0 ? 1 : 0, // 1: 有机金边叶片/花瓣, 0: 翠绿鎏金萤火
    length: 5.5 + rand() * 5.5,
  }));
}

function renderGothic(
  ctx: CanvasRenderingContext2D,
  particles: MotionParticle[],
  w: number,
  h: number,
  now: number,
  dt: number,
  advance: boolean,
): void {
  // 1. 玫瑰花窗投下的缓慢呼吸彩绘光束（自顶部中央向下斜射）
  const beams = [
    {
      offsetX: -w * 0.14,
      spread: w * 0.18,
      rgb: "168, 42, 78",
      baseAlpha: 0.075,
      phase: 0,
    },
    {
      offsetX: 0,
      spread: w * 0.22,
      rgb: "218, 196, 160",
      baseAlpha: 0.06,
      phase: 2.1,
    },
    {
      offsetX: w * 0.15,
      spread: w * 0.17,
      rgb: "102, 56, 148",
      baseAlpha: 0.07,
      phase: 4.2,
    },
  ];

  for (const beam of beams) {
    const breath = 0.65 + 0.35 * Math.sin(now * 0.00045 + beam.phase);
    const alpha = beam.baseAlpha * breath;
    const topX = w * 0.5 + beam.offsetX * 0.35;
    const botX = w * 0.5 + beam.offsetX * 1.45;
    const grad = ctx.createLinearGradient(topX, 0, botX, h * 0.88);
    grad.addColorStop(0, `rgba(${beam.rgb}, ${alpha.toFixed(4)})`);
    grad.addColorStop(0.55, `rgba(${beam.rgb}, ${(alpha * 0.38).toFixed(4)})`);
    grad.addColorStop(1, `rgba(${beam.rgb}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(topX - beam.spread * 0.24, 0);
    ctx.lineTo(topX + beam.spread * 0.24, 0);
    ctx.lineTo(botX + beam.spread * 0.95, h * 0.92);
    ctx.lineTo(botX - beam.spread * 0.95, h * 0.92);
    ctx.closePath();
    ctx.fill();
  }

  // 2. 垂直摇曳升腾的教堂烛火与十字星芒
  for (const p of particles) {
    if (advance) {
      const sway = Math.sin(now * p.swayFreq + p.phase) * p.swayAmp;
      p.x = (p.x + sway * dt + w) % w;
      p.y = (p.y + p.vy * dt + h) % h;
    }

    const pulse = 0.58 + 0.42 * Math.sin(now * p.speed + p.phase);
    const a = p.alpha * pulse;
    const rgb = p.variant === 1 ? "226, 108, 138" : "224, 206, 174";

    const radius = p.r * 3.8;
    const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    halo.addColorStop(0, `rgba(${rgb}, ${a.toFixed(3)})`);
    halo.addColorStop(0.4, `rgba(${rgb}, ${(a * 0.28).toFixed(3)})`);
    halo.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();

    // 尖锐教堂十字星芒（哥特标志性尖锐几何光点）
    if (p.variant === 2) {
      const arm = p.r * 4.4 * (0.75 + 0.25 * pulse);
      ctx.strokeStyle = `rgba(244, 232, 206, ${(a * 0.72).toFixed(3)})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - arm * 1.35);
      ctx.lineTo(p.x, p.y + arm * 1.35);
      ctx.moveTo(p.x - arm * 0.8, p.y);
      ctx.lineTo(p.x + arm * 0.8, p.y);
      ctx.stroke();
    }
  }
}

function renderBaroque(
  ctx: CanvasRenderingContext2D,
  particles: MotionParticle[],
  w: number,
  h: number,
  now: number,
  dt: number,
  advance: boolean,
): void {
  // 1. 卡拉瓦乔式左上角剧场斜射呼吸聚光
  const beamPulse = 0.78 + 0.22 * Math.sin(now * 0.00055);
  const swayOffset = Math.sin(now * 0.00032) * w * 0.05;
  const spotGrad = ctx.createLinearGradient(0, 0, w * 0.72 + swayOffset, h);
  spotGrad.addColorStop(
    0,
    `rgba(246, 198, 96, ${(0.12 * beamPulse).toFixed(4)})`,
  );
  spotGrad.addColorStop(
    0.45,
    `rgba(218, 138, 56, ${(0.045 * beamPulse).toFixed(4)})`,
  );
  spotGrad.addColorStop(1, "rgba(218, 138, 56, 0)");

  ctx.fillStyle = spotGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.34 + swayOffset, 0);
  ctx.lineTo(w * 0.92 + swayOffset, h);
  ctx.lineTo(w * 0.28 + swayOffset, h);
  ctx.closePath();
  ctx.fill();

  // 2. S形旋涡斜向飘落的鎏金箔片（带翻转闪光效果）
  for (const p of particles) {
    if (advance) {
      const swirl = Math.sin(now * p.swayFreq + p.phase) * p.swayAmp;
      const lift = Math.cos(now * p.swayFreq * 0.85 + p.phase) * 0.16;
      p.x = (p.x + (p.vx + swirl * 0.35) * dt + w) % w;
      p.y = (p.y + (p.vy + lift) * dt + h) % h;
      p.angle += p.spin * dt;
    }

    const glint = 0.45 + 0.55 * Math.abs(Math.sin(now * p.speed + p.phase));
    const a = p.alpha * glint;

    if (p.variant === 0) {
      // 旋转菱形/矩形金箔片（模拟巴洛克金箔在聚光下翻面折射）
      const flipScale = 0.28 + 0.72 * Math.abs(Math.cos(p.angle * 1.4));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = `rgba(248, 212, 122, ${(a * 0.88).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, -p.length * 0.55);
      ctx.lineTo(p.length * 0.36 * flipScale, 0);
      ctx.lineTo(0, p.length * 0.55);
      ctx.lineTo(-p.length * 0.36 * flipScale, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.2);
      glow.addColorStop(0, `rgba(246, 200, 102, ${(a * 0.42).toFixed(3)})`);
      glow.addColorStop(1, "rgba(246, 200, 102, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 温暖烛火朱砂微粒
      const radius = p.r * 4.2;
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
      halo.addColorStop(0, `rgba(234, 128, 86, ${(a * 0.92).toFixed(3)})`);
      halo.addColorStop(0.4, `rgba(234, 128, 86, ${(a * 0.28).toFixed(3)})`);
      halo.addColorStop(1, "rgba(234, 128, 86, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function renderRomanticism(
  ctx: CanvasRenderingContext2D,
  particles: MotionParticle[],
  w: number,
  h: number,
  now: number,
  dt: number,
  advance: boolean,
): void {
  // 1. 弗里德里希式缓慢涌动的云海雾浪（三层半透明水平飘移雾带）
  const mistLayers = [
    {
      baseY: h * 0.64,
      amp: 26,
      speed: 0.00024,
      freq: 0.0022,
      rgb: "230, 178, 118",
      alpha: 0.065,
      rimAlpha: 0.16,
    },
    {
      baseY: h * 0.76,
      amp: 34,
      speed: 0.00034,
      freq: 0.0017,
      rgb: "96, 134, 176",
      alpha: 0.095,
      rimAlpha: 0.1,
    },
    {
      baseY: h * 0.88,
      amp: 22,
      speed: 0.00046,
      freq: 0.0026,
      rgb: "54, 82, 114",
      alpha: 0.13,
      rimAlpha: 0.07,
    },
  ];

  const step = Math.max(48, Math.round(w / 24));
  for (const layer of mistLayers) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + step; x += step) {
      const wave =
        Math.sin(x * layer.freq + now * layer.speed) * layer.amp +
        Math.cos(x * layer.freq * 0.55 - now * layer.speed * 0.7) *
          (layer.amp * 0.45);
      ctx.lineTo(x, layer.baseY + wave);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, layer.baseY - layer.amp, 0, h);
    grad.addColorStop(0, `rgba(${layer.rgb}, ${layer.alpha})`);
    grad.addColorStop(1, `rgba(${layer.rgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.fill();

    // 雾浪顶部被破云暮光镶出的微弱亮边
    ctx.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      const wave =
        Math.sin(x * layer.freq + now * layer.speed) * layer.amp +
        Math.cos(x * layer.freq * 0.55 - now * layer.speed * 0.7) *
          (layer.amp * 0.45);
      if (x === 0) ctx.moveTo(x, layer.baseY + wave);
      else ctx.lineTo(x, layer.baseY + wave);
    }
    ctx.strokeStyle = `rgba(240, 198, 138, ${layer.rimAlpha})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 2. 阵风吹拂的斜掠微雨丝与暮光游尘
  const gust = 1 + 0.32 * Math.sin(now * 0.00048);
  for (const p of particles) {
    if (advance) {
      p.x = (p.x + p.vx * gust * dt + w) % w;
      p.y =
        (p.y +
          (p.vy + Math.sin(now * p.swayFreq + p.phase) * p.swayAmp * 0.2) * dt +
          h) %
        h;
    }

    const pulse = 0.6 + 0.4 * Math.sin(now * p.speed + p.phase);
    const a = p.alpha * pulse;

    if (p.variant === 0) {
      // 斜掠风暴细雨/风丝
      const tx = p.x - p.vx * p.length * 0.7;
      const ty = p.y - p.vy * p.length * 0.7;
      const grad = ctx.createLinearGradient(p.x, p.y, tx, ty);
      grad.addColorStop(0, `rgba(176, 206, 238, ${(a * 0.75).toFixed(3)})`);
      grad.addColorStop(1, "rgba(176, 206, 238, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 0.9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    } else {
      // 乘风飘过的暖琥珀暮光尘
      const radius = p.r * 4.5;
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
      halo.addColorStop(0, `rgba(238, 188, 122, ${(a * 0.95).toFixed(3)})`);
      halo.addColorStop(0.4, `rgba(238, 188, 122, ${(a * 0.3).toFixed(3)})`);
      halo.addColorStop(1, "rgba(238, 188, 122, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function renderArtNouveau(
  ctx: CanvasRenderingContext2D,
  particles: MotionParticle[],
  w: number,
  h: number,
  now: number,
  dt: number,
  advance: boolean,
): void {
  // 1. 两侧柔和律动的有机金线波纹光晕（呼应穆夏鞭打藤蔓曲线）
  const vinePulse = 0.65 + 0.35 * Math.sin(now * 0.0006);
  const leftGlow = ctx.createRadialGradient(
    w * 0.06,
    h * (0.48 + 0.08 * Math.sin(now * 0.0004)),
    0,
    w * 0.06,
    h * 0.5,
    w * 0.24,
  );
  leftGlow.addColorStop(
    0,
    `rgba(86, 178, 134, ${(0.09 * vinePulse).toFixed(4)})`,
  );
  leftGlow.addColorStop(1, "rgba(86, 178, 134, 0)");
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, 0, w * 0.35, h);

  const rightGlow = ctx.createRadialGradient(
    w * 0.94,
    h * (0.52 + 0.08 * Math.cos(now * 0.0004)),
    0,
    w * 0.94,
    h * 0.5,
    w * 0.24,
  );
  rightGlow.addColorStop(
    0,
    `rgba(222, 188, 106, ${(0.085 * vinePulse).toFixed(4)})`,
  );
  rightGlow.addColorStop(1, "rgba(222, 188, 106, 0)");
  ctx.fillStyle = rightGlow;
  ctx.fillRect(w * 0.65, 0, w * 0.35, h);

  // 2. 沿8字形有机曲线优雅游弋的鎏金花瓣叶片与翡翠萤火
  for (const p of particles) {
    if (advance) {
      const t = now * p.swayFreq + p.phase;
      const curveX = Math.sin(t) * p.swayAmp;
      const curveY = Math.sin(t * 2) * (p.swayAmp * 0.35);
      p.x = (p.x + (p.vx + curveX * 0.45) * dt + w) % w;
      p.y = (p.y + (p.vy + curveY * 0.45) * dt + h) % h;
      p.angle += p.spin * dt;
    }

    const pulse = 0.55 + 0.45 * Math.sin(now * p.speed + p.phase);
    const a = p.alpha * pulse;

    if (p.variant === 1) {
      // 有机叶形/花瓣剪影（金线描边 + 柔润半透明翠金填充）
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle + Math.sin(now * p.swayFreq + p.phase) * 0.35);
      const len = p.length;
      const wid = len * 0.42;

      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(0, -wid, len, 0);
      ctx.quadraticCurveTo(0, wid, -len, 0);
      ctx.closePath();

      ctx.fillStyle = `rgba(228, 198, 122, ${(a * 0.24).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(238, 208, 134, ${(a * 0.72).toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.restore();
    } else {
      // 温暖翡翠与克里姆特金箔萤火
      const radius = p.r * 5.2;
      const isJade = p.phase > Math.PI;
      const rgb = isJade ? "136, 212, 168" : "238, 206, 122";
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
      halo.addColorStop(0, `rgba(${rgb}, ${(a * 0.95).toFixed(3)})`);
      halo.addColorStop(0.35, `rgba(${rgb}, ${(a * 0.36).toFixed(3)})`);
      halo.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function initGoldDustBackground(): void {
  if (typeof window === "undefined" || window.__goldDustBgRunning) return;

  const canvas = document.getElementById("bg-gold-dust");
  if (!(canvas instanceof HTMLCanvasElement)) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  window.__goldDustBgRunning = true;

  const reducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  let width = 0;
  let height = 0;
  let currentStyle: ArtStyleId = readCurrentArtStyle();
  let particles: MotionParticle[] = [];
  let rafId: number | null = null;
  let lastTime = 0;

  const rebuildParticles = () => {
    currentStyle = readCurrentArtStyle();
    particles = createParticlesForStyle(currentStyle, width, height);
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rebuildParticles();
  };

  const renderFrame = (now: number, advance: boolean) => {
    const dt = lastTime > 0 ? Math.min((now - lastTime) / 16.667, 2.5) : 1;
    lastTime = now;

    ctx.clearRect(0, 0, width, height);

    if (currentStyle === "baroque") {
      renderBaroque(ctx, particles, width, height, now, dt, advance);
    } else if (currentStyle === "romanticism") {
      renderRomanticism(ctx, particles, width, height, now, dt, advance);
    } else if (currentStyle === "art-nouveau") {
      renderArtNouveau(ctx, particles, width, height, now, dt, advance);
    } else {
      renderGothic(ctx, particles, width, height, now, dt, advance);
    }
  };

  const stop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const tick = (now: number) => {
    if (document.hidden || reducedMotionQuery.matches) {
      stop();
      return;
    }
    renderFrame(now, true);
    rafId = requestAnimationFrame(tick);
  };

  const start = () => {
    stop();
    lastTime = 0;
    if (reducedMotionQuery.matches) {
      renderFrame(performance.now(), false);
      return;
    }
    if (!document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
  };

  resize();
  start();

  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      if (reducedMotionQuery.matches) {
        renderFrame(performance.now(), false);
      }
    }, 180);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  });

  reducedMotionQuery.addEventListener("change", () => {
    start();
  });

  const styleObserver = new MutationObserver(() => {
    const nextStyle = readCurrentArtStyle();
    if (nextStyle !== currentStyle) {
      rebuildParticles();
      start();
    }
  });
  styleObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-art-style"],
  });
}
