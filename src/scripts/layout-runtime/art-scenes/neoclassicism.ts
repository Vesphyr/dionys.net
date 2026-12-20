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
  kind: 0 | 1 | 2 | 3; // 0: alabaster dust, 1: antique gold-leaf fleck, 2: warm amber mote, 3: 4-pt candle gleam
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

export function createNeoclassicismScene(): SceneRenderer {
  let motes: MarbleMote[] = [];
  let wisps: IncenseWisp[] = [];

  const getIvoryMote = () =>
    getGlowSprite("neo3-ivory-mote", [
      [0, "rgba(255, 248, 228, 1)"],
      [0.36, "rgba(236, 214, 168, 0.36)"],
      [1, "rgba(236, 214, 168, 0)"],
    ]);

  const getAmberMote = () =>
    getGlowSprite("neo3-amber-mote", [
      [0, "rgba(246, 206, 134, 1)"],
      [0.42, "rgba(196, 146, 78, 0.34)"],
      [1, "rgba(196, 146, 78, 0)"],
    ]);

  const getIncenseSprite = () =>
    getGlowSprite(
      "neo3-incense",
      [
        [0, "rgba(238, 224, 198, 0.88)"],
        [0.48, "rgba(164, 146, 122, 0.28)"],
        [1, "rgba(16, 16, 18, 0)"],
      ],
      128,
    );

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1804);

    const moteCount = isMobile ? 55 : 110;
    motes = Array.from({ length: moteCount }, (_, i) => {
      const kind = (
        i % 11 === 0 ? 3 : i % 5 === 0 ? 1 : i % 3 === 0 ? 2 : 0
      ) as 0 | 1 | 2 | 3;
      return {
        x: rand() * w,
        y: rand() * h,
        size: kind === 1 ? 2.8 + rand() * 4.4 : 1.0 + rand() * 2.2,
        vx: 0.08 + rand() * 0.16,
        vy: -(0.09 + rand() * 0.22),
        angle: rand() * Math.PI * 2,
        spin: (rand() - 0.5) * 0.032,
        tumble: rand() * Math.PI * 2,
        tumbleSpeed: 0.018 + rand() * 0.032,
        alpha: 0.28 + rand() * 0.54,
        phase: rand() * Math.PI * 2,
        swayAmp: 0.14 + rand() * 0.26,
        swayFreq: 0.00055 + rand() * 0.00085,
        kind,
      };
    });

    const wispCount = isMobile ? 6 : 12;
    wisps = Array.from({ length: wispCount }, () => {
      const radius = 105 + rand() * 145;
      return {
        x: rand() * w,
        y: rand() * (h + radius * 2) - radius,
        radius,
        vy: -(0.08 + rand() * 0.14),
        phase: rand() * Math.PI * 2,
        amp: 20 + rand() * 38,
        alpha: 0.04 + rand() * 0.042,
      };
    });
  };

  const drawCofferedTriumphalVault = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 宏伟 3D 透视 receding 罗马凯旋拱顶藻井（5 层纵深半圆拱环 × 12 格凹雕藻井）
    const cx = w * 0.5;
    const springY = h * 0.52;
    const maxRx = Math.min(w * 0.42, 560);
    const maxRy = Math.min(h * 0.48, 430);
    const breath = 0.88 + 0.12 * Math.sin(now * 0.00042);

    ctx.save();
    const rings = 5;
    const sectors = 12;

    for (let ring = 0; ring < rings; ring++) {
      const tOut = 1.0 - ring * 0.155;
      const tIn = 1.0 - (ring + 1) * 0.155;
      const rxOut = maxRx * tOut;
      const ryOut = maxRy * tOut;
      const rxIn = maxRx * tIn;
      const ryIn = maxRy * tIn;
      const ringDepthFade = (1 - ring * 0.14) * breath;

      for (let i = 0; i < sectors; i++) {
        const a0 = Math.PI + (i / sectors) * Math.PI + 0.018;
        const a1 = Math.PI + ((i + 1) / sectors) * Math.PI - 0.018;
        const midA = (a0 + a1) * 0.5;

        // 皮拉内西明暗对照：左侧受暖金象牙光，右侧落入古典青灰石影
        const sunFacing = 1.0 - i / (sectors - 1);
        const fillAlpha = (0.045 + 0.1 * sunFacing) * ringDepthFade;
        const fillColor =
          sunFacing > 0.42
            ? `rgba(248, 232, 194, ${fillAlpha.toFixed(4)})`
            : `rgba(88, 108, 138, ${(fillAlpha * 1.15).toFixed(4)})`;

        // 外藻井梯形凹格
        ctx.beginPath();
        ctx.ellipse(cx, springY, rxOut, ryOut, 0, a0, a1);
        ctx.ellipse(cx, springY, rxIn, ryIn, 0, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = fillColor;
        ctx.fill();

        // 鎏金凹雕双线边框
        const strokeAlpha = (0.28 + 0.24 * sunFacing) * ringDepthFade;
        ctx.strokeStyle =
          sunFacing > 0.35
            ? `rgba(242, 218, 168, ${strokeAlpha.toFixed(3)})`
            : `rgba(176, 186, 204, ${(strokeAlpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = ring === 0 ? 1.5 : 1.0;
        ctx.stroke();

        // 内层浮雕小格线
        if (ring < 4) {
          const pad = 0.035;
          ctx.beginPath();
          ctx.ellipse(
            cx,
            springY,
            rxOut * 0.96,
            ryOut * 0.96,
            0,
            a0 + pad,
            a1 - pad,
          );
          ctx.ellipse(
            cx,
            springY,
            rxIn * 1.04,
            ryIn * 1.04,
            0,
            a1 - pad,
            a0 + pad,
            true,
          );
          ctx.closePath();
          ctx.strokeStyle = `rgba(248, 230, 188, ${(strokeAlpha * 0.5).toFixed(3)})`;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }

        // 格心古典花饰金点
        if (ring < 3) {
          const mx = cx + Math.cos(midA) * ((rxOut + rxIn) * 0.5);
          const my = springY + Math.sin(midA) * ((ryOut + ryIn) * 0.5);
          ctx.fillStyle = `rgba(252, 234, 192, ${(0.38 * ringDepthFade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(mx, my, ring === 0 ? 2.6 : 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 凯旋门外圈宏伟石拱浮雕线
    for (const [mul, lw, alpha] of [
      [1.045, 2.2, 0.54],
      [1.015, 1.1, 0.36],
    ] as const) {
      ctx.strokeStyle = `rgba(244, 224, 178, ${(alpha * breath).toFixed(3)})`;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(
        cx,
        springY,
        maxRx * mul,
        maxRy * mul,
        0,
        Math.PI,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    // 穹顶冠部古典半圆日冕桂冠浮雕（仅上部半弧，绝非居中转盘）
    const crownY = springY - maxRy * 0.22;
    const sunR = maxRx * 0.26;
    ctx.save();
    ctx.translate(cx, crownY);
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI + (i / 14) * Math.PI;
      const len = i % 2 === 0 ? sunR * 1.15 : sunR * 0.76;
      const g = ctx.createLinearGradient(
        0,
        0,
        Math.cos(a) * len,
        Math.sin(a) * len,
      );
      g.addColorStop(0, `rgba(252, 232, 184, ${(0.44 * breath).toFixed(3)})`);
      g.addColorStop(1, "rgba(252, 232, 184, 0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = i % 2 === 0 ? 1.5 : 0.9;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (sunR * 0.14), Math.sin(a) * (sunR * 0.14));
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  };

  const drawClerestoryLightShafts = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const shafts = [
      {
        tx0: 0.08,
        tx1: 0.15,
        bx0: 0.42,
        bx1: 0.58,
        rgb: "252, 238, 206",
        alpha: 0.135,
        ph: 0.0,
      },
      {
        tx0: 0.17,
        tx1: 0.25,
        bx0: 0.56,
        bx1: 0.74,
        rgb: "248, 224, 174",
        alpha: 0.15,
        ph: 1.3,
      },
      {
        tx0: 0.27,
        tx1: 0.35,
        bx0: 0.68,
        bx1: 0.88,
        rgb: "238, 206, 148",
        alpha: 0.12,
        ph: 2.5,
      },
      {
        tx0: 0.36,
        tx1: 0.42,
        bx0: 0.82,
        bx1: 1.02,
        rgb: "204, 198, 192",
        alpha: 0.085,
        ph: 3.7,
      },
      {
        tx0: 0.01,
        tx1: 0.06,
        bx0: 0.24,
        bx1: 0.38,
        rgb: "244, 232, 206",
        alpha: 0.095,
        ph: 4.8,
      },
      {
        tx0: 0.43,
        tx1: 0.48,
        bx0: 0.9,
        bx1: 1.12,
        rgb: "152, 178, 214",
        alpha: 0.065,
        ph: 5.9,
      },
    ];

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const s of shafts) {
      const breath = 0.8 + 0.2 * Math.sin(now * 0.00034 + s.ph);
      const drift = Math.sin(now * 0.00022 + s.ph) * w * 0.018;
      const a = s.alpha * breath;
      const g = ctx.createLinearGradient(
        w * ((s.tx0 + s.tx1) * 0.5) + drift * 0.3,
        0,
        w * ((s.bx0 + s.bx1) * 0.5) + drift,
        h,
      );
      g.addColorStop(0, `rgba(${s.rgb}, ${a.toFixed(4)})`);
      g.addColorStop(0.56, `rgba(${s.rgb}, ${(a * 0.4).toFixed(4)})`);
      g.addColorStop(1, `rgba(${s.rgb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(w * s.tx0 + drift * 0.3, 0);
      ctx.lineTo(w * s.tx1 + drift * 0.3, 0);
      ctx.lineTo(w * s.bx1 + drift, h);
      ctx.lineTo(w * s.bx0 + drift, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  const drawMarbleFloorAndFluteSheen = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const breath = 0.82 + 0.18 * Math.sin(now * 0.00046);
    const vanishX = w * 0.5;
    const vanishY = h * 0.52;
    const floorTop = h * 0.74;

    ctx.save();
    // 1. 两侧框架科林斯柱受光亮棱（x = 20%, 24%, 76%, 80%）
    for (const [fx, alpha, warm] of [
      [0.2, 0.28, true],
      [0.238, 0.16, true],
      [0.762, 0.14, false],
      [0.8, 0.22, true],
    ] as const) {
      const x = w * fx;
      const g = ctx.createLinearGradient(0, h * 0.16, 0, h * 0.86);
      const rgb = warm ? "248, 228, 184" : "178, 198, 228";
      g.addColorStop(0, `rgba(${rgb}, 0)`);
      g.addColorStop(0.32, `rgba(${rgb}, ${(alpha * breath).toFixed(3)})`);
      g.addColorStop(
        0.75,
        `rgba(${rgb}, ${(alpha * 0.45 * breath).toFixed(3)})`,
      );
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, h * 0.16);
      ctx.lineTo(x, h * 0.86);
      ctx.stroke();
    }

    // 2. 镜面镶嵌大理石地面金色光池与棋盘格透视
    const pool = ctx.createRadialGradient(
      w * 0.56,
      h * 0.92,
      12,
      w * 0.56,
      h * 0.92,
      w * 0.44,
    );
    pool.addColorStop(0, `rgba(248, 226, 178, ${(0.18 * breath).toFixed(3)})`);
    pool.addColorStop(
      0.5,
      `rgba(196, 166, 118, ${(0.07 * breath).toFixed(3)})`,
    );
    pool.addColorStop(1, "rgba(14, 14, 16, 0)");
    ctx.fillStyle = pool;
    ctx.fillRect(0, floorTop, w, h - floorTop);

    const cols = 14;
    ctx.strokeStyle = `rgba(238, 218, 178, ${(0.2 * breath).toFixed(3)})`;
    ctx.lineWidth = 0.9;
    for (let i = 0; i <= cols; i++) {
      const bx = (i / cols) * w;
      const t = (floorTop - vanishY) / (h - vanishY);
      const tx = vanishX + (bx - vanishX) * t;
      ctx.beginPath();
      ctx.moveTo(tx, floorTop);
      ctx.lineTo(bx, h);
      ctx.stroke();
    }
    for (const f of [0.12, 0.28, 0.48, 0.72, 0.96]) {
      const y = floorTop + (h - floorTop) * f;
      ctx.strokeStyle = `rgba(238, 218, 178, ${((0.08 + f * 0.14) * breath).toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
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
    drawCofferedTriumphalVault(ctx, w, h, now);
    drawClerestoryLightShafts(ctx, w, h, now);
    drawMarbleFloorAndFluteSheen(ctx, w, h, now);

    // 圣殿香烟
    const wispSprite = getIncenseSprite();
    for (const wisp of wisps) {
      if (advance) {
        wisp.y += wisp.vy * dt;
        if (wisp.y < -wisp.radius) wisp.y = h + wisp.radius;
      }
      const wx = wisp.x + Math.sin(now * 0.0003 + wisp.phase) * wisp.amp;
      drawGlowSprite(ctx, wispSprite, wx, wisp.y, wisp.radius, wisp.alpha);
    }

    // 沐浴在斜射天光里的象牙石尘、古铜金箔与十字烛星
    const ivorySp = getIvoryMote();
    const amberSp = getAmberMote();
    for (const p of motes) {
      if (advance) {
        const sway = Math.sin(now * p.swayFreq + p.phase) * p.swayAmp;
        p.x = (p.x + (p.vx + sway * 0.5) * dt + w) % w;
        p.y = (p.y + p.vy * dt + h) % h;
        p.angle += p.spin * dt;
        p.tumble += p.tumbleSpeed * dt;
      }
      const pulse = 0.52 + 0.48 * Math.sin(now * 0.0012 + p.phase);
      const corridor = Math.abs(p.y / h - (p.x / w) * 0.9 + 0.08);
      const litBoost = corridor < 0.3 ? 1.32 : 0.72;
      const a = Math.min(0.95, p.alpha * pulse * litBoost);

      if (p.kind === 1) {
        const flip = 0.22 + 0.78 * Math.abs(Math.cos(p.tumble));
        const spec = flip > 0.9;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = spec
          ? `rgba(255, 250, 232, ${a.toFixed(3)})`
          : `rgba(222, 186, 118, ${(a * 0.9).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 0.74);
        ctx.lineTo(p.size * 0.46 * flip, 0);
        ctx.lineTo(0, p.size * 0.74);
        ctx.lineTo(-p.size * 0.46 * flip, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        drawGlowSprite(
          ctx,
          p.kind === 2 ? amberSp : ivorySp,
          p.x,
          p.y,
          p.size * 4.5,
          a,
        );
        if (p.kind === 3) {
          const arm = p.size * 5.2 * (0.72 + 0.28 * pulse);
          ctx.strokeStyle = `rgba(255, 242, 208, ${(a * 0.9).toFixed(3)})`;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - arm * 1.3);
          ctx.lineTo(p.x, p.y + arm * 1.3);
          ctx.moveTo(p.x - arm * 0.85, p.y);
          ctx.lineTo(p.x + arm * 0.85, p.y);
          ctx.stroke();
        }
      }
    }
  };

  return { resize, render };
}
