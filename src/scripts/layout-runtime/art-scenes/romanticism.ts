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
  tone: 0 | 1 | 2; // 0: molten apricot-gold, 1: rose-violet thunder, 2: Prussian-slate gloom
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
    const jit = (1 - Math.abs(t - 0.45)) * 62;
    const nx = sx + (ex - sx) * t + (r() - 0.5) * jit;
    const ny = sy + (ey - sy) * t;
    segs.push({ x0: px, y0: py, x1: nx, y1: ny, branch: false });

    if (i >= 2 && i <= steps - 3 && r() < 0.48) {
      let bx = nx;
      let by = ny;
      const dir = r() < 0.5 ? -1 : 1;
      for (let b = 0; b < 3; b++) {
        const nbx = bx + dir * (16 + r() * 34);
        const nby = by + 18 + r() * 28;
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
  let birds: StormBird[] = [];
  let particles: TempestParticle[] = [];
  let ripples: SunRipple[] = [];
  let bolt: LightningSeg[] = [];
  let lastEpoch = -1;
  let boltSide = 0;
  const rand = createRng(1850);

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const r = createRng(1850);

    clouds = Array.from({ length: isMobile ? 10 : 18 }, (_, i) => ({
      x: r() * w,
      y: h * (0.05 + r() * 0.48),
      rx: Math.min(w, 1600) * (0.14 + r() * 0.2),
      ry: Math.min(h, 960) * (0.07 + r() * 0.1),
      vx: 0.16 + r() * 0.26,
      alpha: 0.11 + r() * 0.13,
      tone: (i % 3) as 0 | 1 | 2,
    }));

    // 跨越金色云隙振翅翱翔的海鸟剪影（瞬间拉开史诗级崇高空间尺度！）
    birds = Array.from({ length: isMobile ? 5 : 8 }, (_, i) => ({
      x: w * (0.28 + r() * 0.48),
      y: h * (0.24 + r() * 0.22),
      scale: 0.65 + (i % 3) * 0.28 + r() * 0.2,
      vx: 0.28 + r() * 0.34,
      phase: r() * Math.PI * 2,
      bobAmp: 6 + r() * 8,
    }));

    particles = Array.from({ length: isMobile ? 62 : 125 }, (_, i) => {
      const kind = (i % 10 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as 0 | 1 | 2;
      return {
        x: r() * w,
        y: kind === 2 ? h * (0.6 + r() * 0.36) : r() * h,
        r: kind === 2 ? 22 + r() * 34 : 0.9 + r() * 1.9,
        vx: kind === 2 ? 0.34 + r() * 0.38 : 1.85 + r() * 2.8,
        vy: kind === 2 ? -(0.06 + r() * 0.1) : 0.44 + r() * 0.78,
        len: 22 + r() * 38,
        alpha: kind === 2 ? 0.09 + r() * 0.07 : 0.22 + r() * 0.46,
        phase: r() * Math.PI * 2,
        kind,
      };
    });

    ripples = Array.from({ length: isMobile ? 34 : 60 }, () => {
      const depth = 0.04 + r() * 0.92;
      return {
        depth,
        spread: (r() - 0.5) * 2,
        width: 16 + depth * 104 * (0.55 + r() * 0.72),
        phase: r() * Math.PI * 2,
        speed: 0.0017 + r() * 0.0028,
      };
    });

    bolt = buildLightning(w * 0.22, h * 0.02, w * 0.32, h * 0.48, r);
  };

  const drawSkyCloudsAndRift = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    dt: number,
    advance: boolean,
    rx: number,
    ry: number,
  ) => {
    const apricotCloud = getGlowSprite(
      "rm3-cloud-apricot",
      [
        [0, "rgba(255, 168, 86, 0.95)"],
        [0.46, "rgba(218, 92, 68, 0.48)"],
        [1, "rgba(10, 22, 34, 0)"],
      ],
      128,
    );
    const violetCloud = getGlowSprite(
      "rm3-cloud-violet",
      [
        [0, "rgba(116, 72, 134, 0.92)"],
        [0.56, "rgba(44, 34, 72, 0.48)"],
        [1, "rgba(7, 18, 28, 0)"],
      ],
      128,
    );
    const slateCloud = getGlowSprite(
      "rm3-cloud-slate",
      [
        [0, "rgba(24, 52, 74, 0.95)"],
        [0.62, "rgba(12, 28, 44, 0.48)"],
        [1, "rgba(6, 16, 26, 0)"],
      ],
      128,
    );

    // 1. 炽烈透纳日落云隙漩涡 + 14 道破云金霞光柱
    const breath = 0.88 + 0.12 * Math.sin(now * 0.00056);
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    const rift = ctx.createRadialGradient(
      rx,
      ry,
      0,
      rx,
      ry,
      Math.max(w, h) * 0.58,
    );
    rift.addColorStop(0, `rgba(255, 240, 190, ${(0.62 * breath).toFixed(3)})`);
    rift.addColorStop(
      0.14,
      `rgba(255, 166, 76, ${(0.42 * breath).toFixed(3)})`,
    );
    rift.addColorStop(0.34, `rgba(224, 96, 74, ${(0.22 * breath).toFixed(3)})`);
    rift.addColorStop(
      0.62,
      `rgba(108, 68, 128, ${(0.12 * breath).toFixed(3)})`,
    );
    rift.addColorStop(1, "rgba(7, 22, 34, 0)");
    ctx.fillStyle = rift;
    ctx.fillRect(0, 0, w, h);

    // 14 道宽窄交错的神圣破云光柱（向海面辐射倾泻）
    const maxLen = Math.hypot(w, h) * 0.96;
    for (let i = 0; i < 14; i++) {
      const ang =
        0.85 + (i / 13) * 1.95 + Math.sin(now * 0.00024 + i * 0.8) * 0.03;
      const spread = i % 2 === 0 ? 0.046 : 0.019;
      const pulse = 0.54 + 0.46 * Math.sin(now * 0.00076 + i * 0.92);
      const a = (i % 2 === 0 ? 0.16 : 0.1) * pulse * breath;
      const g = ctx.createLinearGradient(
        rx,
        ry,
        rx + Math.cos(ang) * maxLen * 0.82,
        ry + Math.sin(ang) * maxLen * 0.82,
      );
      g.addColorStop(0, `rgba(255, 228, 158, ${a.toFixed(4)})`);
      g.addColorStop(0.4, `rgba(255, 146, 68, ${(a * 0.46).toFixed(4)})`);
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

    // 2. 漂移体积风暴云团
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
        c.tone === 0 ? apricotCloud : c.tone === 1 ? violetCloud : slateCloud,
        0,
        0,
        c.rx,
        c.alpha,
      );
      ctx.restore();
    }

    // 3. 五层雕塑感翻涌乌云剪影 + 炽亮金杏云脊逆光镶边
    const banks = [
      {
        y: h * 0.14,
        amp: 24,
        f1: 0.0038,
        f2: 0.0088,
        sp: 0.00018,
        fill: "rgba(12, 20, 36, 0.46)",
        rim: "rgba(255, 168, 92, 0.2)",
      },
      {
        y: h * 0.26,
        amp: 32,
        f1: 0.0029,
        f2: 0.0074,
        sp: 0.00024,
        fill: "rgba(24, 22, 44, 0.42)",
        rim: "rgba(255, 186, 102, 0.28)",
      },
      {
        y: h * 0.37,
        amp: 28,
        f1: 0.0033,
        f2: 0.0092,
        sp: 0.0003,
        fill: "rgba(34, 24, 50, 0.36)",
        rim: "rgba(255, 212, 128, 0.34)",
      },
      {
        y: h * 0.48,
        amp: 22,
        f1: 0.0041,
        f2: 0.0108,
        sp: 0.00036,
        fill: "rgba(14, 30, 48, 0.3)",
        rim: "rgba(255, 184, 106, 0.3)",
      },
      {
        y: h * 0.56,
        amp: 16,
        f1: 0.0048,
        f2: 0.0124,
        sp: 0.00042,
        fill: "rgba(10, 24, 38, 0.24)",
        rim: "rgba(255, 160, 86, 0.24)",
      },
    ];
    const step = Math.max(22, Math.round(w / 48));
    for (let i = 0; i < banks.length; i++) {
      const b = banks[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let x = 0; x <= w + step; x += step) {
        const billow =
          Math.sin(x * b.f1 + now * b.sp + i * 2.1) * b.amp +
          Math.sin(x * b.f2 - now * b.sp * 1.4 + i) * (b.amp * 0.46) +
          Math.cos(x * b.f1 * 2.2 + now * b.sp * 0.8) * (b.amp * 0.28);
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
          Math.sin(x * b.f2 - now * b.sp * 1.4 + i) * (b.amp * 0.46) +
          Math.cos(x * b.f1 * 2.2 + now * b.sp * 0.8) * (b.amp * 0.28);
        if (x === 0) ctx.moveTo(x, b.y + billow);
        else ctx.lineTo(x, b.y + billow);
      }
      ctx.strokeStyle = b.rim;
      ctx.lineWidth = i >= 2 ? 1.8 : 1.1;
      ctx.stroke();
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
    ctx.strokeStyle = "rgba(22, 16, 28, 0.78)";
    ctx.lineCap = "round";
    for (const b of birds) {
      if (advance) {
        b.x += b.vx * dt;
        if (b.x > w + 40) b.x = -40;
      }
      const flap = Math.sin(now * 0.0042 + b.phase);
      const by = b.y + Math.sin(now * 0.0012 + b.phase) * b.bobAmp;
      const span = 12 * b.scale;
      const lift = flap * 5.2 * b.scale;
      ctx.lineWidth = Math.max(1.2, 1.8 * b.scale);
      ctx.beginPath();
      ctx.moveTo(b.x - span, by - lift);
      ctx.quadraticCurveTo(
        b.x - span * 0.45,
        by - Math.abs(lift) * 0.6 - 3,
        b.x,
        by,
      );
      ctx.quadraticCurveTo(
        b.x + span * 0.45,
        by - Math.abs(lift) * 0.6 - 3,
        b.x + span,
        by - lift,
      );
      ctx.stroke();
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
    // 每 5.5 秒左右交替闪电（剧烈却短暂，绝不刺眼）
    const period = 5500;
    const epoch = Math.floor(now / period);
    const localT = now - epoch * period;
    if (localT > 440) return;

    if (epoch !== lastEpoch) {
      lastEpoch = epoch;
      boltSide = 1 - boltSide;
      const sx =
        boltSide === 0
          ? w * (0.16 + rand() * 0.16)
          : w * (0.68 + rand() * 0.18);
      const ex = sx + (rand() - 0.5) * w * 0.14;
      bolt = buildLightning(sx, h * 0.02, ex, h * 0.48, rand);
    }

    let strength = 0;
    if (localT < 85) strength = Math.sin((localT / 85) * Math.PI);
    else if (localT > 130 && localT < 300)
      strength = 0.92 * (1 - (localT - 130) / 170);
    else if (localT >= 300) strength = 0.2 * (1 - (localT - 300) / 140);
    if (strength <= 0.02) return;

    ctx.save();
    ctx.globalCompositeOperation = "screen";

    const fx = boltSide === 0 ? w * 0.24 : w * 0.76;
    const flash = ctx.createRadialGradient(
      fx,
      h * 0.2,
      10,
      fx,
      h * 0.2,
      w * 0.44,
    );
    flash.addColorStop(
      0,
      `rgba(222, 232, 255, ${(0.28 * strength).toFixed(3)})`,
    );
    flash.addColorStop(
      0.5,
      `rgba(148, 122, 218, ${(0.12 * strength).toFixed(3)})`,
    );
    flash.addColorStop(1, "rgba(7, 22, 34, 0)");
    ctx.fillStyle = flash;
    ctx.fillRect(0, 0, w, h * 0.7);

    for (const [lw, color] of [
      [6.0, `rgba(156, 198, 255, ${(0.38 * strength).toFixed(3)})`],
      [2.0, `rgba(250, 252, 255, ${(0.95 * strength).toFixed(3)})`],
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
    const seaTop = h * 0.62;
    const step = Math.max(20, Math.round(w / 54));

    // 七层艾瓦佐夫斯基式逆光祖母绿-青黛透明怒涛！
    const waves = [
      {
        d: 0.0,
        amp: 8,
        f: 0.0054,
        sp: 0.00056,
        topC: "rgba(54, 146, 148, 0.42)",
        botC: "rgba(12, 34, 54, 0.84)",
        foam: "rgba(255, 212, 138, 0.54)",
      },
      {
        d: 0.14,
        amp: 13,
        f: 0.0046,
        sp: 0.00074,
        topC: "rgba(46, 174, 172, 0.36)",
        botC: "rgba(10, 28, 48, 0.88)",
        foam: "rgba(182, 236, 232, 0.42)",
      },
      {
        d: 0.29,
        amp: 18,
        f: 0.0038,
        sp: 0.00092,
        topC: "rgba(42, 188, 178, 0.38)",
        botC: "rgba(8, 24, 42, 0.9)",
        foam: "rgba(255, 198, 128, 0.38)",
      },
      {
        d: 0.45,
        amp: 24,
        f: 0.0032,
        sp: 0.00112,
        topC: "rgba(38, 192, 180, 0.42)",
        botC: "rgba(6, 18, 34, 0.94)",
        foam: "rgba(196, 242, 238, 0.44)",
      },
      {
        d: 0.62,
        amp: 28,
        f: 0.0027,
        sp: 0.00132,
        topC: "rgba(32, 168, 162, 0.36)",
        botC: "rgba(5, 14, 28, 0.96)",
        foam: "rgba(162, 224, 224, 0.38)",
      },
      {
        d: 0.78,
        amp: 32,
        f: 0.0023,
        sp: 0.00152,
        topC: "rgba(24, 126, 132, 0.32)",
        botC: "rgba(4, 10, 22, 0.98)",
        foam: "rgba(138, 206, 212, 0.32)",
      },
      {
        d: 0.92,
        amp: 34,
        f: 0.002,
        sp: 0.00172,
        topC: "rgba(18, 86, 102, 0.28)",
        botC: "rgba(3, 7, 16, 0.99)",
        foam: "rgba(112, 176, 192, 0.24)",
      },
    ];

    for (let i = 0; i < waves.length; i++) {
      const wv = waves[i];
      const baseY = seaTop + (h - seaTop) * wv.d;
      const g = ctx.createLinearGradient(
        0,
        baseY - wv.amp * 1.1,
        0,
        baseY + wv.amp * 2.4,
      );
      g.addColorStop(0, wv.topC);
      g.addColorStop(0.32, wv.botC);
      g.addColorStop(1, "rgba(3, 8, 16, 0.98)");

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

      // 浪脊卷起碎沫亮线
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

    // 熔金赤珊瑚海面碎光倒影
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const seaH = h - seaTop;
    ctx.save();
    ctx.translate(rx, seaTop + seaH * 0.28);
    ctx.scale(1.65, 1.0);
    const pool = ctx.createRadialGradient(
      0,
      -seaH * 0.14,
      0,
      0,
      0,
      seaH * 0.76,
    );
    pool.addColorStop(0, "rgba(255, 218, 134, 0.34)");
    pool.addColorStop(0.45, "rgba(255, 136, 62, 0.16)");
    pool.addColorStop(1, "rgba(255, 136, 62, 0)");
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(0, 0, seaH * 0.76, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (const rp of ripples) {
      const gy = seaTop + seaH * rp.depth;
      const gx =
        rx +
        rp.spread * w * (0.06 + rp.depth * 0.25) +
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
    const rx = w * (0.58 + 0.025 * Math.sin(now * 0.00022));
    const ry = h * 0.38;

    drawSkyCloudsAndRift(ctx, w, h, now, dt, advance, rx, ry);
    drawStormBirds(ctx, w, now, dt, advance);
    drawPeriodicLightning(ctx, w, h, now, advance);
    drawAivazovskyOcean(ctx, w, h, now, rx);

    const emberSp = getGlowSprite("rm3-ember", [
      [0, "rgba(255, 212, 128, 1)"],
      [0.42, "rgba(255, 132, 62, 0.38)"],
      [1, "rgba(255, 132, 62, 0)"],
    ]);
    const mistSp = getGlowSprite(
      "rm3-emerald-mist",
      [
        [0, "rgba(108, 214, 208, 0.85)"],
        [0.5, "rgba(42, 136, 152, 0.3)"],
        [1, "rgba(7, 22, 34, 0)"],
      ],
      96,
    );

    const gust = 1 + 0.44 * Math.sin(now * 0.00062);
    ctx.lineCap = "round";
    for (const p of particles) {
      if (advance) {
        p.x = (p.x + p.vx * gust * dt + w) % w;
        p.y = (p.y + p.vy * dt + h) % h;
        if (p.kind === 2 && p.y < h * 0.56) p.y = h + 24;
      }
      const a = p.alpha * (0.58 + 0.42 * Math.sin(now * 0.0014 + p.phase));

      if (p.kind === 0) {
        const tx = p.x - p.vx * p.len * 0.65;
        const ty = p.y - p.vy * p.len * 0.65;
        ctx.strokeStyle = `rgba(196, 232, 240, ${(a * 0.78).toFixed(3)})`;
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      } else if (p.kind === 1) {
        drawGlowSprite(ctx, emberSp, p.x, p.y, p.r * 5.0, a);
      } else {
        drawGlowSprite(ctx, mistSp, p.x, p.y, p.r, a);
      }
    }
  };

  return { resize, render };
}
