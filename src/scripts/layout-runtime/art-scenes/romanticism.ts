import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type CloudPuff = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  vx: number;
  alpha: number;
  tone: 0 | 1 | 2; // 0: copper-lit, 1: brooding heather-violet, 2: Prussian storm-slate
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
  kind: 0 | 1 | 2; // 0: diagonal rain sheet, 1: copper sea-spray ember, 2: cool mist billow
};

type CopperRipple = {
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

function buildLightningBolt(
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  rand: () => number,
): LightningSeg[] {
  const segs: LightningSeg[] = [];
  const steps = 11;
  let px = sx;
  let py = sy;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const jitter = (1 - Math.abs(t - 0.45)) * 58;
    const nx = sx + (ex - sx) * t + (rand() - 0.5) * jitter;
    const ny = sy + (ey - sy) * t;
    segs.push({ x0: px, y0: py, x1: nx, y1: ny, branch: false });

    // 3~4 条分叉支电
    if (i >= 2 && i <= steps - 3 && rand() < 0.42) {
      let bx = nx;
      let by = ny;
      const dir = rand() < 0.5 ? -1 : 1;
      for (let b = 0; b < 3; b++) {
        const nbx = bx + dir * (16 + rand() * 30);
        const nby = by + 18 + rand() * 28;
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
  let clouds: CloudPuff[] = [];
  let particles: TempestParticle[] = [];
  let ripples: CopperRipple[] = [];
  let bolt: LightningSeg[] = [];
  let lastBoltEpoch = -1;
  const rand = createRng(1842);

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const r = createRng(1842);

    clouds = Array.from({ length: isMobile ? 9 : 16 }, (_, i) => ({
      x: r() * w,
      y: h * (0.06 + r() * 0.46),
      rx: Math.min(w, 1600) * (0.14 + r() * 0.2),
      ry: Math.min(h, 960) * (0.07 + r() * 0.1),
      vx: 0.16 + r() * 0.26,
      alpha: 0.1 + r() * 0.12,
      tone: (i % 3) as 0 | 1 | 2,
    }));

    particles = Array.from({ length: isMobile ? 58 : 115 }, (_, i) => {
      const kind = (i % 10 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as 0 | 1 | 2;
      return {
        x: r() * w,
        y: kind === 2 ? h * (0.62 + r() * 0.36) : r() * h,
        r: kind === 2 ? 22 + r() * 34 : 0.9 + r() * 1.9,
        vx: kind === 2 ? 0.34 + r() * 0.36 : 1.7 + r() * 2.6,
        vy: kind === 2 ? -(0.06 + r() * 0.1) : 0.42 + r() * 0.72,
        len: 20 + r() * 36,
        alpha: kind === 2 ? 0.08 + r() * 0.07 : 0.22 + r() * 0.44,
        phase: r() * Math.PI * 2,
        kind,
      };
    });

    ripples = Array.from({ length: isMobile ? 32 : 55 }, () => {
      const depth = 0.04 + r() * 0.92;
      return {
        depth,
        spread: (r() - 0.5) * 2,
        width: 14 + depth * 96 * (0.55 + r() * 0.7),
        phase: r() * Math.PI * 2,
        speed: 0.0016 + r() * 0.0026,
      };
    });

    bolt = buildLightningBolt(w * 0.24, h * 0.04, w * 0.33, h * 0.46, r);
  };

  const drawBillowingStormClouds = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    dt: number,
    advance: boolean,
  ) => {
    const copperCloud = getGlowSprite(
      "rm2-cloud-copper",
      [
        [0, "rgba(245, 138, 66, 0.95)"],
        [0.48, "rgba(168, 78, 56, 0.46)"],
        [1, "rgba(12, 18, 30, 0)"],
      ],
      128,
    );
    const violetCloud = getGlowSprite(
      "rm2-cloud-violet",
      [
        [0, "rgba(92, 66, 118, 0.92)"],
        [0.58, "rgba(42, 34, 68, 0.48)"],
        [1, "rgba(8, 16, 26, 0)"],
      ],
      128,
    );
    const slateCloud = getGlowSprite(
      "rm2-cloud-slate",
      [
        [0, "rgba(28, 52, 74, 0.95)"],
        [0.62, "rgba(14, 28, 44, 0.48)"],
        [1, "rgba(6, 14, 24, 0)"],
      ],
      128,
    );

    // 1. 软体积风暴云团漂移
    for (const c of clouds) {
      if (advance) {
        c.x += c.vx * dt;
        if (c.x - c.rx > w) c.x = -c.rx;
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(1, c.ry / c.rx);
      const sp =
        c.tone === 0 ? copperCloud : c.tone === 1 ? violetCloud : slateCloud;
      drawGlowSprite(ctx, sp, 0, 0, c.rx, c.alpha);
      ctx.restore();
    }

    // 2. 五层纯有机翻涌积雨云剪影（底缘被炽烈日落铜光镀亮）
    const banks = [
      {
        y: h * 0.16,
        amp: 26,
        f1: 0.0036,
        f2: 0.0085,
        sp: 0.00018,
        fill: "rgba(14, 22, 36, 0.44)",
        rim: "rgba(245, 148, 82, 0.16)",
      },
      {
        y: h * 0.28,
        amp: 34,
        f1: 0.0028,
        f2: 0.0072,
        sp: 0.00024,
        fill: "rgba(22, 24, 42, 0.42)",
        rim: "rgba(248, 162, 86, 0.22)",
      },
      {
        y: h * 0.39,
        amp: 30,
        f1: 0.0032,
        f2: 0.009,
        sp: 0.0003,
        fill: "rgba(32, 26, 48, 0.36)",
        rim: "rgba(255, 198, 120, 0.26)",
      },
      {
        y: h * 0.5,
        amp: 24,
        f1: 0.004,
        f2: 0.0105,
        sp: 0.00035,
        fill: "rgba(16, 30, 48, 0.32)",
        rim: "rgba(255, 178, 104, 0.28)",
      },
      {
        y: h * 0.59,
        amp: 18,
        f1: 0.0046,
        f2: 0.012,
        sp: 0.00042,
        fill: "rgba(12, 24, 38, 0.28)",
        rim: "rgba(245, 152, 86, 0.22)",
      },
    ];
    const step = Math.max(24, Math.round(w / 46));
    for (let i = 0; i < banks.length; i++) {
      const b = banks[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let x = 0; x <= w + step; x += step) {
        const billow =
          Math.sin(x * b.f1 + now * b.sp + i * 2.1) * b.amp +
          Math.sin(x * b.f2 - now * b.sp * 1.4 + i) * (b.amp * 0.44) +
          Math.cos(x * b.f1 * 2.2 + now * b.sp * 0.8) * (b.amp * 0.26);
        ctx.lineTo(x, b.y + billow);
      }
      ctx.lineTo(w, 0);
      ctx.closePath();
      ctx.fillStyle = b.fill;
      ctx.fill();

      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const billow =
          Math.sin(x * b.f1 + now * b.sp + i * 2.1) * b.amp +
          Math.sin(x * b.f2 - now * b.sp * 1.4 + i) * (b.amp * 0.44) +
          Math.cos(x * b.f1 * 2.2 + now * b.sp * 0.8) * (b.amp * 0.26);
        if (x === 0) ctx.moveTo(x, b.y + billow);
        else ctx.lineTo(x, b.y + billow);
      }
      ctx.strokeStyle = b.rim;
      ctx.lineWidth = i >= 2 ? 1.5 : 1.0;
      ctx.stroke();
    }
  };

  const drawTurnerCloudRift = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    rx: number,
    ry: number,
  ) => {
    const breath = 0.86 + 0.14 * Math.sin(now * 0.00055);
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // 右偏（65%）熔铜琥珀云隙漩涡
    const rift = ctx.createRadialGradient(
      rx,
      ry,
      0,
      rx,
      ry,
      Math.max(w, h) * 0.56,
    );
    rift.addColorStop(0, `rgba(255, 224, 152, ${(0.5 * breath).toFixed(3)})`);
    rift.addColorStop(
      0.16,
      `rgba(245, 138, 66, ${(0.34 * breath).toFixed(3)})`,
    );
    rift.addColorStop(0.42, `rgba(162, 74, 72, ${(0.16 * breath).toFixed(3)})`);
    rift.addColorStop(0.7, `rgba(86, 62, 108, ${(0.1 * breath).toFixed(3)})`);
    rift.addColorStop(1, "rgba(8, 19, 29, 0)");
    ctx.fillStyle = rift;
    ctx.fillRect(0, 0, w, h);

    // 10 道有机不对称斜射云隙光柱（从右上云隙斜照左下怒海）
    const rayAngles = [
      1.82, 1.94, 2.04, 2.13, 2.24, 2.34, 2.42, 2.52, 2.66, 1.66,
    ];
    const maxLen = Math.hypot(w, h) * 0.92;
    for (let i = 0; i < rayAngles.length; i++) {
      const ang = rayAngles[i] + Math.sin(now * 0.00024 + i * 0.9) * 0.03;
      const spread = i % 2 === 0 ? 0.044 : 0.02;
      const pulse = 0.54 + 0.46 * Math.sin(now * 0.00072 + i * 1.15);
      const a = (i % 2 === 0 ? 0.145 : 0.095) * pulse * breath;
      const g = ctx.createLinearGradient(
        rx,
        ry,
        rx + Math.cos(ang) * maxLen * 0.85,
        ry + Math.sin(ang) * maxLen * 0.85,
      );
      g.addColorStop(0, `rgba(255, 212, 138, ${a.toFixed(4)})`);
      g.addColorStop(0.42, `rgba(245, 138, 66, ${(a * 0.44).toFixed(4)})`);
      g.addColorStop(1, "rgba(245, 138, 66, 0)");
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
  };

  const drawPeriodicLightning = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    advance: boolean,
  ) => {
    if (!advance) return;
    // 每 9.5s 触发一次短暂双闪分叉闪电（增强崇高风暴戏剧感）
    const period = 9500;
    const epoch = Math.floor(now / period);
    const localT = now - epoch * period;
    if (localT > 420) return;

    if (epoch !== lastBoltEpoch) {
      lastBoltEpoch = epoch;
      const sx = w * (0.14 + rand() * 0.24);
      const ex = sx + (rand() - 0.35) * w * 0.14;
      bolt = buildLightningBolt(sx, h * 0.02, ex, h * 0.48, rand);
    }

    // 双脉冲衰减曲线
    let strength = 0;
    if (localT < 90) strength = Math.sin((localT / 90) * Math.PI);
    else if (localT > 135 && localT < 290)
      strength = 0.85 * (1 - (localT - 135) / 155);
    else if (localT >= 290) strength = 0.18 * (1 - (localT - 290) / 130);
    if (strength <= 0.02) return;

    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // 云层银紫泛光照亮左上方雷云
    const flash = ctx.createRadialGradient(
      w * 0.24,
      h * 0.22,
      10,
      w * 0.24,
      h * 0.22,
      w * 0.48,
    );
    flash.addColorStop(
      0,
      `rgba(218, 228, 255, ${(0.22 * strength).toFixed(3)})`,
    );
    flash.addColorStop(
      0.5,
      `rgba(128, 114, 198, ${(0.1 * strength).toFixed(3)})`,
    );
    flash.addColorStop(1, "rgba(8, 19, 29, 0)");
    ctx.fillStyle = flash;
    ctx.fillRect(0, 0, w, h * 0.72);

    // 外层青紫辉光 + 内层纯白主电弧
    for (const [lw, color] of [
      [5.5, `rgba(148, 188, 255, ${(0.34 * strength).toFixed(3)})`],
      [1.8, `rgba(248, 250, 255, ${(0.92 * strength).toFixed(3)})`],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (const seg of bolt) {
        ctx.lineWidth = seg.branch ? lw * 0.55 : lw;
        ctx.moveTo(seg.x0, seg.y0);
        ctx.lineTo(seg.x1, seg.y1);
      }
      ctx.stroke();
    }

    ctx.restore();
  };

  const drawChurningOcean = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    rx: number,
  ) => {
    const seaTop = h * 0.65;
    const step = Math.max(22, Math.round(w / 52));

    // 六层波峰锐利的普鲁士青黛风暴怒涛（无直线地平线！）
    const waves = [
      {
        d: 0.0,
        amp: 7,
        f: 0.0052,
        sp: 0.00058,
        fill: "rgba(18, 42, 62, 0.78)",
        foam: "rgba(255, 198, 128, 0.42)",
      },
      {
        d: 0.14,
        amp: 12,
        f: 0.0044,
        sp: 0.00078,
        fill: "rgba(14, 34, 52, 0.84)",
        foam: "rgba(148, 212, 232, 0.34)",
      },
      {
        d: 0.32,
        amp: 17,
        f: 0.0036,
        sp: 0.00096,
        fill: "rgba(10, 26, 44, 0.88)",
        foam: "rgba(245, 152, 86, 0.28)",
      },
      {
        d: 0.51,
        amp: 22,
        f: 0.003,
        sp: 0.00118,
        fill: "rgba(7, 20, 35, 0.92)",
        foam: "rgba(128, 198, 224, 0.32)",
      },
      {
        d: 0.71,
        amp: 27,
        f: 0.0025,
        sp: 0.00138,
        fill: "rgba(5, 14, 26, 0.96)",
        foam: "rgba(108, 184, 212, 0.28)",
      },
      {
        d: 0.88,
        amp: 30,
        f: 0.0022,
        sp: 0.00158,
        fill: "rgba(3, 9, 18, 0.98)",
        foam: "rgba(88, 156, 188, 0.22)",
      },
    ];

    for (let i = 0; i < waves.length; i++) {
      const wv = waves[i];
      const baseY = seaTop + (h - seaTop) * wv.d;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + step; x += step) {
        // 拟余摆线浪峰（浪顶尖锐、浪谷宽缓）
        const ph1 = x * wv.f + now * wv.sp + i * 1.7;
        const ph2 = x * wv.f * 1.85 - now * wv.sp * 0.72 + i * 0.9;
        const crest =
          -Math.pow(0.5 + 0.5 * Math.sin(ph1), 1.6) * wv.amp +
          Math.cos(ph2) * (wv.amp * 0.32);
        ctx.lineTo(x, baseY + crest);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = wv.fill;
      ctx.fill();

      // 浪脊碎沫亮边
      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const ph1 = x * wv.f + now * wv.sp + i * 1.7;
        const ph2 = x * wv.f * 1.85 - now * wv.sp * 0.72 + i * 0.9;
        const crest =
          -Math.pow(0.5 + 0.5 * Math.sin(ph1), 1.6) * wv.amp +
          Math.cos(ph2) * (wv.amp * 0.32);
        if (x === 0) ctx.moveTo(x, baseY + crest);
        else ctx.lineTo(x, baseY + crest);
      }
      ctx.strokeStyle = wv.foam;
      ctx.lineWidth = i === 0 ? 1.8 : 1.25;
      ctx.stroke();
    }

    // 右偏云隙下破碎燃烧的赤铜-琥珀波光倒影
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const seaH = h - seaTop;
    ctx.save();
    ctx.translate(rx, seaTop + seaH * 0.32);
    ctx.scale(1.6, 1.0);
    const pool = ctx.createRadialGradient(
      0,
      -seaH * 0.14,
      0,
      0,
      0,
      seaH * 0.72,
    );
    pool.addColorStop(0, "rgba(255, 198, 118, 0.3)");
    pool.addColorStop(0.45, "rgba(245, 128, 56, 0.14)");
    pool.addColorStop(1, "rgba(245, 128, 56, 0)");
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(0, 0, seaH * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (const rp of ripples) {
      const gy = seaTop + seaH * rp.depth;
      const gx =
        rx +
        rp.spread * w * (0.06 + rp.depth * 0.24) +
        Math.sin(now * rp.speed * 0.7 + rp.phase) * 18 * rp.depth;
      const shimmer =
        0.24 +
        0.76 * Math.pow(0.5 + 0.5 * Math.sin(now * rp.speed + rp.phase), 2);
      const a = shimmer * (0.78 - rp.depth * 0.34);
      const half = rp.width * 0.5 * (0.78 + 0.28 * shimmer);
      const g = ctx.createLinearGradient(gx - half, gy, gx + half, gy);
      g.addColorStop(0, "rgba(245, 138, 66, 0)");
      g.addColorStop(0.5, `rgba(255, 212, 134, ${a.toFixed(3)})`);
      g.addColorStop(1, "rgba(245, 138, 66, 0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.4 + rp.depth * 2.2;
      ctx.beginPath();
      ctx.moveTo(gx - half, gy);
      ctx.quadraticCurveTo(
        gx,
        gy + Math.sin(now * 0.002 + rp.phase) * 4.5,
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
    const rx = w * (0.65 + 0.025 * Math.sin(now * 0.00022));
    const ry = h * 0.44;

    drawBillowingStormClouds(ctx, w, h, now, dt, advance);
    drawTurnerCloudRift(ctx, w, h, now, rx, ry);
    drawPeriodicLightning(ctx, w, h, now, advance);
    drawChurningOcean(ctx, w, h, now, rx);

    // 阵风斜掠暴雨丝、铜琥珀水沫与海雾
    const emberSprite = getGlowSprite("rm2-copper-ember", [
      [0, "rgba(255, 202, 118, 1)"],
      [0.42, "rgba(245, 128, 56, 0.36)"],
      [1, "rgba(245, 128, 56, 0)"],
    ]);
    const mistSprite = getGlowSprite(
      "rm2-sea-mist",
      [
        [0, "rgba(156, 212, 232, 0.85)"],
        [0.5, "rgba(86, 148, 182, 0.3)"],
        [1, "rgba(8, 19, 29, 0)"],
      ],
      96,
    );

    const gust = 1 + 0.44 * Math.sin(now * 0.00062);
    ctx.lineCap = "round";
    for (const p of particles) {
      if (advance) {
        p.x = (p.x + p.vx * gust * dt + w) % w;
        p.y = (p.y + p.vy * dt + h) % h;
        if (p.kind === 2 && p.y < h * 0.58) p.y = h + 24;
      }
      const a = p.alpha * (0.58 + 0.42 * Math.sin(now * 0.0014 + p.phase));

      if (p.kind === 0) {
        const tx = p.x - p.vx * p.len * 0.65;
        const ty = p.y - p.vy * p.len * 0.65;
        ctx.strokeStyle = `rgba(176, 218, 238, ${(a * 0.78).toFixed(3)})`;
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      } else if (p.kind === 1) {
        drawGlowSprite(ctx, emberSprite, p.x, p.y, p.r * 5.0, a);
      } else {
        drawGlowSprite(ctx, mistSprite, p.x, p.y, p.r, a);
      }
    }
  };

  return { resize, render };
}
