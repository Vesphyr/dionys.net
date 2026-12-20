import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type MarbleMote = {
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
  swayAmp: number;
  swayFreq: number;
  kind: 0 | 1 | 2 | 3; // 0: ivory sun-dust, 1: gilded bronze foil, 2: amber mote, 3: 4-point classical glint
};

type BrazierWisp = {
  x: number;
  y: number;
  radius: number;
  vy: number;
  phase: number;
  amp: number;
  alpha: number;
};

export function createNeoclassicismScene(): SceneRenderer {
  let motes: MarbleMote[] = [];
  let wisps: BrazierWisp[] = [];
  let cachedRadius = -1;
  let cachedCtx: CanvasRenderingContext2D | null = null;
  let cachedCofferGrads: CanvasGradient[] = [];

  const getWispSprite = () =>
    getGlowSprite(
      "neo-brazier-wisp",
      [
        [0, "rgba(232, 194, 134, 0.9)"],
        [0.45, "rgba(176, 132, 78, 0.32)"],
        [1, "rgba(26, 20, 16, 0)"],
      ],
      128,
    );

  const getMoteSprite = (kind: MarbleMote["kind"]) => {
    if (kind === 2) {
      return getGlowSprite("neo-mote-amber", [
        [0, "rgba(246, 184, 108, 1)"],
        [0.4, "rgba(202, 132, 68, 0.34)"],
        [1, "rgba(202, 132, 68, 0)"],
      ]);
    }
    return getGlowSprite("neo-mote-ivory", [
      [0, "rgba(255, 240, 206, 1)"],
      [0.38, "rgba(228, 194, 128, 0.36)"],
      [1, "rgba(228, 194, 128, 0)"],
    ]);
  };

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1789);

    const moteCount = isMobile ? 50 : 100;
    motes = Array.from({ length: moteCount }, (_, i) => {
      const kind = (
        i % 10 === 0 ? 3 : i % 6 === 0 ? 1 : i % 3 === 0 ? 2 : 0
      ) as 0 | 1 | 2 | 3;
      return {
        x: rand() * w,
        y: rand() * h,
        size: kind === 1 ? 2.8 + rand() * 4.4 : 1.0 + rand() * 2.2,
        vx: 0.06 + rand() * 0.16,
        vy: -(0.12 + rand() * 0.28),
        angle: rand() * Math.PI * 2,
        spin: (rand() - 0.5) * 0.035,
        tumble: rand() * Math.PI * 2,
        tumbleSpeed: 0.018 + rand() * 0.032,
        alpha: 0.28 + rand() * 0.54,
        phase: rand() * Math.PI * 2,
        swayAmp: 0.16 + rand() * 0.32,
        swayFreq: 0.0006 + rand() * 0.0009,
        kind,
      };
    });

    const wispCount = isMobile ? 5 : 10;
    wisps = Array.from({ length: wispCount }, () => {
      const radius = 100 + rand() * 140;
      return {
        x: rand() * w,
        y: rand() * (h + radius * 2) - radius,
        radius,
        vy: -(0.09 + rand() * 0.16),
        phase: rand() * Math.PI * 2,
        amp: 20 + rand() * 42,
        alpha: 0.04 + rand() * 0.042,
      };
    });
  };

  const drawPantheonOculus = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const cx = w * 0.5;
    const cy = Math.min(h * 0.29, 275);
    const radius = Math.min(w * 0.34, h * 0.45, 395);
    const slowRot = now * 0.000032;
    const breath = 0.88 + 0.12 * Math.sin(now * 0.00046);

    ctx.save();
    ctx.translate(cx, cy);

    // 1. 穹顶天窗象牙金辉光晕（象牙白 -> 锻金 -> 斑岩暖珀）
    const aura = ctx.createRadialGradient(
      0,
      0,
      radius * 0.04,
      0,
      0,
      radius * 1.4,
    );
    aura.addColorStop(0, `rgba(255, 240, 206, ${(0.28 * breath).toFixed(3)})`);
    aura.addColorStop(0.28, `rgba(222, 172, 98, ${(0.2 * breath).toFixed(3)})`);
    aura.addColorStop(0.62, `rgba(146, 86, 56, ${(0.1 * breath).toFixed(3)})`);
    aura.addColorStop(1, "rgba(16, 13, 12, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // 2. 三圈 16 等分万神殿藻井穹顶（凹格光影 + 金边浮雕）
    const sectors = 16;
    const tiers: ReadonlyArray<readonly [number, number, number]> = [
      [0.34, 0.54, 0.16],
      [0.57, 0.78, 0.14],
      [0.81, 0.99, 0.12],
    ];

    if (
      cachedCtx !== ctx ||
      Math.abs(radius - cachedRadius) > 0.5 ||
      cachedCofferGrads.length !== tiers.length
    ) {
      cachedCtx = ctx;
      cachedRadius = radius;
      cachedCofferGrads = tiers.map(([r0, r1, a], tIdx) => {
        const g = ctx.createRadialGradient(
          0,
          0,
          radius * r0,
          0,
          0,
          radius * r1,
        );
        if (tIdx === 0) {
          g.addColorStop(0, `rgba(244, 206, 136, ${(a * 1.35).toFixed(3)})`);
          g.addColorStop(1, `rgba(176, 124, 72, ${(a * 0.45).toFixed(3)})`);
        } else if (tIdx === 1) {
          g.addColorStop(0, `rgba(218, 174, 108, ${a.toFixed(3)})`);
          g.addColorStop(1, `rgba(116, 78, 54, ${(a * 0.38).toFixed(3)})`);
        } else {
          g.addColorStop(0, `rgba(182, 148, 104, ${a.toFixed(3)})`);
          g.addColorStop(1, `rgba(88, 72, 60, ${(a * 0.25).toFixed(3)})`);
        }
        return g;
      });
    }

    ctx.save();
    ctx.rotate(slowRot);
    for (let t = 0; t < tiers.length; t++) {
      const [rIn, rOut] = tiers[t];
      const pad = 0.032 - t * 0.004;
      for (let i = 0; i < sectors; i++) {
        const a0 = (i / sectors) * Math.PI * 2 + pad;
        const a1 = ((i + 1) / sectors) * Math.PI * 2 - pad;
        const shimmer =
          0.78 + 0.22 * Math.sin(now * 0.0005 + i * 0.6 + t * 1.1);

        // 外凹格
        ctx.beginPath();
        ctx.arc(0, 0, radius * rOut, a0, a1);
        ctx.arc(0, 0, radius * rIn, a1, a0, true);
        ctx.closePath();

        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * shimmer;
        ctx.fillStyle = cachedCofferGrads[t];
        ctx.fill();
        ctx.globalAlpha = prevA;

        ctx.strokeStyle = `rgba(236, 206, 152, ${(0.36 * breath).toFixed(3)})`;
        ctx.lineWidth = t === 2 ? 1.15 : 0.95;
        ctx.stroke();

        // 内层缩进浮雕框
        const iPad = pad + 0.025;
        if (a1 - a0 > 0.08) {
          ctx.beginPath();
          ctx.arc(
            0,
            0,
            radius * (rOut - 0.035),
            a0 + iPad * 0.5,
            a1 - iPad * 0.5,
          );
          ctx.arc(
            0,
            0,
            radius * (rIn + 0.032),
            a1 - iPad * 0.5,
            a0 + iPad * 0.5,
            true,
          );
          ctx.closePath();
          ctx.strokeStyle = `rgba(248, 224, 174, ${(0.22 * breath).toFixed(3)})`;
          ctx.lineWidth = 0.75;
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    // 3. 反向旋转的维特鲁威黄金比例星盘（双交错正方形 + 48 罗马刻度 + 中心 16 芒太阳花饰）
    ctx.save();
    ctx.rotate(-slowRot * 1.35);

    for (const ring of [1.14, 1.06, 0.99, 0.8, 0.56, 0.31]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * ring, 0, Math.PI * 2);
      const major = ring === 1.14 || ring === 0.99;
      ctx.strokeStyle = `rgba(238, 208, 148, ${(major ? 0.5 : 0.32) * breath})`;
      ctx.lineWidth = major ? 1.6 : 0.95;
      ctx.stroke();
    }

    // 48 道古典罗马日晷刻度
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const major = i % 4 === 0;
      const r0 = radius * (major ? 1.05 : 1.095);
      const r1 = radius * 1.14;
      ctx.strokeStyle = `rgba(248, 222, 168, ${(major ? 0.56 : 0.28) * breath})`;
      ctx.lineWidth = major ? 1.3 : 0.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }

    // 内接双交错正方形（古典八角星比例几何）
    const sqR = radius * 0.985;
    for (let rot = 0; rot < 2; rot++) {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + rot * (Math.PI / 4);
        const x = Math.cos(a) * sqR;
        const y = Math.sin(a) * sqR;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(236, 198, 132, ${(0.34 * breath).toFixed(3)})`;
      ctx.lineWidth = 1.05;
      ctx.stroke();
    }

    // 四方位桂冠菱形徽记
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(radius * 1.14, 0);
      ctx.lineTo(radius * 1.18, -5.5);
      ctx.lineTo(radius * 1.22, 0);
      ctx.lineTo(radius * 1.18, 5.5);
      ctx.closePath();
      ctx.fillStyle = `rgba(255, 232, 182, ${(0.76 * breath).toFixed(3)})`;
      ctx.fill();
      ctx.restore();
    }

    // 中心 16 芒古典太阳玫瑰花饰
    ctx.beginPath();
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const rr = i % 2 === 0 ? radius * 0.29 : radius * 0.13;
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(244, 206, 136, ${(0.24 * breath).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 234, 188, ${(0.64 * breath).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  };

  const drawOculusBeams = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const shafts = [
      {
        ox: -0.24,
        spread: 0.14,
        rgb: "238, 206, 152",
        alpha: 0.11,
        phase: 0.2,
      },
      {
        ox: -0.07,
        spread: 0.16,
        rgb: "252, 232, 188",
        alpha: 0.13,
        phase: 1.5,
      },
      { ox: 0.08, spread: 0.18, rgb: "226, 178, 108", alpha: 0.12, phase: 2.9 },
      { ox: 0.24, spread: 0.15, rgb: "194, 134, 86", alpha: 0.1, phase: 4.1 },
      { ox: 0.36, spread: 0.12, rgb: "238, 206, 152", alpha: 0.08, phase: 5.3 },
    ];

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const s of shafts) {
      const breath = 0.82 + 0.18 * Math.sin(now * 0.00034 + s.phase);
      const drift = Math.sin(now * 0.00022 + s.phase) * w * 0.022;
      const a = s.alpha * breath;
      const topX = w * 0.5 + s.ox * w * 0.38 + drift * 0.25;
      const botX = w * 0.5 + s.ox * w * 1.48 + drift;
      const halfTop = w * s.spread * 0.2;
      const halfBot = w * s.spread * 0.96;

      const grad = ctx.createLinearGradient(topX, 0, botX, h);
      grad.addColorStop(0, `rgba(${s.rgb}, ${a.toFixed(4)})`);
      grad.addColorStop(0.58, `rgba(${s.rgb}, ${(a * 0.34).toFixed(4)})`);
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

  const drawHarmonicArches = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const breath = 0.78 + 0.22 * Math.sin(now * 0.0004);
    ctx.save();
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const edgeX =
          side < 0 ? w * (0.04 + i * 0.055) : w * (0.96 - i * 0.055);
        const reachX = side < 0 ? w * (0.2 + i * 0.05) : w * (0.8 - i * 0.05);
        const g = ctx.createLinearGradient(0, h * 0.08, 0, h * 0.96);
        g.addColorStop(0, "rgba(238, 206, 148, 0)");
        g.addColorStop(
          0.42,
          `rgba(238, 206, 148, ${(0.22 * breath).toFixed(3)})`,
        );
        g.addColorStop(1, "rgba(238, 206, 148, 0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = i === 0 ? 1.4 : 0.85;
        ctx.beginPath();
        ctx.moveTo(edgeX, h * 0.98);
        ctx.quadraticCurveTo(
          reachX,
          h * (0.48 + Math.sin(now * 0.00028 + i) * 0.02),
          edgeX,
          h * 0.08,
        );
        ctx.stroke();
      }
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
    drawPantheonOculus(ctx, w, h, now);
    drawOculusBeams(ctx, w, h, now);
    drawHarmonicArches(ctx, w, h, now);

    // 缓缓升腾的圣殿铜炉暖金香烟
    const wispSprite = getWispSprite();
    for (const wisp of wisps) {
      if (advance) {
        wisp.y += wisp.vy * dt;
        if (wisp.y < -wisp.radius) wisp.y = h + wisp.radius;
      }
      const wx = wisp.x + Math.sin(now * 0.00032 + wisp.phase) * wisp.amp;
      drawGlowSprite(ctx, wispSprite, wx, wisp.y, wisp.radius, wisp.alpha);
    }

    // 阳光微尘、翻滚金箔片与古典星芒
    for (const p of motes) {
      if (advance) {
        const sway = Math.sin(now * p.swayFreq + p.phase) * p.swayAmp;
        p.x = (p.x + (p.vx + sway) * dt + w) % w;
        p.y = (p.y + p.vy * dt + h) % h;
        p.angle += p.spin * dt;
        p.tumble += p.tumbleSpeed * dt;
      }

      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0012 + p.phase);
      const a = p.alpha * pulse;

      if (p.kind === 1) {
        // 3D 翻面闪烁的古铜金箔碎屑
        const flip = 0.24 + 0.76 * Math.abs(Math.cos(p.tumble));
        const spec = flip > 0.9;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = spec
          ? `rgba(255, 248, 224, ${Math.min(1, a * 1.15).toFixed(3)})`
          : `rgba(232, 188, 108, ${(a * 0.88).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 0.72);
        ctx.lineTo(p.size * 0.48 * flip, 0);
        ctx.lineTo(0, p.size * 0.72);
        ctx.lineTo(-p.size * 0.48 * flip, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        drawGlowSprite(ctx, getMoteSprite(0), p.x, p.y, p.size * 2.2, a * 0.35);
      } else {
        drawGlowSprite(ctx, getMoteSprite(p.kind), p.x, p.y, p.size * 4.5, a);
        if (p.kind === 3) {
          const arm = p.size * 5.2 * (0.72 + 0.28 * pulse);
          ctx.strokeStyle = `rgba(255, 240, 206, ${(a * 0.9).toFixed(3)})`;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - arm * 1.35);
          ctx.lineTo(p.x, p.y + arm * 1.35);
          ctx.moveTo(p.x - arm * 0.9, p.y);
          ctx.lineTo(p.x + arm * 0.9, p.y);
          ctx.stroke();
        }
      }
    }
  };

  return { resize, render };
}
