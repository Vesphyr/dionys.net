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
  layer: 0 | 1 | 2;
  alpha: number;
  phase: number;
  speed: number;
  tone: 0 | 1 | 2 | 3;
};

type NebulaPuff = {
  nx: number;
  ny: number;
  rx: number;
  ry: number;
  rot: number;
  alpha: number;
  phase: number;
  driftAmp: number;
  tone: 0 | 1 | 2 | 3;
};

type DiskParticle = {
  angle: number;
  rMul: number; // 1.2 .. 3.25
  speed: number;
  size: number;
  alpha: number;
  streak: number;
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
  let diskParticles: DiskParticle[] = [];
  let meteors: Meteor[] = [];
  let rand = createRng(2399);

  const getNebulaSprite = (tone: 0 | 1 | 2 | 3) => {
    if (tone === 0) {
      return getGlowSprite(
        "sp4-neb-sapphire",
        [
          [0, "rgba(48, 128, 255, 0.92)"],
          [0.42, "rgba(24, 62, 178, 0.4)"],
          [1, "rgba(3, 6, 18, 0)"],
        ],
        128,
      );
    }
    if (tone === 1) {
      return getGlowSprite(
        "sp4-neb-cyan",
        [
          [0, "rgba(92, 225, 255, 0.86)"],
          [0.44, "rgba(28, 118, 188, 0.36)"],
          [1, "rgba(3, 6, 18, 0)"],
        ],
        128,
      );
    }
    if (tone === 2) {
      return getGlowSprite(
        "sp4-neb-magenta",
        [
          [0, "rgba(226, 84, 212, 0.86)"],
          [0.44, "rgba(122, 36, 148, 0.36)"],
          [1, "rgba(3, 6, 18, 0)"],
        ],
        128,
      );
    }
    return getGlowSprite(
      "sp4-neb-violet",
      [
        [0, "rgba(148, 86, 255, 0.88)"],
        [0.46, "rgba(72, 32, 162, 0.36)"],
        [1, "rgba(3, 6, 18, 0)"],
      ],
      128,
    );
  };

  const getStarSprite = (tone: 0 | 1 | 2 | 3) => {
    if (tone === 1) {
      return getGlowSprite("sp4-star-cyan", [
        [0, "rgba(176, 238, 255, 1)"],
        [0.36, "rgba(72, 186, 255, 0.4)"],
        [1, "rgba(72, 186, 255, 0)"],
      ]);
    }
    if (tone === 2) {
      return getGlowSprite("sp4-star-violet", [
        [0, "rgba(232, 194, 255, 1)"],
        [0.36, "rgba(168, 92, 255, 0.38)"],
        [1, "rgba(168, 92, 255, 0)"],
      ]);
    }
    if (tone === 3) {
      return getGlowSprite("sp4-star-rose", [
        [0, "rgba(255, 212, 244, 1)"],
        [0.36, "rgba(226, 108, 206, 0.36)"],
        [1, "rgba(226, 108, 206, 0)"],
      ]);
    }
    return getGlowSprite("sp4-star-white", [
      [0, "rgba(248, 252, 255, 1)"],
      [0.36, "rgba(186, 222, 255, 0.38)"],
      [1, "rgba(186, 222, 255, 0)"],
    ]);
  };

  const resetMeteor = (m: Meteor, w: number, h: number, delay: number) => {
    m.active = false;
    m.cooldown = delay;
    m.progress = 0;
    m.startX = w * (0.14 + rand() * 0.54);
    m.startY = h * (0.04 + rand() * 0.2);
    const ang = 0.38 + rand() * 0.34;
    const speed = w * (0.36 + rand() * 0.14);
    m.vx = Math.cos(ang) * speed;
    m.vy = Math.sin(ang) * speed;
    m.duration = 0.85 + rand() * 0.4;
    m.length = 110 + rand() * 80;
  };

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    rand = createRng(2399);

    const starCount = isMobile ? 105 : 210;
    stars = Array.from({ length: starCount }, (_, i) => {
      const layer = (i % 17 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as 0 | 1 | 2;
      const tone = (
        i % 11 === 0 ? 3 : i % 5 === 0 ? 2 : i % 2 === 0 ? 1 : 0
      ) as 0 | 1 | 2 | 3;
      return {
        x: rand() * w,
        y: rand() * h,
        r:
          layer === 2
            ? 2.2 + rand() * 1.4
            : layer === 1
              ? 0.95 + rand() * 1.15
              : 0.45 + rand() * 0.72,
        layer,
        alpha:
          layer === 2
            ? 0.82 + rand() * 0.18
            : layer === 1
              ? 0.46 + rand() * 0.44
              : 0.24 + rand() * 0.42,
        phase: rand() * Math.PI * 2,
        speed: 0.0009 + rand() * 0.0022,
        tone,
      };
    });

    // 围绕深空边缘翻涌的 32 团高对比度 JWST 船底座星云
    const puffCount = isMobile ? 16 : 32;
    nebulaPuffs = Array.from({ length: puffCount }, (_, i) => {
      const angle = (i / puffCount) * Math.PI * 2;
      const dist = 0.28 + rand() * 0.24;
      const baseR = Math.min(w, h) * (0.16 + rand() * 0.18);
      return {
        nx: 0.5 + Math.cos(angle) * dist * 1.15 + (rand() - 0.5) * 0.14,
        ny: 0.48 + Math.sin(angle) * dist * 0.95 + (rand() - 0.5) * 0.14,
        rx: baseR * (1.0 + rand() * 0.55),
        ry: baseR * (0.68 + rand() * 0.42),
        rot: rand() * Math.PI,
        alpha: 0.075 + rand() * 0.085,
        phase: rand() * Math.PI * 2,
        driftAmp: 10 + rand() * 18,
        tone: (i % 4) as 0 | 1 | 2 | 3,
      };
    });

    // 吸积盘相对论等离子粒子（靠近内圈角速度更快 — 开普勒剪切！）
    const diskCount = isMobile ? 65 : 130;
    diskParticles = Array.from({ length: diskCount }, () => {
      const rMul = 1.2 + Math.pow(rand(), 1.15) * 2.15;
      return {
        angle: rand() * Math.PI * 2,
        rMul,
        speed: 0.00085 / Math.pow(rMul * 0.65, 1.35),
        size: 1.0 + rand() * 2.0,
        alpha: (0.45 + rand() * 0.55) * Math.max(0.28, 1 - (rMul - 1.2) * 0.28),
        streak: 0.08 + rand() * 0.14,
      };
    });

    meteors = [
      {
        active: false,
        startX: 0,
        startY: 0,
        vx: 0,
        vy: 0,
        progress: 0,
        duration: 1,
        cooldown: 2.0,
        length: 130,
      },
      {
        active: false,
        startX: 0,
        startY: 0,
        vx: 0,
        vy: 0,
        progress: 0,
        duration: 1,
        cooldown: 6.8,
        length: 155,
      },
    ];
    resetMeteor(meteors[0], w, h, 2.0);
    resetMeteor(meteors[1], w, h, 6.8);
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
      const breath = 0.84 + 0.16 * Math.sin(now * 0.00034 + p.phase);
      const dx = Math.sin(now * 0.00018 + p.phase) * p.driftAmp;
      const dy = Math.cos(now * 0.00014 + p.phase) * p.driftAmp * 0.7;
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
    ctx.restore();
  };

  const drawDistantExoplanet = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const r = Math.min(w, h) * 0.2;
    const px = w * 0.04;
    const py = h * 0.97;
    const pulse = 0.88 + 0.12 * Math.sin(now * 0.00046);

    ctx.save();
    const atmo = ctx.createRadialGradient(px, py, r * 0.9, px, py, r * 1.24);
    atmo.addColorStop(0, `rgba(92, 225, 255, ${(0.34 * pulse).toFixed(3)})`);
    atmo.addColorStop(0.5, `rgba(148, 86, 255, ${(0.12 * pulse).toFixed(3)})`);
    atmo.addColorStop(1, "rgba(3, 6, 18, 0)");
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(px, py, r * 1.24, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createRadialGradient(
      px + r * 0.35,
      py - r * 0.4,
      r * 0.05,
      px,
      py,
      r,
    );
    body.addColorStop(0, "#10284c");
    body.addColorStop(0.55, "#060c1d");
    body.addColorStop(1, "#020308");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(148, 232, 255, ${(0.72 * pulse).toFixed(3)})`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(px, py, r, Math.PI * 1.45, Math.PI * 1.98);
    ctx.stroke();
    ctx.restore();
  };

  const drawGargantua = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const cx = w * 0.58;
    const cy = h * 0.42;
    const r = Math.min(w, h) * 0.145;
    const tilt = -0.26;
    const diskRx = r * 3.35;
    const diskRy = r * 0.52;
    const pulse = 0.88 + 0.12 * Math.sin(now * 0.00058);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    // 1. 极微弱双极相对论喷流（Polar Jets）
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const dir of [-1, 1]) {
      const jetLen = r * 3.4;
      const jetGrad = ctx.createLinearGradient(0, 0, 0, dir * jetLen);
      jetGrad.addColorStop(
        0,
        `rgba(132, 224, 255, ${(0.2 * pulse).toFixed(3)})`,
      );
      jetGrad.addColorStop(
        0.38,
        `rgba(168, 92, 255, ${(0.1 * pulse).toFixed(3)})`,
      );
      jetGrad.addColorStop(1, "rgba(168, 92, 255, 0)");
      ctx.fillStyle = jetGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.12, 0);
      ctx.lineTo(-r * 0.48, dir * jetLen);
      ctx.lineTo(r * 0.48, dir * jetLen);
      ctx.lineTo(r * 0.12, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 2. 引力透镜外层总辉光（蓝青 + 紫晶）
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const outerGlow = ctx.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 3.2);
    outerGlow.addColorStop(
      0,
      `rgba(148, 232, 255, ${(0.42 * pulse).toFixed(3)})`,
    );
    outerGlow.addColorStop(
      0.28,
      `rgba(66, 152, 255, ${(0.24 * pulse).toFixed(3)})`,
    );
    outerGlow.addColorStop(
      0.62,
      `rgba(176, 78, 236, ${(0.12 * pulse).toFixed(3)})`,
    );
    outerGlow.addColorStop(1, "rgba(3, 6, 18, 0)");
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 3.6, r * 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. 标志性《星际穿越》上下弯曲引力透镜光拱（Gravitational Lensing Arches）
    const drawLensArch = (
      signY: -1 | 1,
      scaleR: number,
      lw: number,
      a: number,
    ) => {
      const lr = r * scaleR;
      const g = ctx.createLinearGradient(-lr, 0, lr, 0);
      g.addColorStop(0, `rgba(220, 248, 255, ${(a * 1.15).toFixed(3)})`);
      g.addColorStop(0.3, `rgba(92, 225, 255, ${a.toFixed(3)})`);
      g.addColorStop(0.7, `rgba(128, 128, 255, ${(a * 0.78).toFixed(3)})`);
      g.addColorStop(1, `rgba(218, 86, 212, ${(a * 0.56).toFixed(3)})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = lw;
      ctx.beginPath();
      if (signY < 0) {
        ctx.arc(0, 0, lr, Math.PI * 1.02, Math.PI * 1.98);
      } else {
        ctx.arc(0, 0, lr * 0.96, 0.04, Math.PI - 0.04);
      }
      ctx.stroke();
    };

    // 上拱（极戏剧化弯曲覆盖黑洞顶部）
    drawLensArch(-1, 1.14, 18, 0.24 * pulse);
    drawLensArch(-1, 1.1, 8, 0.42 * pulse);
    drawLensArch(-1, 1.05, 3.0, 0.8 * pulse);
    // 下拱（反面弯曲绕过黑洞底部）
    drawLensArch(1, 1.14, 15, 0.2 * pulse);
    drawLensArch(1, 1.09, 6, 0.34 * pulse);
    drawLensArch(1, 1.04, 2.5, 0.68 * pulse);
    ctx.restore();

    // 绘制吸积盘（支持前/后分层和多普勒色移：左翼炽白青蓝 -> 右翼宝石紫玫）
    const drawDiskHalf = (front: boolean) => {
      const start = front ? 0 : Math.PI;
      const end = front ? Math.PI : Math.PI * 2;
      ctx.save();
      ctx.globalCompositeOperation = "screen";

      const filaments = 16;
      for (let i = 0; i < filaments; i++) {
        const f = i / (filaments - 1);
        const rx = r * (1.16 + f * 2.18);
        const ry = rx * (diskRy / diskRx) * (front ? 1.0 : 0.95);
        const shimmer =
          0.74 + 0.26 * Math.sin(now * 0.0014 + i * 0.82 + (front ? 0 : 1.9));
        const baseA = (1 - f * 0.62) * (front ? 0.34 : 0.2) * shimmer * pulse;

        const g = ctx.createLinearGradient(-rx, 0, rx, 0);
        // 多普勒增亮：左侧迎面飞来更亮冰青白，右侧远离偏蓝紫玫红
        g.addColorStop(0, `rgba(220, 250, 255, ${(baseA * 1.35).toFixed(3)})`);
        g.addColorStop(
          0.26,
          `rgba(92, 225, 255, ${(baseA * 1.12).toFixed(3)})`,
        );
        g.addColorStop(
          0.55,
          `rgba(72, 138, 255, ${(baseA * 0.78).toFixed(3)})`,
        );
        g.addColorStop(
          0.82,
          `rgba(182, 78, 242, ${(baseA * 0.72).toFixed(3)})`,
        );
        g.addColorStop(1, `rgba(226, 84, 198, ${(baseA * 0.45).toFixed(3)})`);

        ctx.strokeStyle = g;
        ctx.lineWidth = front ? 2.4 + (1 - f) * 5.2 : 1.8 + (1 - f) * 3.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, start, end);
        ctx.stroke();
      }

      // 相对论粒子流（前/后按 sin(angle) 深度排序）
      for (const p of diskParticles) {
        const ang = p.angle + now * p.speed;
        const sA = Math.sin(ang);
        if (front ? sA < 0 : sA >= 0) continue;
        const rx = r * p.rMul;
        const ry = rx * (diskRy / diskRx);
        const x0 = Math.cos(ang) * rx;
        const y0 = sA * ry;
        const angTail = ang - p.streak;
        const x1 = Math.cos(angTail) * rx;
        const y1 = Math.sin(angTail) * ry;
        // 左侧更亮白青，右侧偏紫
        const doppler = 0.5 - 0.5 * Math.cos(ang);
        const rgb =
          doppler > 0.55
            ? "218, 248, 255"
            : doppler > 0.3
              ? "98, 212, 255"
              : "208, 108, 255";
        ctx.strokeStyle = `rgba(${rgb}, ${(p.alpha * (front ? 0.92 : 0.55) * pulse).toFixed(3)})`;
        ctx.lineWidth = p.size * (front ? 1.1 : 0.8);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.restore();
    };

    // 4. 吸积盘后半部
    drawDiskHalf(false);

    // 5. 事件视界纯黑球体（同时天然给居中白字托出极致深邃对比度！）
    const ehGrad = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r);
    ehGrad.addColorStop(0, "#010206");
    ehGrad.addColorStop(0.86, "#020309");
    ehGrad.addColorStop(1, "#050c20");
    ctx.fillStyle = ehGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 锋利光子环（Photon Ring）
    const pRing = ctx.createLinearGradient(-r, -r * 0.3, r, r * 0.3);
    pRing.addColorStop(0, `rgba(240, 252, 255, ${(0.96 * pulse).toFixed(3)})`);
    pRing.addColorStop(
      0.45,
      `rgba(92, 225, 255, ${(0.88 * pulse).toFixed(3)})`,
    );
    pRing.addColorStop(1, `rgba(196, 98, 255, ${(0.68 * pulse).toFixed(3)})`);
    ctx.strokeStyle = pRing;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // 6. 吸积盘前半部（横扫黑洞腰际！）
    drawDiskHalf(true);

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

    // 1. 高对比度船底座星云团
    drawVolumetricNebula(ctx, w, h, now);

    // 2. 三层光谱闪烁星海
    for (const s of stars) {
      if (advance) {
        const drift = s.layer === 2 ? 0.032 : s.layer === 1 ? 0.016 : 0.006;
        s.x = (s.x + drift * dt + w) % w;
        s.y = (s.y - drift * 0.28 * dt + h) % h;
      }
      const tw = 0.45 + 0.55 * Math.sin(now * s.speed + s.phase);
      const a = s.alpha * tw;
      drawGlowSprite(
        ctx,
        getStarSprite(s.tone),
        s.x,
        s.y,
        s.r * (s.layer === 2 ? 4.8 : 3.2),
        a,
      );

      if (s.layer === 2) {
        const arm = s.r * 5.0 * (0.72 + 0.28 * tw);
        ctx.strokeStyle = `rgba(228, 246, 255, ${(a * 0.9).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(s.x - arm, s.y);
        ctx.lineTo(s.x + arm, s.y);
        ctx.moveTo(s.x, s.y - arm * 1.25);
        ctx.lineTo(s.x, s.y + arm * 1.25);
        ctx.stroke();
      }
    }

    // 3. 左下远景新月系外行星
    drawDistantExoplanet(ctx, w, h, now);

    // 4. 视觉主核：《星际穿越》卡冈图雅相对论黑洞
    drawGargantua(ctx, w, h, now);

    // 5. 双错峰冰青流星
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
          resetMeteor(m, w, h, 4.8 + rand() * 4.4);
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
      grad.addColorStop(0, `rgba(248, 253, 255, ${(0.95 * fade).toFixed(3)})`);
      grad.addColorStop(
        0.28,
        `rgba(92, 225, 255, ${(0.68 * fade).toFixed(3)})`,
      );
      grad.addColorStop(1, "rgba(182, 92, 255, 0)");
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.0;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      drawGlowSprite(ctx, getStarSprite(1), hx, hy, 18, 0.9 * fade);
      ctx.restore();
    }
  };

  return { resize, render };
}
