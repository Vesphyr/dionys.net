import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type ParallaxStar = {
  x: number;
  y: number;
  r: number;
  layer: 0 | 1 | 2; // 0: deep dust, 1: mid colored, 2: bright foreground 4-pt diamond
  alpha: number;
  phase: number;
  speed: number;
  tone: 0 | 1 | 2; // 0: ice white, 1: electric sapphire-cyan, 2: nebula violet
};

type NebulaCloud = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  tAlong: number; // position along galactic diagonal
  vx: number;
  vy: number;
  alpha: number;
  tone: 0 | 1 | 2; // 0: cobalt-cyan, 1: magenta-violet, 2: deep teal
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
  let stars: ParallaxStar[] = [];
  let clouds: NebulaCloud[] = [];
  let ringParticles: RingParticle[] = [];
  let meteors: Meteor[] = [];
  let rand = createRng(2199);

  const getNebulaSprite = (tone: 0 | 1 | 2) => {
    if (tone === 0) {
      return getGlowSprite(
        "sp2-nebula-cyan",
        [
          [0, "rgba(66, 184, 255, 0.9)"],
          [0.42, "rgba(32, 108, 224, 0.36)"],
          [1, "rgba(4, 7, 20, 0)"],
        ],
        128,
      );
    }
    if (tone === 1) {
      return getGlowSprite(
        "sp2-nebula-magenta",
        [
          [0, "rgba(184, 92, 255, 0.86)"],
          [0.45, "rgba(104, 38, 178, 0.34)"],
          [1, "rgba(4, 7, 20, 0)"],
        ],
        128,
      );
    }
    return getGlowSprite(
      "sp2-nebula-teal",
      [
        [0, "rgba(56, 212, 224, 0.72)"],
        [0.48, "rgba(22, 88, 146, 0.28)"],
        [1, "rgba(4, 7, 20, 0)"],
      ],
      128,
    );
  };

  const getStarSprite = (tone: 0 | 1 | 2) => {
    if (tone === 1) {
      return getGlowSprite("sp2-star-cyan", [
        [0, "rgba(164, 228, 255, 1)"],
        [0.36, "rgba(66, 172, 255, 0.36)"],
        [1, "rgba(66, 172, 255, 0)"],
      ]);
    }
    if (tone === 2) {
      return getGlowSprite("sp2-star-violet", [
        [0, "rgba(232, 186, 255, 1)"],
        [0.36, "rgba(168, 92, 255, 0.36)"],
        [1, "rgba(168, 92, 255, 0)"],
      ]);
    }
    return getGlowSprite("sp2-star-white", [
      [0, "rgba(244, 250, 255, 1)"],
      [0.36, "rgba(176, 212, 255, 0.34)"],
      [1, "rgba(176, 212, 255, 0)"],
    ]);
  };

  const resetMeteor = (m: Meteor, w: number, h: number, delay: number) => {
    m.active = false;
    m.cooldown = delay;
    m.progress = 0;
    m.startX = w * (0.1 + rand() * 0.55);
    m.startY = h * (0.04 + rand() * 0.26);
    const ang = 0.3 + rand() * 0.28;
    const speed = w * (0.38 + rand() * 0.16);
    m.vx = Math.cos(ang) * speed;
    m.vy = Math.sin(ang) * speed;
    m.duration = 0.85 + rand() * 0.42;
    m.length = 120 + rand() * 90;
  };

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    rand = createRng(2199);

    const starCount = isMobile ? 95 : 190;
    stars = Array.from({ length: starCount }, (_, i) => {
      const layer = (i % 15 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as 0 | 1 | 2;
      const tone = (i % 7 === 0 ? 2 : i % 2 === 0 ? 1 : 0) as 0 | 1 | 2;
      return {
        x: rand() * w,
        y: rand() * h,
        r:
          layer === 2
            ? 2.2 + rand() * 1.5
            : layer === 1
              ? 1.0 + rand() * 1.15
              : 0.45 + rand() * 0.75,
        layer,
        alpha:
          layer === 2
            ? 0.74 + rand() * 0.22
            : layer === 1
              ? 0.44 + rand() * 0.44
              : 0.24 + rand() * 0.4,
        phase: rand() * Math.PI * 2,
        speed: 0.0009 + rand() * 0.0024,
        tone,
      };
    });

    // 沿银河斜带（左下 -> 右上）聚集的 12 团星云
    const cloudCount = isMobile ? 6 : 12;
    clouds = Array.from({ length: cloudCount }, (_, i) => {
      const t = i / Math.max(1, cloudCount - 1);
      const cx = w * (0.04 + t * 0.92 + (rand() - 0.5) * 0.14);
      const cy = h * (0.86 - t * 0.76 + (rand() - 0.5) * 0.2);
      return {
        x: cx,
        y: cy,
        rx: Math.min(w, 1600) * (0.14 + rand() * 0.14),
        ry: Math.min(h, 960) * (0.09 + rand() * 0.11),
        tAlong: t,
        vx: 0.055 + rand() * 0.055,
        vy: -(0.032 + rand() * 0.035),
        alpha: 0.095 + rand() * 0.085,
        tone: (i % 3) as 0 | 1 | 2,
      };
    });

    const ringCount = isMobile ? 18 : 36;
    ringParticles = Array.from({ length: ringCount }, (_, i) => ({
      angle: rand() * Math.PI * 2,
      radiusMul: 1.24 + rand() * 0.66,
      speed: 0.00018 + rand() * 0.00018,
      size: 1.0 + rand() * 1.8,
      alpha: 0.45 + rand() * 0.48,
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
        cooldown: 1.8,
        length: 140,
      },
      {
        active: false,
        startX: 0,
        startY: 0,
        vx: 0,
        vy: 0,
        progress: 0,
        duration: 1,
        cooldown: 6.4,
        length: 170,
      },
    ];
    resetMeteor(meteors[0], w, h, 1.8);
    resetMeteor(meteors[1], w, h, 6.4);
  };

  const drawGalacticNebula = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    const curtains = [
      {
        x0: -0.08,
        y0: 0.92,
        cx: 0.42,
        cy: 0.56,
        x1: 1.08,
        y1: 0.08,
        width: Math.min(h * 0.28, 250),
        rgb: "46, 134, 248",
        alpha: 0.145,
        phase: 0.0,
      },
      {
        x0: -0.04,
        y0: 0.82,
        cx: 0.52,
        cy: 0.42,
        x1: 1.06,
        y1: -0.02,
        width: Math.min(h * 0.2, 185),
        rgb: "172, 78, 255",
        alpha: 0.13,
        phase: 1.7,
      },
      {
        x0: 0.04,
        y0: 0.96,
        cx: 0.58,
        cy: 0.58,
        x1: 1.1,
        y1: 0.18,
        width: Math.min(h * 0.12, 110),
        rgb: "78, 218, 255",
        alpha: 0.115,
        phase: 3.2,
      },
      {
        x0: -0.06,
        y0: 0.74,
        cx: 0.46,
        cy: 0.48,
        x1: 1.04,
        y1: 0.06,
        width: Math.min(h * 0.065, 58),
        rgb: "238, 198, 255",
        alpha: 0.095,
        phase: 4.9,
      },
    ];

    for (const c of curtains) {
      const breath = 0.84 + 0.16 * Math.sin(now * 0.00034 + c.phase);
      const drift = Math.sin(now * 0.0002 + c.phase) * h * 0.032;
      const g = ctx.createLinearGradient(
        w * c.x0,
        h * c.y0,
        w * c.x1,
        h * c.y1,
      );
      g.addColorStop(0, `rgba(${c.rgb}, 0)`);
      g.addColorStop(0.24, `rgba(${c.rgb}, ${(c.alpha * breath).toFixed(4)})`);
      g.addColorStop(
        0.54,
        `rgba(${c.rgb}, ${(c.alpha * 1.18 * breath).toFixed(4)})`,
      );
      g.addColorStop(
        0.82,
        `rgba(${c.rgb}, ${(c.alpha * 0.65 * breath).toFixed(4)})`,
      );
      g.addColorStop(1, `rgba(${c.rgb}, 0)`);

      ctx.strokeStyle = g;
      ctx.lineWidth = c.width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(w * c.x0, h * c.y0 + drift);
      ctx.quadraticCurveTo(
        w * c.cx,
        h * c.cy - drift * 0.7,
        w * c.x1,
        h * c.y1 + drift * 0.6,
      );
      ctx.stroke();
    }

    ctx.restore();

    // 银河暗尘埃裂隙（增强立体纵深与星云撕裂感）
    ctx.save();
    const dustGrad = ctx.createLinearGradient(0, h * 0.88, w, h * 0.08);
    dustGrad.addColorStop(0, "rgba(4, 6, 18, 0)");
    dustGrad.addColorStop(0.35, "rgba(4, 6, 18, 0.2)");
    dustGrad.addColorStop(0.68, "rgba(4, 6, 18, 0.14)");
    dustGrad.addColorStop(1, "rgba(4, 6, 18, 0)");
    ctx.strokeStyle = dustGrad;
    ctx.lineWidth = Math.min(h * 0.065, 56);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(w * 0.02, h * 0.86);
    ctx.quadraticCurveTo(w * 0.48, h * 0.5, w * 0.96, h * 0.14);
    ctx.stroke();
    ctx.restore();
  };

  const drawBinaryStarFlare = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 置于右侧封面图左上方的开阔星空中，让变形镜头耀斑完整舒展
    const sx = w * 0.61;
    const sy = h * 0.135;
    const pulse = 0.86 + 0.14 * Math.sin(now * 0.00062);

    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // 主星蓝白强光晕
    const mainGlow = ctx.createRadialGradient(
      sx,
      sy,
      0,
      sx,
      sy,
      Math.min(w, h) * 0.22,
    );
    mainGlow.addColorStop(
      0,
      `rgba(255, 255, 255, ${(0.9 * pulse).toFixed(3)})`,
    );
    mainGlow.addColorStop(
      0.08,
      `rgba(148, 224, 255, ${(0.64 * pulse).toFixed(3)})`,
    );
    mainGlow.addColorStop(
      0.26,
      `rgba(68, 152, 255, ${(0.22 * pulse).toFixed(3)})`,
    );
    mainGlow.addColorStop(
      0.6,
      `rgba(148, 86, 255, ${(0.08 * pulse).toFixed(3)})`,
    );
    mainGlow.addColorStop(1, "rgba(4, 7, 20, 0)");
    ctx.fillStyle = mainGlow;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.min(w, h) * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // 电影变形宽银幕水平耀斑（Anamorphic Flare）
    const flareHalf = Math.min(w * 0.34, 420);
    const flareGrad = ctx.createLinearGradient(
      sx - flareHalf,
      sy,
      sx + flareHalf,
      sy,
    );
    flareGrad.addColorStop(0, "rgba(92, 188, 255, 0)");
    flareGrad.addColorStop(
      0.38,
      `rgba(128, 212, 255, ${(0.34 * pulse).toFixed(3)})`,
    );
    flareGrad.addColorStop(
      0.5,
      `rgba(244, 252, 255, ${(0.82 * pulse).toFixed(3)})`,
    );
    flareGrad.addColorStop(
      0.62,
      `rgba(182, 132, 255, ${(0.34 * pulse).toFixed(3)})`,
    );
    flareGrad.addColorStop(1, "rgba(182, 132, 255, 0)");
    ctx.strokeStyle = flareGrad;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx - flareHalf, sy);
    ctx.lineTo(sx + flareHalf, sy);
    ctx.stroke();

    // 衍射四角星芒
    const spikeH = 54 * pulse;
    const spikeV = 42 * pulse;
    ctx.strokeStyle = `rgba(220, 244, 255, ${(0.72 * pulse).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(sx - spikeH, sy);
    ctx.lineTo(sx + spikeH, sy);
    ctx.moveTo(sx, sy - spikeV);
    ctx.lineTo(sx, sy + spikeV);
    ctx.stroke();

    // 伴星（紫晶双星）
    const cx = sx - 36;
    const cy = sy + 20;
    drawGlowSprite(ctx, getStarSprite(2), cx, cy, 28, 0.86 * pulse);
    ctx.fillStyle = "rgba(246, 226, 255, 0.96)";
    ctx.beginPath();
    ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  const drawRingedGasGiant = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const r = Math.min(w, h) * 0.44;
    const px = w * 0.84;
    const py = h * 0.9;
    const tilt = -0.3;
    const pulse = 0.9 + 0.1 * Math.sin(now * 0.00044);

    const drawRingArc = (front: boolean) => {
      const start = front ? 0 : Math.PI;
      const end = front ? Math.PI : Math.PI * 2;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(tilt);

      // 多层冰晶环带（含卡西尼缝间隙）
      const bands: ReadonlyArray<readonly [number, number, number, string]> = [
        [1.86, 0.27, front ? 18 : 14, "118, 198, 255"],
        [1.64, 0.238, front ? 8 : 6, "188, 146, 255"],
        [1.46, 0.212, front ? 22 : 17, "172, 232, 255"],
        [1.27, 0.184, front ? 9 : 7, "94, 162, 240"],
      ];
      for (const [rw, rh, lw, rgb] of bands) {
        const g = ctx.createLinearGradient(-r * rw, 0, r * rw, 0);
        const baseA = front ? 0.26 * pulse : 0.17 * pulse;
        g.addColorStop(0, `rgba(${rgb}, ${(baseA * 1.15).toFixed(3)})`);
        g.addColorStop(0.32, `rgba(${rgb}, ${(baseA * 0.82).toFixed(3)})`);
        g.addColorStop(0.68, `rgba(${rgb}, ${(baseA * 0.35).toFixed(3)})`);
        g.addColorStop(1, `rgba(${rgb}, ${(baseA * 0.15).toFixed(3)})`);
        ctx.strokeStyle = g;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * rw, r * rh, 0, start, end);
        ctx.stroke();

        // 精细环脊高光
        ctx.strokeStyle = `rgba(218, 244, 255, ${(front ? 0.34 : 0.18) * pulse})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * rw, r * rh, 0, start, end);
        ctx.stroke();
      }
      ctx.restore();
    };

    // 1. 后环
    drawRingArc(false);

    // 2. 瑞利散射青紫大气外晕
    const atmo = ctx.createRadialGradient(px, py, r * 0.9, px, py, r * 1.24);
    atmo.addColorStop(0, `rgba(92, 206, 255, ${(0.38 * pulse).toFixed(3)})`);
    atmo.addColorStop(0.36, `rgba(128, 92, 238, ${(0.18 * pulse).toFixed(3)})`);
    atmo.addColorStop(1, "rgba(4, 7, 20, 0)");
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(px, py, r * 1.24, 0, Math.PI * 2);
    ctx.fill();

    // 3. 气态巨行星本体 + 曲面大气云带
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
    sphere.addColorStop(0, "#1c4a82");
    sphere.addColorStop(0.28, "#0e2248");
    sphere.addColorStop(0.62, "#070d20");
    sphere.addColorStop(1, "#03050c");
    ctx.fillStyle = sphere;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);

    // 微弱行星云带纹理
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tilt);
    for (let i = -3; i <= 3; i++) {
      const by = i * r * 0.18;
      ctx.strokeStyle =
        i % 2 === 0 ? "rgba(104, 198, 255, 0.1)" : "rgba(176, 118, 255, 0.08)";
      ctx.lineWidth = r * 0.07;
      ctx.beginPath();
      ctx.ellipse(0, by, r * 1.1, r * 0.14, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();

    // 4. 面向双星的锋利冰青-珍珠白晨昏亮边
    const rim = ctx.createLinearGradient(
      px - r * 0.95,
      py - r * 0.1,
      px + r * 0.15,
      py - r,
    );
    rim.addColorStop(0, "rgba(82, 196, 255, 0)");
    rim.addColorStop(0.32, `rgba(98, 212, 255, ${(0.72 * pulse).toFixed(3)})`);
    rim.addColorStop(0.68, `rgba(232, 248, 255, ${(0.95 * pulse).toFixed(3)})`);
    rim.addColorStop(1, "rgba(172, 128, 255, 0)");
    ctx.strokeStyle = rim;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(px, py, r, Math.PI * 1.02, Math.PI * 1.66);
    ctx.stroke();

    // 5. 前环与环轨冰晶微粒
    drawRingArc(true);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tilt);
    const iceSprite = getStarSprite(1);
    for (const rp of ringParticles) {
      const ang = rp.angle + now * rp.speed;
      const sinA = Math.sin(ang);
      if (sinA < -0.05) continue; // 仅绘制前景冰晶
      const rx = r * rp.radiusMul;
      const ry = r * rp.radiusMul * 0.145;
      const gx = Math.cos(ang) * rx;
      const gy = sinA * ry;
      drawGlowSprite(
        ctx,
        rp.cyan ? iceSprite : getStarSprite(2),
        gx,
        gy,
        rp.size * 3.8,
        rp.alpha * (0.6 + 0.4 * Math.sin(now * 0.002 + rp.angle * 5)),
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

    // 1. 银河斜带等离子星云幕
    drawGalacticNebula(ctx, w, h, now);

    // 2. 沿星系斜带缓慢流动的体积星云团
    for (const c of clouds) {
      if (advance) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.x - c.rx > w || c.y + c.ry < 0) {
          c.x = -c.rx * 0.6;
          c.y = h * (0.72 + rand() * 0.3);
        }
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(1, c.ry / c.rx);
      drawGlowSprite(ctx, getNebulaSprite(c.tone), 0, 0, c.rx, c.alpha);
      ctx.restore();
    }

    // 3. 三层视差深空星海
    for (const s of stars) {
      if (advance) {
        const drift = s.layer === 2 ? 0.042 : s.layer === 1 ? 0.02 : 0.008;
        s.x = (s.x + drift * dt + w) % w;
        s.y = (s.y - drift * 0.52 * dt + h) % h;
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
        const arm = s.r * 4.8 * (0.75 + 0.25 * tw);
        ctx.strokeStyle = `rgba(222, 244, 255, ${(a * 0.88).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(s.x - arm, s.y);
        ctx.lineTo(s.x + arm, s.y);
        ctx.moveTo(s.x, s.y - arm * 1.25);
        ctx.lineTo(s.x, s.y + arm * 1.25);
        ctx.stroke();
      }
    }

    // 4. 右上远空蓝紫双星与变形镜头耀斑
    drawBinaryStarFlare(ctx, w, h, now);

    // 5. 右下巨型冰环气态行星
    drawRingedGasGiant(ctx, w, h, now);

    // 6. 双错峰冰青色流星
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
          resetMeteor(m, w, h, 4.4 + rand() * 4.5);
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
      grad.addColorStop(0, `rgba(244, 252, 255, ${(0.95 * fade).toFixed(3)})`);
      grad.addColorStop(
        0.28,
        `rgba(98, 206, 255, ${(0.68 * fade).toFixed(3)})`,
      );
      grad.addColorStop(1, "rgba(148, 86, 255, 0)");
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.2;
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
