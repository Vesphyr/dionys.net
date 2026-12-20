import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type CloudLobe = {
  nx: number;
  ny: number;
  rx: number;
  ry: number;
  vx: number;
  layer: 0 | 1 | 2;
  sunFacing: number;
  phase: number;
};

type StormBird = {
  x: number;
  y: number;
  scale: number;
  vx: number;
  phase: number;
  bobAmp: number;
};

type TempestParticle = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
  phase: number;
  kind: 0 | 1 | 2; // 0: wind-slanted rain, 1: molten-gold spray ember, 2: emerald sea mist
};

type SunRipple = {
  depth: number;
  spread: number;
  width: number;
  phase: number;
  speed: number;
};

type LightningSeg = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  branch: boolean;
};

function buildLightning(
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  r: () => number,
): LightningSeg[] {
  const segs: LightningSeg[] = [];
  const steps = 12;
  let px = sx;
  let py = sy;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const jit = (1 - Math.abs(t - 0.45)) * 54;
    const nx = sx + (ex - sx) * t + (r() - 0.5) * jit;
    const ny = sy + (ey - sy) * t;
    segs.push({ x0: px, y0: py, x1: nx, y1: ny, branch: false });

    if (i >= 2 && i <= steps - 3 && r() < 0.48) {
      let bx = nx;
      let by = ny;
      const dir = r() < 0.5 ? -1 : 1;
      for (let b = 0; b < 3; b++) {
        const nbx = bx + dir * (14 + r() * 30);
        const nby = by + 16 + r() * 26;
        segs.push({ x0: bx, y0: by, x1: nbx, y1: nby, branch: true });
        bx = nbx;
        by = nby;
      }
    }
    px = nx;
    py = ny;
  }
  return segs;
}

export function createRomanticismScene(): SceneRenderer {
  let cloudLobes: CloudLobe[] = [];
  let birds: StormBird[] = [];
  let particles: TempestParticle[] = [];
  let ripples: SunRipple[] = [];
  let bolt: LightningSeg[] = [];
  let lastEpoch = -1;
  const rand = createRng(1850);

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const r = createRng(1850);

    // 三层雕塑感风暴积雨云团（取代扁平正弦波带；左侧深靛厚云、右翼迎光熔金云沿）
    const lobeCount = isMobile ? 22 : 38;
    cloudLobes = Array.from({ length: lobeCount }, (_, i) => {
      const layer = (i % 3) as 0 | 1 | 2;
      const nx = r() * 1.15 - 0.08;
      // 在右上日落破口处适度留出透光裂隙
      const inGap = nx > 0.66 && nx < 0.9 && layer === 0;
      const ny =
        layer === 0
          ? 0.08 + r() * 0.14
          : layer === 1
            ? 0.18 + r() * 0.16
            : 0.3 + r() * 0.16;
      const sunFacing = Math.max(
        0,
        Math.min(1, 1 - Math.abs(nx - 0.78) * 1.55),
      );
      return {
        nx,
        ny: inGap ? ny - 0.07 : ny,
        rx: Math.min(w, 1700) * (0.09 + r() * 0.12),
        ry: Math.min(h, 1000) * (0.055 + r() * 0.075),
        vx: (0.00001 + layer * 0.000006) * (0.8 + r() * 0.4),
        layer,
        sunFacing,
        phase: r() * Math.PI * 2,
      };
    });

    // 跨越右上金色云隙翱翔的 8 只海鸟剪影
    birds = Array.from({ length: isMobile ? 5 : 8 }, (_, i) => ({
      x: w * (0.56 + r() * 0.34),
      y: h * (0.2 + r() * 0.2),
      scale: 0.62 + (i % 3) * 0.28 + r() * 0.18,
      vx: 0.26 + r() * 0.32,
      phase: r() * Math.PI * 2,
      bobAmp: 5 + r() * 7,
    }));

    particles = Array.from({ length: isMobile ? 60 : 118 }, (_, i) => {
      const kind = (i % 10 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as 0 | 1 | 2;
      return {
        x: r() * w,
        y: kind === 2 ? h * (0.62 + r() * 0.34) : r() * h,
        r: kind === 2 ? 24 + r() * 34 : 0.9 + r() * 1.85,
        vx: kind === 2 ? -0.32 - r() * 0.36 : -1.7 - r() * 2.4,
        vy: kind === 2 ? -(0.06 + r() * 0.09) : 0.46 + r() * 0.72,
        len: 20 + r() * 34,
        alpha: kind === 2 ? 0.085 + r() * 0.065 : 0.2 + r() * 0.42,
        phase: r() * Math.PI * 2,
        kind,
      };
    });

    ripples = Array.from({ length: isMobile ? 36 : 64 }, () => {
      const depth = 0.04 + r() * 0.92;
      return {
        depth,
        spread: (r() - 0.5) * 2,
        width: 16 + depth * 108 * (0.55 + r() * 0.72),
        phase: r() * Math.PI * 2,
        speed: 0.0017 + r() * 0.0028,
      };
    });

    bolt = buildLightning(w * 0.16, h * 0.02, w * 0.22, h * 0.46, r);
  };

  const drawTurnerSunBreakAndClouds = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    dt: number,
    advance: boolean,
    rx: number,
    ry: number,
  ) => {
    const breath = 0.9 + 0.1 * Math.sin(now * 0.00052);

    // 1. 右上炽烈透纳云隙破晓（将高光移出左侧与中央文字阅读带）
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    const rift = ctx.createRadialGradient(
      rx,
      ry,
      0,
      rx,
      ry,
      Math.max(w, h) * 0.62,
    );
    rift.addColorStop(0, `rgba(255, 242, 198, ${(0.68 * breath).toFixed(3)})`);
    rift.addColorStop(
      0.13,
      `rgba(255, 168, 78, ${(0.46 * breath).toFixed(3)})`,
    );
    rift.addColorStop(0.32, `rgba(222, 92, 68, ${(0.22 * breath).toFixed(3)})`);
    rift.addColorStop(0.62, `rgba(88, 56, 114, ${(0.1 * breath).toFixed(3)})`);
    rift.addColorStop(1, "rgba(6, 19, 32, 0)");
    ctx.fillStyle = rift;
    ctx.fillRect(0, 0, w, h);

    // 12 道斜向左下海面倾泻的破云神圣光柱
    const maxLen = Math.hypot(w, h) * 0.94;
    for (let i = 0; i < 12; i++) {
      const ang =
        1.15 + (i / 11) * 1.48 + Math.sin(now * 0.00022 + i * 0.85) * 0.025;
      const spread = i % 2 === 0 ? 0.042 : 0.017;
      const pulse = 0.54 + 0.46 * Math.sin(now * 0.00072 + i * 0.96);
      const a = (i % 2 === 0 ? 0.145 : 0.088) * pulse * breath;
      const g = ctx.createLinearGradient(
        rx,
        ry,
        rx + Math.cos(ang) * maxLen * 0.78,
        ry + Math.sin(ang) * maxLen * 0.78,
      );
      g.addColorStop(0, `rgba(255, 232, 166, ${a.toFixed(4)})`);
      g.addColorStop(0.38, `rgba(255, 146, 68, ${(a * 0.44).toFixed(4)})`);
      g.addColorStop(1, "rgba(255, 146, 68, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(
        rx + Math.cos(ang - spread) * maxLen,
        ry + Math.sin(ang - spread) * maxLen,
      );
      ctx.lineTo(
        rx + Math.cos(ang + spread) * maxLen,
        ry + Math.sin(ang + spread) * maxLen,
      );
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 2. 雕塑感风暴积雨云团（暗靛乌云主体 + 朝向右侧太阳的逆光熔金玫瑰镶边）
    const darkCloud = getGlowSprite(
      "rm4-cloud-dark",
      [
        [0, "rgba(9, 18, 32, 0.92)"],
        [0.52, "rgba(18, 28, 48, 0.58)"],
        [1, "rgba(6, 16, 28, 0)"],
      ],
      128,
    );
    const rimGoldCloud = getGlowSprite(
      "rm4-cloud-rim",
      [
        [0, "rgba(255, 182, 96, 0.88)"],
        [0.44, "rgba(218, 96, 74, 0.42)"],
        [1, "rgba(6, 16, 28, 0)"],
      ],
      128,
    );
    const violetStormCloud = getGlowSprite(
      "rm4-cloud-violet",
      [
        [0, "rgba(74, 48, 98, 0.82)"],
        [0.54, "rgba(26, 28, 56, 0.42)"],
        [1, "rgba(6, 16, 28, 0)"],
      ],
      128,
    );

    for (const c of cloudLobes) {
      if (advance) {
        c.nx += c.vx * dt;
        if (c.nx > 1.16) c.nx = -0.14;
      }
      const cx = c.nx * w;
      const cy = c.ny * h + Math.sin(now * 0.00024 + c.phase) * 5;
      const sunNorm = Math.max(
        0,
        Math.min(1, 1 - Math.abs(c.nx - 0.78) * 1.45),
      );

      // 逆光云沿金霞（偏移向太阳方向）
      if (sunNorm > 0.22) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.translate(cx + c.rx * 0.14, cy + c.ry * 0.22);
        ctx.scale(1, c.ry / c.rx);
        drawGlowSprite(
          ctx,
          rimGoldCloud,
          0,
          0,
          c.rx * 0.96,
          0.16 * sunNorm * breath,
        );
        ctx.restore();
      }

      // 厚重暗靛/紫灰风暴云体
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, c.ry / c.rx);
      drawGlowSprite(
        ctx,
        c.layer === 1 && c.nx < 0.55 ? violetStormCloud : darkCloud,
        0,
        0,
        c.rx,
        c.layer === 0 ? 0.56 : c.layer === 1 ? 0.42 : 0.3,
      );
      ctx.restore();
    }
  };

  const drawStormBirds = (
    ctx: CanvasRenderingContext2D,
    w: number,
    now: number,
    dt: number,
    advance: boolean,
  ) => {
    ctx.save();
    ctx.strokeStyle = "rgba(18, 12, 24, 0.82)";
    ctx.lineCap = "round";
    for (const b of birds) {
      if (advance) {
        b.x += b.vx * dt;
        if (b.x > w + 44) b.x = -44;
      }
      const flap = Math.sin(now * 0.004 + b.phase);
      const by = b.y + Math.sin(now * 0.0011 + b.phase) * b.bobAmp;
      const span = 12.5 * b.scale;
      const lift = flap * 5.2 * b.scale;
      ctx.lineWidth = Math.max(1.2, 1.85 * b.scale);
      ctx.beginPath();
      ctx.moveTo(b.x - span, by - lift);
      ctx.quadraticCurveTo(
        b.x - span * 0.45,
        by - Math.abs(lift) * 0.55 - 3,
        b.x,
        by,
      );
      ctx.quadraticCurveTo(
        b.x + span * 0.45,
        by - Math.abs(lift) * 0.55 - 3,
        b.x + span,
        by - lift,
      );
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawFarLeftLightning = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    advance: boolean,
  ) => {
    if (!advance) return;
    // 闪电严格限定在左侧远端风暴云（x ≈ 12%..22%），不干扰右侧阅读区
    const period = 6200;
    const epoch = Math.floor(now / period);
    const localT = now - epoch * period;
    if (localT > 420) return;

    if (epoch !== lastEpoch) {
      lastEpoch = epoch;
      const sx = w * (0.1 + rand() * 0.12);
      const ex = sx + (rand() - 0.5) * w * 0.08;
      bolt = buildLightning(sx, h * 0.02, ex, h * 0.46, rand);
    }

    let strength = 0;
    if (localT < 80) strength = Math.sin((localT / 80) * Math.PI);
    else if (localT > 125 && localT < 285)
      strength = 0.88 * (1 - (localT - 125) / 160);
    else if (localT >= 285) strength = 0.2 * (1 - (localT - 285) / 135);
    if (strength <= 0.02) return;

    ctx.save();
    ctx.globalCompositeOperation = "screen";

    const flash = ctx.createRadialGradient(
      w * 0.16,
      h * 0.18,
      10,
      w * 0.16,
      h * 0.18,
      w * 0.36,
    );
    flash.addColorStop(
      0,
      `rgba(222, 232, 255, ${(0.26 * strength).toFixed(3)})`,
    );
    flash.addColorStop(
      0.52,
      `rgba(138, 118, 212, ${(0.1 * strength).toFixed(3)})`,
    );
    flash.addColorStop(1, "rgba(6, 19, 32, 0)");
    ctx.fillStyle = flash;
    ctx.fillRect(0, 0, w * 0.65, h * 0.66);

    for (const [lw, color] of [
      [5.5, `rgba(156, 198, 255, ${(0.36 * strength).toFixed(3)})`],
      [1.8, `rgba(250, 252, 255, ${(0.95 * strength).toFixed(3)})`],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (const seg of bolt) {
        ctx.lineWidth = seg.branch ? lw * 0.52 : lw;
        ctx.moveTo(seg.x0, seg.y0);
        ctx.lineTo(seg.x1, seg.y1);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawAivazovskyOcean = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    rx: number,
  ) => {
    const seaTop = h * 0.63;
    const step = Math.max(20, Math.round(w / 54));

    // 七层艾瓦佐夫斯基式逆光透亮翠玉怒涛 -> 深渊普鲁士午夜靛
    const waves = [
      {
        d: 0.0,
        amp: 8,
        f: 0.0052,
        sp: 0.00054,
        topC: "rgba(56, 178, 168, 0.44)",
        botC: "rgba(10, 32, 50, 0.86)",
        foam: "rgba(255, 214, 140, 0.52)",
      },
      {
        d: 0.14,
        amp: 13,
        f: 0.0044,
        sp: 0.00072,
        topC: "rgba(54, 214, 194, 0.5)",
        botC: "rgba(8, 26, 44, 0.9)",
        foam: "rgba(198, 244, 238, 0.46)",
      },
      {
        d: 0.29,
        amp: 18,
        f: 0.0038,
        sp: 0.0009,
        topC: "rgba(44, 206, 188, 0.46)",
        botC: "rgba(6, 22, 38, 0.92)",
        foam: "rgba(255, 206, 136, 0.42)",
      },
      {
        d: 0.46,
        amp: 24,
        f: 0.0031,
        sp: 0.0011,
        topC: "rgba(38, 194, 180, 0.44)",
        botC: "rgba(4, 16, 30, 0.95)",
        foam: "rgba(202, 246, 240, 0.48)",
      },
      {
        d: 0.63,
        amp: 28,
        f: 0.0026,
        sp: 0.0013,
        topC: "rgba(30, 162, 158, 0.36)",
        botC: "rgba(3, 12, 24, 0.97)",
        foam: "rgba(166, 228, 226, 0.38)",
      },
      {
        d: 0.79,
        amp: 32,
        f: 0.0022,
        sp: 0.0015,
        topC: "rgba(22, 120, 128, 0.3)",
        botC: "rgba(2, 9, 18, 0.98)",
        foam: "rgba(138, 206, 212, 0.32)",
      },
      {
        d: 0.93,
        amp: 34,
        f: 0.002,
        sp: 0.0017,
        topC: "rgba(16, 82, 98, 0.26)",
        botC: "rgba(2, 6, 14, 0.99)",
        foam: "rgba(108, 174, 190, 0.24)",
      },
    ];

    for (let i = 0; i < waves.length; i++) {
      const wv = waves[i];
      const baseY = seaTop + (h - seaTop) * wv.d;
      const g = ctx.createLinearGradient(
        0,
        baseY - wv.amp * 1.15,
        0,
        baseY + wv.amp * 2.5,
      );
      g.addColorStop(0, wv.topC);
      g.addColorStop(0.32, wv.botC);
      g.addColorStop(1, "rgba(2, 7, 14, 0.99)");

      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + step; x += step) {
        const ph1 = x * wv.f + now * wv.sp + i * 1.65;
        const ph2 = x * wv.f * 1.9 - now * wv.sp * 0.72 + i * 0.95;
        const crest =
          -Math.pow(0.5 + 0.5 * Math.sin(ph1), 1.65) * wv.amp +
          Math.cos(ph2) * (wv.amp * 0.3);
        ctx.lineTo(x, baseY + crest);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();

      // 浪脊逆光蕾丝碎沫亮线
      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const ph1 = x * wv.f + now * wv.sp + i * 1.65;
        const ph2 = x * wv.f * 1.9 - now * wv.sp * 0.72 + i * 0.95;
        const crest =
          -Math.pow(0.5 + 0.5 * Math.sin(ph1), 1.65) * wv.amp +
          Math.cos(ph2) * (wv.amp * 0.3);
        if (x === 0) ctx.moveTo(x, baseY + crest);
        else ctx.lineTo(x, baseY + crest);
      }
      ctx.strokeStyle = wv.foam;
      ctx.lineWidth = i === 0 ? 2.0 : 1.35;
      ctx.stroke();
    }

    // 锚定右侧太阳下方的熔金海面碎光倒影走廊
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const seaH = h - seaTop;
    ctx.save();
    ctx.translate(rx, seaTop + seaH * 0.28);
    ctx.scale(1.5, 1.0);
    const pool = ctx.createRadialGradient(
      0,
      -seaH * 0.14,
      0,
      0,
      0,
      seaH * 0.78,
    );
    pool.addColorStop(0, "rgba(255, 222, 138, 0.38)");
    pool.addColorStop(0.45, "rgba(255, 136, 62, 0.16)");
    pool.addColorStop(1, "rgba(255, 136, 62, 0)");
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(0, 0, seaH * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (const rp of ripples) {
      const gy = seaTop + seaH * rp.depth;
      const gx =
        rx +
        rp.spread * w * (0.05 + rp.depth * 0.24) +
        Math.sin(now * rp.speed * 0.7 + rp.phase) * 18 * rp.depth;
      const shimmer =
        0.24 +
        0.76 * Math.pow(0.5 + 0.5 * Math.sin(now * rp.speed + rp.phase), 2);
      const a = shimmer * (0.82 - rp.depth * 0.32);
      const half = rp.width * 0.5 * (0.78 + 0.28 * shimmer);
      const lg = ctx.createLinearGradient(gx - half, gy, gx + half, gy);
      lg.addColorStop(0, "rgba(255, 148, 72, 0)");
      lg.addColorStop(0.5, `rgba(255, 224, 146, ${a.toFixed(3)})`);
      lg.addColorStop(1, "rgba(255, 148, 72, 0)");
      ctx.strokeStyle = lg;
      ctx.lineWidth = 1.4 + rp.depth * 2.3;
      ctx.beginPath();
      ctx.moveTo(gx - half, gy);
      ctx.quadraticCurveTo(
        gx,
        gy + Math.sin(now * 0.0022 + rp.phase) * 4.5,
        gx + half,
        gy,
      );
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
    const isMobile = w < 768;
    const rx = w * ((isMobile ? 0.72 : 0.78) + 0.02 * Math.sin(now * 0.00022));
    const ry = h * (isMobile ? 0.22 : 0.28);

    drawTurnerSunBreakAndClouds(ctx, w, h, now, dt, advance, rx, ry);
    drawStormBirds(ctx, w, now, dt, advance);
    drawFarLeftLightning(ctx, w, h, now, advance);
    drawAivazovskyOcean(ctx, w, h, now, rx);

    const emberSp = getGlowSprite("rm4-ember", [
      [0, "rgba(255, 214, 130, 1)"],
      [0.42, "rgba(255, 132, 62, 0.36)"],
      [1, "rgba(255, 132, 62, 0)"],
    ]);
    const mistSp = getGlowSprite(
      "rm4-emerald-mist",
      [
        [0, "rgba(104, 218, 208, 0.85)"],
        [0.5, "rgba(38, 132, 148, 0.28)"],
        [1, "rgba(6, 19, 32, 0)"],
      ],
      96,
    );

    const gust = 1 + 0.4 * Math.sin(now * 0.0006);
    ctx.lineCap = "round";
    for (const p of particles) {
      if (advance) {
        p.x = (p.x + p.vx * gust * dt + w) % w;
        p.y = (p.y + p.vy * dt + h) % h;
        if (p.kind === 2 && p.y < h * 0.58) p.y = h + 24;
      }
      const a = p.alpha * (0.58 + 0.42 * Math.sin(now * 0.0014 + p.phase));

      if (p.kind === 0) {
        const tx = p.x - p.vx * p.len * 0.6;
        const ty = p.y - p.vy * p.len * 0.6;
        ctx.strokeStyle = `rgba(196, 232, 240, ${(a * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      } else if (p.kind === 1) {
        drawGlowSprite(ctx, emberSp, p.x, p.y, p.r * 4.8, a);
      } else {
        drawGlowSprite(ctx, mistSp, p.x, p.y, p.r, a);
      }
    }
  };

  return { resize, render };
}
