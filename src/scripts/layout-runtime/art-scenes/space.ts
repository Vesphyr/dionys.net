import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type DeepStar = {
  x: number;
  y: number;
  r: number;
  layer: 0 | 1 | 2; // 0: distant dust, 1: mid spectral, 2: bright 4-point beacon star
  alpha: number;
  phase: number;
  speed: number;
  tone: 0 | 1 | 2 | 3; // 0: ice white, 1: sapphire blue, 2: nebula violet, 3: pale rose
};

type NebulaPuff = {
  nx: number; // normalized anchor x
  ny: number; // normalized anchor y
  rx: number;
  ry: number;
  rot: number;
  alpha: number;
  phase: number;
  driftAmp: number;
  tone: 0 | 1 | 2 | 3; // 0: deep sapphire, 1: turquoise cyan, 2: carina rose-magenta, 3: royal amethyst
};

type SpiralStar = {
  x: number; // local galaxy coords (unit ~1.0)
  y: number;
  size: number;
  alpha: number;
  tone: 0 | 1 | 2; // 0: ice white, 1: blue-cyan, 2: lavender-rose
};

type RingParticle = {
  angle: number;
  radiusMul: number;
  speed: number;
  size: number;
  alpha: number;
  cyan: boolean;
};

type Meteor = {
  active: boolean;
  startX: number;
  startY: number;
  vx: number;
  vy: number;
  progress: number;
  duration: number;
  cooldown: number;
  length: number;
};

export function createSpaceScene(): SceneRenderer {
  let stars: DeepStar[] = [];
  let nebulaPuffs: NebulaPuff[] = [];
  let spiralStars: SpiralStar[] = [];
  let ringParticles: RingParticle[] = [];
  let meteors: Meteor[] = [];
  let rand = createRng(2299);

  const getNebulaSprite = (tone: 0 | 1 | 2 | 3) => {
    if (tone === 0) {
      return getGlowSprite(
        "sp3-neb-sapphire",
        [
          [0, "rgba(52, 118, 242, 0.88)"],
          [0.42, "rgba(28, 62, 168, 0.38)"],
          [1, "rgba(4, 7, 20, 0)"],
        ],
        128,
      );
    }
    if (tone === 1) {
      return getGlowSprite(
        "sp3-neb-cyan",
        [
          [0, "rgba(56, 206, 232, 0.82)"],
          [0.46, "rgba(24, 96, 158, 0.34)"],
          [1, "rgba(4, 7, 20, 0)"],
        ],
        128,
      );
    }
    if (tone === 2) {
      return getGlowSprite(
        "sp3-neb-magenta",
        [
          [0, "rgba(218, 86, 198, 0.82)"],
          [0.45, "rgba(116, 38, 134, 0.32)"],
          [1, "rgba(4, 7, 20, 0)"],
        ],
        128,
      );
    }
    return getGlowSprite(
      "sp3-neb-amethyst",
      [
        [0, "rgba(148, 86, 248, 0.82)"],
        [0.48, "rgba(76, 36, 148, 0.34)"],
        [1, "rgba(4, 7, 20, 0)"],
      ],
      128,
    );
  };

  const getStarSprite = (tone: 0 | 1 | 2 | 3) => {
    if (tone === 1) {
      return getGlowSprite("sp3-star-cyan", [
        [0, "rgba(156, 224, 255, 1)"],
        [0.36, "rgba(58, 162, 255, 0.36)"],
        [1, "rgba(58, 162, 255, 0)"],
      ]);
    }
    if (tone === 2) {
      return getGlowSprite("sp3-star-violet", [
        [0, "rgba(222, 182, 255, 1)"],
        [0.36, "rgba(158, 86, 255, 0.34)"],
        [1, "rgba(158, 86, 255, 0)"],
      ]);
    }
    if (tone === 3) {
      return getGlowSprite("sp3-star-rose", [
        [0, "rgba(255, 206, 240, 1)"],
        [0.36, "rgba(220, 108, 194, 0.34)"],
        [1, "rgba(220, 108, 194, 0)"],
      ]);
    }
    return getGlowSprite("sp3-star-white", [
      [0, "rgba(244, 249, 255, 1)"],
      [0.36, "rgba(176, 212, 255, 0.34)"],
      [1, "rgba(176, 212, 255, 0)"],
    ]);
  };

  const resetMeteor = (m: Meteor, w: number, h: number, delay: number) => {
    m.active = false;
    m.cooldown = delay;
    m.progress = 0;
    m.startX = w * (0.14 + rand() * 0.56);
    m.startY = h * (0.04 + rand() * 0.24);
    const ang = 0.42 + rand() * 0.4;
    const speed = w * (0.34 + rand() * 0.14);
    m.vx = Math.cos(ang) * speed;
    m.vy = Math.sin(ang) * speed;
    m.duration = 0.85 + rand() * 0.4;
    m.length = 96 + rand() * 72;
  };

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    rand = createRng(2299);

    // 1. 三层深空光谱星海（O/B/A 蓝白 + 紫 + 淡玫粉）
    const starCount = isMobile ? 110 : 220;
    stars = Array.from({ length: starCount }, (_, i) => {
      const layer = (i % 16 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as 0 | 1 | 2;
      const tone = (
        i % 11 === 0 ? 3 : i % 6 === 0 ? 2 : i % 2 === 0 ? 1 : 0
      ) as 0 | 1 | 2 | 3;
      return {
        x: rand() * w,
        y: rand() * h,
        r:
          layer === 2
            ? 2.0 + rand() * 1.3
            : layer === 1
              ? 0.95 + rand() * 1.05
              : 0.45 + rand() * 0.72,
        layer,
        alpha:
          layer === 2
            ? 0.76 + rand() * 0.22
            : layer === 1
              ? 0.42 + rand() * 0.46
              : 0.22 + rand() * 0.4,
        phase: rand() * Math.PI * 2,
        speed: 0.0008 + rand() * 0.0022,
        tone,
      };
    });

    // 2. 纯有机 S 形翻涌星云团簇（船底座 / JWST 质感，零直线与斜条纹）
    const puffCount = isMobile ? 22 : 44;
    nebulaPuffs = Array.from({ length: puffCount }, (_, i) => {
      const u = i / Math.max(1, puffCount - 1);
      // 柔和不规则 S 曲线中心路径
      const curveX = 0.06 + u * 0.88 + Math.sin(u * Math.PI * 2.1) * 0.07;
      const curveY =
        0.74 -
        Math.sin(u * Math.PI * 1.15) * 0.46 +
        Math.cos(u * Math.PI * 2.6) * 0.08;
      const spreadX = (rand() - 0.5) * 0.26;
      const spreadY = (rand() - 0.5) * 0.26;
      const baseR = Math.min(w, h) * (0.14 + rand() * 0.16);
      const tone = (i % 5 === 0 ? 2 : i % 4 === 0 ? 1 : i % 3 === 0 ? 3 : 0) as
        0 | 1 | 2 | 3;
      return {
        nx: curveX + spreadX,
        ny: curveY + spreadY,
        rx: baseR * (0.9 + rand() * 0.6),
        ry: baseR * (0.65 + rand() * 0.48),
        rot: rand() * Math.PI,
        alpha: 0.055 + rand() * 0.068,
        phase: rand() * Math.PI * 2,
        driftAmp: 12 + rand() * 20,
        tone,
      };
    });

    // 3. 倾斜 3D 对数旋涡星系（2 条优雅主旋臂 + 核心星云）
    const sCount = isMobile ? 130 : 240;
    spiralStars = [];
    for (let i = 0; i < sCount; i++) {
      const arm = i % 2;
      const t = Math.pow(rand(), 0.72); // 核心更密、外臂舒展
      const rad = 0.05 + t * 0.98;
      const theta =
        arm * Math.PI + rad * 3.85 + (rand() - 0.5) * (0.36 + t * 0.56);
      spiralStars.push({
        x: Math.cos(theta) * rad,
        y: Math.sin(theta) * rad,
        size: i % 9 === 0 ? 2.1 + rand() * 1.4 : 0.7 + rand() * 1.25,
        alpha: (1 - t * 0.45) * (0.45 + rand() * 0.5),
        tone: (rad < 0.26 ? 0 : rand() < 0.56 ? 1 : 2) as 0 | 1 | 2,
      });
    }

    // 4. 气态行星前环冰晶碎粒
    const ringCount = isMobile ? 18 : 38;
    ringParticles = Array.from({ length: ringCount }, (_, i) => ({
      angle: rand() * Math.PI * 2,
      radiusMul: 1.22 + rand() * 0.66,
      speed: 0.00018 + rand() * 0.00016,
      size: 1.0 + rand() * 1.8,
      alpha: 0.45 + rand() * 0.5,
      cyan: i % 3 !== 0,
    }));

    meteors = [
      {
        active: false,
        startX: 0,
        startY: 0,
        vx: 0,
        vy: 0,
        progress: 0,
        duration: 1,
        cooldown: 2.2,
        length: 120,
      },
      {
        active: false,
        startX: 0,
        startY: 0,
        vx: 0,
        vy: 0,
        progress: 0,
        duration: 1,
        cooldown: 7.4,
        length: 145,
      },
    ];
    resetMeteor(meteors[0], w, h, 2.2);
    resetMeteor(meteors[1], w, h, 7.4);
  };

  const drawVolumetricNebula = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    for (const p of nebulaPuffs) {
      const breath = 0.84 + 0.16 * Math.sin(now * 0.00032 + p.phase);
      const dx = Math.sin(now * 0.00018 + p.phase) * p.driftAmp;
      const dy = Math.cos(now * 0.00015 + p.phase * 1.2) * p.driftAmp * 0.7;

      ctx.save();
      ctx.translate(p.nx * w + dx, p.ny * h + dy);
      ctx.rotate(p.rot);
      ctx.scale(1, p.ry / p.rx);
      drawGlowSprite(
        ctx,
        getNebulaSprite(p.tone),
        0,
        0,
        p.rx,
        p.alpha * breath,
      );
      ctx.restore();
    }

    // 三个深嵌星云褶皱里的恒星诞生亮核（纯柔光球，无直线耀斑）
    const knots: ReadonlyArray<readonly [number, number, number, 1 | 2 | 3]> = [
      [0.2, 0.72, 92, 2],
      [0.54, 0.36, 110, 1],
      [0.72, 0.56, 86, 3],
    ];
    for (const [kx, ky, kr, tone] of knots) {
      const pulse = 0.78 + 0.22 * Math.sin(now * 0.0005 + kx * 7);
      drawGlowSprite(
        ctx,
        getNebulaSprite(tone),
        w * kx,
        h * ky,
        kr,
        0.18 * pulse,
      );
    }

    ctx.restore();
  };

  const drawSpiralGalaxy = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const cx = w * 0.44;
    const cy = h * 0.24;
    const radius = Math.min(w * 0.2, h * 0.28, 220);
    const rot = now * 0.000018;
    const shimmer = 0.88 + 0.12 * Math.sin(now * 0.00046);

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.translate(cx, cy);
    ctx.rotate(-0.24);
    ctx.scale(1, 0.42);

    // 银河核球柔和辉光（无硬边几何）
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.92);
    core.addColorStop(0, `rgba(248, 242, 255, ${(0.52 * shimmer).toFixed(3)})`);
    core.addColorStop(
      0.16,
      `rgba(182, 208, 255, ${(0.28 * shimmer).toFixed(3)})`,
    );
    core.addColorStop(
      0.42,
      `rgba(148, 86, 238, ${(0.12 * shimmer).toFixed(3)})`,
    );
    core.addColorStop(1, "rgba(4, 7, 20, 0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.92, 0, Math.PI * 2);
    ctx.fill();

    // 两条缓慢旋动的对数旋臂星团与尘雾
    ctx.save();
    ctx.rotate(rot);
    const whiteSp = getStarSprite(0);
    const cyanSp = getStarSprite(1);
    const violetSp = getStarSprite(2);
    for (let i = 0; i < spiralStars.length; i++) {
      const s = spiralStars[i];
      const sp = s.tone === 1 ? cyanSp : s.tone === 2 ? violetSp : whiteSp;
      const sx = s.x * radius;
      const sy = s.y * radius;
      drawGlowSprite(ctx, sp, sx, sy, s.size * 5.2, s.alpha * shimmer * 0.72);
    }
    ctx.restore();

    ctx.restore();
  };

  const drawRingedGasGiant = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const r = Math.min(w, h) * 0.44;
    const px = w * 0.85;
    const py = h * 0.9;
    const tilt = -0.3;
    const pulse = 0.9 + 0.1 * Math.sin(now * 0.00044);

    const drawRingArc = (front: boolean) => {
      const start = front ? 0 : Math.PI;
      const end = front ? Math.PI : Math.PI * 2;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(tilt);

      const bands: ReadonlyArray<readonly [number, number, number, string]> = [
        [1.86, 0.27, front ? 18 : 14, "108, 198, 255"],
        [1.64, 0.238, front ? 8 : 6, "198, 138, 255"],
        [1.46, 0.212, front ? 22 : 17, "172, 232, 255"],
        [1.27, 0.184, front ? 9 : 7, "86, 152, 240"],
      ];
      for (const [rw, rh, lw, rgb] of bands) {
        const g = ctx.createLinearGradient(-r * rw, 0, r * rw, 0);
        const baseA = front ? 0.24 * pulse : 0.16 * pulse;
        g.addColorStop(0, `rgba(${rgb}, ${(baseA * 1.15).toFixed(3)})`);
        g.addColorStop(0.32, `rgba(${rgb}, ${(baseA * 0.82).toFixed(3)})`);
        g.addColorStop(0.68, `rgba(${rgb}, ${(baseA * 0.34).toFixed(3)})`);
        g.addColorStop(1, `rgba(${rgb}, ${(baseA * 0.14).toFixed(3)})`);
        ctx.strokeStyle = g;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * rw, r * rh, 0, start, end);
        ctx.stroke();

        ctx.strokeStyle = `rgba(220, 244, 255, ${(front ? 0.3 : 0.16) * pulse})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * rw, r * rh, 0, start, end);
        ctx.stroke();
      }
      ctx.restore();
    };

    // 后环
    drawRingArc(false);

    // 瑞利散射青紫大气外晕
    const atmo = ctx.createRadialGradient(px, py, r * 0.9, px, py, r * 1.24);
    atmo.addColorStop(0, `rgba(88, 206, 255, ${(0.36 * pulse).toFixed(3)})`);
    atmo.addColorStop(0.38, `rgba(142, 88, 238, ${(0.18 * pulse).toFixed(3)})`);
    atmo.addColorStop(1, "rgba(4, 7, 20, 0)");
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(px, py, r * 1.24, 0, Math.PI * 2);
    ctx.fill();

    // 气态行星本体与曲面云带
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.clip();

    const sphere = ctx.createRadialGradient(
      px - r * 0.56,
      py - r * 0.62,
      r * 0.04,
      px + r * 0.15,
      py + r * 0.15,
      r * 1.18,
    );
    sphere.addColorStop(0, "#1c4b86");
    sphere.addColorStop(0.28, "#0e2248");
    sphere.addColorStop(0.62, "#070c1e");
    sphere.addColorStop(1, "#03050c");
    ctx.fillStyle = sphere;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tilt);
    for (let i = -3; i <= 3; i++) {
      ctx.strokeStyle =
        i % 2 === 0 ? "rgba(104, 198, 255, 0.11)" : "rgba(196, 118, 245, 0.08)";
      ctx.lineWidth = r * 0.07;
      ctx.beginPath();
      ctx.ellipse(0, i * r * 0.18, r * 1.1, r * 0.14, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();

    // 珍珠冰青晨昏亮边
    const rim = ctx.createLinearGradient(
      px - r * 0.95,
      py - r * 0.1,
      px + r * 0.15,
      py - r,
    );
    rim.addColorStop(0, "rgba(82, 196, 255, 0)");
    rim.addColorStop(0.32, `rgba(98, 212, 255, ${(0.72 * pulse).toFixed(3)})`);
    rim.addColorStop(0.68, `rgba(232, 248, 255, ${(0.95 * pulse).toFixed(3)})`);
    rim.addColorStop(1, "rgba(182, 128, 255, 0)");
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(px, py, r, Math.PI * 1.02, Math.PI * 1.66);
    ctx.stroke();

    // 前环 + 环轨冰晶
    drawRingArc(true);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tilt);
    const iceSp = getStarSprite(1);
    const vSp = getStarSprite(2);
    for (const rp of ringParticles) {
      const ang = rp.angle + now * rp.speed;
      const sinA = Math.sin(ang);
      if (sinA < -0.05) continue;
      const gx = Math.cos(ang) * r * rp.radiusMul;
      const gy = sinA * r * rp.radiusMul * 0.145;
      drawGlowSprite(
        ctx,
        rp.cyan ? iceSp : vSp,
        gx,
        gy,
        rp.size * 3.8,
        rp.alpha * (0.62 + 0.38 * Math.sin(now * 0.002 + rp.angle * 5)),
      );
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
    const dtSec = dt * (16.667 / 1000);

    // 1. 纯有机翻涌体积星云团簇（零直线/条纹）
    drawVolumetricNebula(ctx, w, h, now);

    // 2. 倾斜 3D 对数旋涡星系
    drawSpiralGalaxy(ctx, w, h, now);

    // 3. 三层视差深空光谱星海
    for (const s of stars) {
      if (advance) {
        const drift = s.layer === 2 ? 0.036 : s.layer === 1 ? 0.018 : 0.007;
        s.x = (s.x + drift * dt + w) % w;
        s.y = (s.y - drift * 0.35 * dt + h) % h;
      }
      const tw = 0.45 + 0.55 * Math.sin(now * s.speed + s.phase);
      const a = s.alpha * tw;
      drawGlowSprite(
        ctx,
        getStarSprite(s.tone),
        s.x,
        s.y,
        s.r * (s.layer === 2 ? 4.6 : 3.2),
        a,
      );

      if (s.layer === 2) {
        const arm = s.r * 4.4 * (0.72 + 0.28 * tw);
        ctx.strokeStyle = `rgba(222, 244, 255, ${(a * 0.85).toFixed(3)})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(s.x - arm, s.y);
        ctx.lineTo(s.x + arm, s.y);
        ctx.moveTo(s.x, s.y - arm * 1.2);
        ctx.lineTo(s.x, s.y + arm * 1.2);
        ctx.stroke();
      }
    }

    // 4. 右下巨型冰环气态行星
    drawRingedGasGiant(ctx, w, h, now);

    // 5. 双错峰微弧冰青流星
    for (const m of meteors) {
      if (!m.active) {
        if (advance) {
          m.cooldown -= dtSec;
          if (m.cooldown <= 0) m.active = true;
        }
        continue;
      }
      if (advance) {
        m.progress += dtSec / m.duration;
        if (m.progress >= 1) {
          resetMeteor(m, w, h, 5.2 + rand() * 4.6);
          continue;
        }
      }
      const hx = m.startX + m.vx * m.progress;
      const hy = m.startY + m.vy * m.progress;
      const spd = Math.hypot(m.vx, m.vy) || 1;
      const tx = hx - (m.vx / spd) * m.length;
      const ty = hy - (m.vy / spd) * m.length;
      const fade = Math.sin(m.progress * Math.PI);
      const grad = ctx.createLinearGradient(hx, hy, tx, ty);
      grad.addColorStop(0, `rgba(244, 252, 255, ${(0.92 * fade).toFixed(3)})`);
      grad.addColorStop(
        0.28,
        `rgba(98, 206, 255, ${(0.62 * fade).toFixed(3)})`,
      );
      grad.addColorStop(1, "rgba(182, 92, 255, 0)");
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      drawGlowSprite(ctx, getStarSprite(1), hx, hy, 16, 0.88 * fade);
      ctx.restore();
    }
  };

  return { resize, render };
}
