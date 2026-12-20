import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type KineticParticle = {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  alpha: number;
  phase: number;
  kind: 0 | 1 | 2 | 3; // 0: molten spark, 1: gold diamond shard, 2: hollow square frame, 3: bokeh
};

type SignalLine = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  speed: number;
  phase: number;
  warm: boolean;
};

export function createConstructivismScene(): SceneRenderer {
  let particles: KineticParticle[] = [];
  let signalLines: SignalLine[] = [];

  const getBokehSprite = (warm: boolean) => {
    if (warm) {
      return getGlowSprite(
        "cons-bokeh-amber",
        [
          [0, "rgba(248, 178, 86, 0.9)"],
          [0.5, "rgba(218, 92, 62, 0.34)"],
          [1, "rgba(22, 18, 18, 0)"],
        ],
        128,
      );
    }
    return getGlowSprite(
      "cons-bokeh-steel",
      [
        [0, "rgba(154, 188, 224, 0.85)"],
        [0.52, "rgba(86, 112, 148, 0.32)"],
        [1, "rgba(14, 18, 24, 0)"],
      ],
      128,
    );
  };

  const getSparkSprite = (crimson: boolean) => {
    if (crimson) {
      return getGlowSprite("cons-spark-crimson", [
        [0, "rgba(255, 118, 88, 1)"],
        [0.42, "rgba(222, 62, 48, 0.34)"],
        [1, "rgba(222, 62, 48, 0)"],
      ]);
    }
    return getGlowSprite("cons-spark-gold", [
      [0, "rgba(255, 220, 142, 1)"],
      [0.42, "rgba(232, 162, 68, 0.34)"],
      [1, "rgba(232, 162, 68, 0)"],
    ]);
  };

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1925);

    const count = isMobile ? 48 : 95;
    particles = Array.from({ length: count }, (_, i) => {
      const kind = (i % 9 === 0 ? 3 : i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as
        0 | 1 | 2 | 3;
      return {
        x: rand() * w,
        y: rand() * h,
        size:
          kind === 3
            ? 24 + rand() * 34
            : kind === 2
              ? 6 + rand() * 7
              : kind === 1
                ? 4 + rand() * 4.5
                : 1.5 + rand() * 2.2,
        vx: 0.28 + rand() * 0.56,
        vy: -(0.18 + rand() * 0.36),
        angle: rand() * Math.PI * 2,
        spin: (rand() - 0.5) * 0.032,
        alpha: kind === 3 ? 0.075 + rand() * 0.065 : 0.3 + rand() * 0.54,
        phase: rand() * Math.PI * 2,
        kind,
      };
    });

    signalLines = [
      {
        x0: -0.05 * w,
        y0: 0.78 * h,
        x1: 0.62 * w,
        y1: -0.05 * h,
        speed: 0.14,
        phase: 0.1,
        warm: true,
      },
      {
        x0: 0.16 * w,
        y0: 1.05 * h,
        x1: 1.04 * w,
        y1: 0.14 * h,
        speed: 0.11,
        phase: 0.58,
        warm: false,
      },
      {
        x0: -0.04 * w,
        y0: 0.18 * h,
        x1: 0.86 * w,
        y1: 0.94 * h,
        speed: 0.125,
        phase: 0.33,
        warm: true,
      },
      {
        x0: 0.42 * w,
        y0: -0.04 * h,
        x1: 1.04 * w,
        y1: 0.62 * h,
        speed: 0.16,
        phase: 0.77,
        warm: false,
      },
      {
        x0: 0.04 * w,
        y0: 0.92 * h,
        x1: 0.96 * w,
        y1: 0.28 * h,
        speed: 0.095,
        phase: 0.91,
        warm: true,
      },
    ];
  };

  const drawSearchlights = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const beams = [
      {
        bx: -0.06,
        skew: 0.42,
        width: 0.12,
        rgb: "248, 186, 92",
        alpha: 0.13,
        phase: 0.0,
      },
      {
        bx: 0.18,
        skew: 0.32,
        width: 0.14,
        rgb: "128, 168, 224",
        alpha: 0.1,
        phase: 1.8,
      },
      {
        bx: 0.68,
        skew: -0.36,
        width: 0.11,
        rgb: "238, 86, 68",
        alpha: 0.11,
        phase: 3.4,
      },
      {
        bx: 0.94,
        skew: -0.44,
        width: 0.13,
        rgb: "242, 196, 114",
        alpha: 0.095,
        phase: 4.9,
      },
    ];

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const b of beams) {
      const sweep = Math.sin(now * 0.00028 + b.phase) * w * 0.06;
      const pulse = 0.8 + 0.2 * Math.sin(now * 0.0005 + b.phase);
      const a = b.alpha * pulse;
      const topX = w * b.bx + sweep;
      const botX = topX + w * b.skew;
      const hw = w * b.width * 0.5;

      const grad = ctx.createLinearGradient(topX, 0, botX, h);
      grad.addColorStop(0, `rgba(${b.rgb}, ${a.toFixed(4)})`);
      grad.addColorStop(0.55, `rgba(${b.rgb}, ${(a * 0.38).toFixed(4)})`);
      grad.addColorStop(1, `rgba(${b.rgb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(topX - hw * 0.35, 0);
      ctx.lineTo(topX + hw * 0.35, 0);
      ctx.lineTo(botX + hw * 1.1, h);
      ctx.lineTo(botX - hw * 1.1, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  const drawGyroscope = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const cx = w * 0.5;
    const cy = Math.min(h * 0.31, 290);
    const radius = Math.min(w * 0.33, h * 0.44, 385);
    const rot = now * 0.000058;
    const breath = 0.86 + 0.14 * Math.sin(now * 0.00062);

    ctx.save();
    ctx.translate(cx, cy);

    // 1. 熔炉琥珀 / 构成朱红 / 冷钢蓝三色碰撞核心光晕
    const aura = ctx.createRadialGradient(
      0,
      0,
      radius * 0.05,
      0,
      0,
      radius * 1.38,
    );
    aura.addColorStop(0, `rgba(255, 198, 108, ${(0.22 * breath).toFixed(3)})`);
    aura.addColorStop(0.32, `rgba(222, 68, 52, ${(0.2 * breath).toFixed(3)})`);
    aura.addColorStop(
      0.68,
      `rgba(96, 134, 188, ${(0.13 * breath).toFixed(3)})`,
    );
    aura.addColorStop(1, "rgba(12, 14, 18, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.38, 0, Math.PI * 2);
    ctx.fill();

    // 2. 经典构成主义斜刺赤红与熔金三角光楔
    ctx.save();
    ctx.rotate(-0.46 + Math.sin(now * 0.0002) * 0.025);
    const wedgeGrad = ctx.createLinearGradient(
      -radius * 1.1,
      0,
      radius * 0.6,
      0,
    );
    wedgeGrad.addColorStop(
      0,
      `rgba(232, 68, 52, ${(0.28 * breath).toFixed(3)})`,
    );
    wedgeGrad.addColorStop(
      0.65,
      `rgba(218, 72, 48, ${(0.18 * breath).toFixed(3)})`,
    );
    wedgeGrad.addColorStop(
      1,
      `rgba(255, 206, 118, ${(0.34 * breath).toFixed(3)})`,
    );
    ctx.fillStyle = wedgeGrad;
    ctx.beginPath();
    ctx.moveTo(-radius * 1.12, -radius * 0.24);
    ctx.lineTo(radius * 0.62, 0);
    ctx.lineTo(-radius * 1.12, radius * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 198, 124, ${(0.56 * breath).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // 对冲冷钢平行四边形
    ctx.fillStyle = `rgba(138, 174, 218, ${(0.12 * breath).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(radius * 0.12, radius * 0.12);
    ctx.lineTo(radius * 1.12, -radius * 0.1);
    ctx.lineTo(radius * 1.02, radius * 0.14);
    ctx.lineTo(radius * 0.04, radius * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(186, 214, 246, ${(0.44 * breath).toFixed(3)})`;
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.restore();

    // 3. 正向旋转的精密分段圆弧与色块扇区
    ctx.save();
    ctx.rotate(rot);
    const arcs: ReadonlyArray<
      readonly [number, number, number, number, string]
    > = [
      [1.06, -0.4, 1.35, 2.4, "246, 194, 98"],
      [1.06, 1.9, 3.85, 2.4, "236, 86, 68"],
      [1.06, 4.35, 5.45, 2.0, "164, 202, 242"],
      [0.86, 0.25, 2.1, 1.4, "246, 208, 134"],
      [0.86, 2.65, 4.9, 1.4, "152, 188, 232"],
      [0.64, -0.8, 1.1, 2.0, "238, 88, 66"],
      [0.64, 1.75, 4.2, 1.3, "246, 202, 118"],
    ];
    for (const [rRatio, a0, a1, lw, rgb] of arcs) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * rRatio, a0, a1);
      ctx.strokeStyle = `rgba(${rgb}, ${(0.48 * breath).toFixed(3)})`;
      ctx.lineWidth = lw;
      ctx.stroke();
    }

    // 两个透光扇区
    for (const [a0, a1, rgb] of [
      [0.15, 0.85, "238, 82, 62"],
      [3.35, 4.1, "244, 188, 92"],
    ] as const) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.82, a0, a1);
      ctx.arc(0, 0, radius * 0.42, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = `rgba(${rgb}, ${(0.12 * breath).toFixed(3)})`;
      ctx.fill();
    }
    ctx.restore();

    // 4. 反向旋转的游标刻度环与精工细环
    ctx.save();
    ctx.rotate(-rot * 1.45);
    for (const r of [1.14, 0.96, 0.48, 0.24]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * r, 0, Math.PI * 2);
      ctx.strokeStyle =
        r === 0.96
          ? `rgba(248, 204, 118, ${(0.44 * breath).toFixed(3)})`
          : `rgba(176, 204, 236, ${(0.3 * breath).toFixed(3)})`;
      ctx.lineWidth = r === 0.96 ? 1.2 : 0.85;
      ctx.stroke();
    }

    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const major = i % 5 === 0;
      const r0 = radius * (major ? 1.075 : 1.11);
      const r1 = radius * 1.14;
      ctx.strokeStyle = major
        ? `rgba(255, 212, 134, ${(0.62 * breath).toFixed(3)})`
        : `rgba(182, 208, 238, ${(0.28 * breath).toFixed(3)})`;
      ctx.lineWidth = major ? 1.35 : 0.75;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();

    // 5. 中心等距十字准星与脉冲核心
    ctx.strokeStyle = `rgba(255, 218, 148, ${(0.58 * breath).toFixed(3)})`;
    ctx.lineWidth = 1.0;
    const ch = radius * 0.16;
    ctx.beginPath();
    ctx.moveTo(-ch, 0);
    ctx.lineTo(ch, 0);
    ctx.moveTo(0, -ch);
    ctx.lineTo(0, ch);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(238, 86, 66, ${(0.88 * breath).toFixed(3)})`;
    ctx.fill();
    drawGlowSprite(ctx, getSparkSprite(false), 0, 0, 32, 0.55 * breath);

    ctx.restore();
  };

  const drawSignalVectorsAndTicks = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 蓝图对角线与游走光脉冲
    for (const line of signalLines) {
      ctx.strokeStyle = line.warm
        ? "rgba(244, 194, 108, 0.16)"
        : "rgba(156, 192, 232, 0.14)";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(line.x0, line.y0);
      ctx.lineTo(line.x1, line.y1);
      ctx.stroke();

      const t = (now * 0.001 * line.speed + line.phase) % 1;
      const hx = line.x0 + (line.x1 - line.x0) * t;
      const hy = line.y0 + (line.y1 - line.y0) * t;
      const tailT = Math.max(0, t - 0.14);
      const tx = line.x0 + (line.x1 - line.x0) * tailT;
      const ty = line.y0 + (line.y1 - line.y0) * tailT;
      const grad = ctx.createLinearGradient(hx, hy, tx, ty);
      const rgb = line.warm ? "255, 206, 118" : "164, 212, 255";
      grad.addColorStop(0, `rgba(${rgb}, 0.78)`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      drawGlowSprite(ctx, getSparkSprite(!line.warm), hx, hy, 10, 0.65);
    }

    // 左右外缘垂直律动工程刻度（贴边布置，彻底避开侧栏与底部文字）
    const bars = 20;
    const stepY = 14;
    const baseY = h * 0.5 - (bars - 1) * stepY * 0.5;
    for (const side of [-1, 1]) {
      for (let i = 0; i < bars; i++) {
        const len =
          4 +
          14 *
            Math.abs(Math.sin(now * 0.0014 + i * 0.52 + (side < 0 ? 0 : 1.7))) *
            (i % 4 === 0 ? 1 : 0.52);
        const y = baseY + i * stepY;
        ctx.fillStyle =
          i % 5 === 0
            ? "rgba(238, 86, 68, 0.48)"
            : i % 2 === 0
              ? "rgba(246, 198, 108, 0.36)"
              : "rgba(154, 188, 224, 0.24)";
        if (side < 0) {
          ctx.fillRect(6, y, len, 1.8);
        } else {
          ctx.fillRect(w - 6 - len, y, len, 1.8);
        }
      }
    }
  };

  const render = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    dt: number,
    advance: boolean,
  ) => {
    drawSearchlights(ctx, w, h, now);
    drawGyroscope(ctx, w, h, now);
    drawSignalVectorsAndTicks(ctx, w, h, now);

    // 熔金火花、几何微棱晶与电影散景
    for (const p of particles) {
      if (advance) {
        p.x = (p.x + p.vx * dt + w) % w;
        p.y = (p.y + p.vy * dt + h) % h;
        p.angle += p.spin * dt;
      }

      const pulse = 0.55 + 0.45 * Math.sin(now * 0.0014 + p.phase);
      const a = p.alpha * pulse;

      if (p.kind === 3) {
        drawGlowSprite(
          ctx,
          getBokehSprite(p.phase < Math.PI),
          p.x,
          p.y,
          p.size,
          a,
        );
      } else if (p.kind === 2) {
        // 旋转空心精工方框
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.strokeStyle = `rgba(244, 200, 118, ${(a * 0.68).toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.strokeRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
        ctx.restore();
      } else if (p.kind === 1) {
        // 构成主义锐角三角碎晶
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle =
          p.phase > Math.PI
            ? `rgba(236, 86, 68, ${(a * 0.62).toFixed(3)})`
            : `rgba(182, 210, 242, ${(a * 0.58).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.85, p.size * 0.65);
        ctx.lineTo(-p.size * 0.65, p.size * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        drawGlowSprite(
          ctx,
          getSparkSprite(p.phase > 4.2),
          p.x,
          p.y,
          p.size * 4.4,
          a,
        );
      }
    }
  };

  return { resize, render };
}
