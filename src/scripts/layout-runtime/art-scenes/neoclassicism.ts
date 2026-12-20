import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type MarbleDust = {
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
  kind: 0 | 1 | 2; // 0: alabaster dust, 1: antique bronze leaf, 2: soft limestone speck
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
  let dust: MarbleDust[] = [];
  let wisps: IncenseWisp[] = [];

  const getIvoryMote = () =>
    getGlowSprite("neo2-ivory-mote", [
      [0, "rgba(255, 250, 238, 1)"],
      [0.36, "rgba(232, 218, 192, 0.34)"],
      [1, "rgba(232, 218, 192, 0)"],
    ]);

  const getBronzeMote = () =>
    getGlowSprite("neo2-bronze-mote", [
      [0, "rgba(236, 206, 152, 1)"],
      [0.42, "rgba(182, 152, 102, 0.32)"],
      [1, "rgba(182, 152, 102, 0)"],
    ]);

  const getIncenseSprite = () =>
    getGlowSprite(
      "neo2-incense",
      [
        [0, "rgba(232, 224, 210, 0.85)"],
        [0.48, "rgba(148, 146, 150, 0.28)"],
        [1, "rgba(18, 18, 20, 0)"],
      ],
      128,
    );

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1793);

    const dustCount = isMobile ? 45 : 90;
    dust = Array.from({ length: dustCount }, (_, i) => {
      const kind = (i % 6 === 0 ? 1 : i % 3 === 0 ? 2 : 0) as 0 | 1 | 2;
      return {
        x: rand() * w,
        y: rand() * h,
        size: kind === 1 ? 2.6 + rand() * 4.2 : 1.0 + rand() * 2.1,
        vx: 0.08 + rand() * 0.16,
        vy: -(0.08 + rand() * 0.2),
        angle: rand() * Math.PI * 2,
        spin: (rand() - 0.5) * 0.026,
        tumble: rand() * Math.PI * 2,
        tumbleSpeed: 0.015 + rand() * 0.028,
        alpha: 0.24 + rand() * 0.48,
        phase: rand() * Math.PI * 2,
        swayAmp: 0.14 + rand() * 0.24,
        swayFreq: 0.0005 + rand() * 0.0008,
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
        vy: -(0.08 + rand() * 0.14),
        phase: rand() * Math.PI * 2,
        amp: 18 + rand() * 36,
        alpha: 0.036 + rand() * 0.038,
      };
    });
  };

  const drawCofferedVaultCeiling = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 顶部透视矩形藻井拱顶（严格线性古典建筑几何，绝无圆形罗盘）
    const vanishX = w * 0.5;
    const vanishY = h * 0.56;
    const vaultH = h * 0.25;
    const shimmer = 0.85 + 0.15 * Math.sin(now * 0.00038);

    ctx.save();
    const cols = 10;
    const rows = 4;
    const rowYs = [0, vaultH * 0.34, vaultH * 0.64, vaultH * 0.88, vaultH];

    for (let r = 0; r < rows; r++) {
      const y0 = rowYs[r];
      const y1 = rowYs[r + 1];
      const t0 = 1 - y0 / vaultH;
      const t1 = 1 - y1 / vaultH;
      const fade = (0.3 + 0.7 * ((t0 + t1) * 0.5)) * shimmer;

      for (let c = 0; c < cols; c++) {
        const u0 = c / cols;
        const u1 = (c + 1) / cols;
        const x00 = u0 * w;
        const x10 = u1 * w;
        // 向灭点透视收束
        const lerpX = (x: number, y: number) =>
          x + (vanishX - x) * (y / vanishY) * 0.68;

        const p0x = lerpX(x00, y0);
        const p1x = lerpX(x10, y0);
        const p2x = lerpX(x10, y1);
        const p3x = lerpX(x00, y1);

        // 左侧天窗受光更亮，右侧渐入石青阴影（皮拉内西明暗对照）
        const lightFactor = 1.0 - c / cols;
        const cellAlpha = (0.04 + 0.095 * lightFactor) * fade;
        ctx.fillStyle = `rgba(242, 232, 212, ${cellAlpha.toFixed(4)})`;
        ctx.beginPath();
        ctx.moveTo(p0x + 3, y0 + 2);
        ctx.lineTo(p1x - 3, y0 + 2);
        ctx.lineTo(p2x - 2, y1 - 2);
        ctx.lineTo(p3x + 2, y1 - 2);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = `rgba(232, 218, 192, ${(0.24 * fade).toFixed(3)})`;
        ctx.lineWidth = r === 0 ? 1.0 : 0.75;
        ctx.stroke();
      }
    }

    // 顶部檐口精密建筑比例尺线
    ctx.strokeStyle = `rgba(240, 228, 204, ${(0.34 * shimmer).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, vaultH + 2);
    ctx.lineTo(w, vaultH + 2);
    ctx.stroke();
    ctx.restore();
  };

  const drawGalleryLightShafts = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 皮拉内西 / 雅克-路易·大卫式左上高窗斜射圣殿天光
    const shafts = [
      {
        tx0: 0.08,
        tx1: 0.16,
        bx0: 0.44,
        bx1: 0.62,
        rgb: "248, 240, 222",
        alpha: 0.125,
        phase: 0.0,
      },
      {
        tx0: 0.19,
        tx1: 0.27,
        bx0: 0.6,
        bx1: 0.78,
        rgb: "242, 228, 198",
        alpha: 0.14,
        phase: 1.4,
      },
      {
        tx0: 0.3,
        tx1: 0.38,
        bx0: 0.74,
        bx1: 0.94,
        rgb: "224, 202, 162",
        alpha: 0.11,
        phase: 2.7,
      },
      {
        tx0: 0.02,
        tx1: 0.06,
        bx0: 0.26,
        bx1: 0.38,
        rgb: "238, 232, 220",
        alpha: 0.085,
        phase: 4.0,
      },
      {
        tx0: 0.41,
        tx1: 0.46,
        bx0: 0.88,
        bx1: 1.06,
        rgb: "184, 196, 214",
        alpha: 0.07,
        phase: 5.2,
      },
    ];

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const s of shafts) {
      const breath = 0.8 + 0.2 * Math.sin(now * 0.00032 + s.phase);
      const drift = Math.sin(now * 0.0002 + s.phase) * w * 0.018;
      const a = s.alpha * breath;
      const grad = ctx.createLinearGradient(
        w * ((s.tx0 + s.tx1) * 0.5) + drift * 0.3,
        0,
        w * ((s.bx0 + s.bx1) * 0.5) + drift,
        h,
      );
      grad.addColorStop(0, `rgba(${s.rgb}, ${a.toFixed(4)})`);
      grad.addColorStop(0.55, `rgba(${s.rgb}, ${(a * 0.42).toFixed(4)})`);
      grad.addColorStop(1, `rgba(${s.rgb}, 0)`);

      ctx.fillStyle = grad;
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

  const drawColumnFluteSheen = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 两侧列柱凹槽上缓慢流淌的大理石受光亮条
    const sheen = 0.72 + 0.28 * Math.sin(now * 0.00045);
    const cols = [
      { x: 0.048, alpha: 0.24 },
      { x: 0.14, alpha: 0.18 },
      { x: 0.86, alpha: 0.12 },
      { x: 0.952, alpha: 0.16 },
    ];
    ctx.save();
    for (const col of cols) {
      const x = w * col.x;
      const g = ctx.createLinearGradient(0, h * 0.12, 0, h * 0.92);
      g.addColorStop(0, "rgba(244, 232, 208, 0)");
      g.addColorStop(
        0.28,
        `rgba(244, 232, 208, ${(col.alpha * sheen).toFixed(3)})`,
      );
      g.addColorStop(
        0.66,
        `rgba(218, 198, 164, ${(col.alpha * 0.55 * sheen).toFixed(3)})`,
      );
      g.addColorStop(1, "rgba(218, 198, 164, 0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x, h * 0.12);
      ctx.lineTo(x, h * 0.92);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawPerspectiveMarbleFloor = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 底部 22% 透视石砖地面反光
    const vanishX = w * 0.5;
    const vanishY = h * 0.56;
    const floorTop = h * 0.78;
    const breath = 0.8 + 0.2 * Math.sin(now * 0.00042);

    ctx.save();
    // 柔和地面受光反射池
    const refl = ctx.createRadialGradient(
      w * 0.62,
      h * 0.92,
      10,
      w * 0.62,
      h * 0.92,
      w * 0.42,
    );
    refl.addColorStop(0, `rgba(242, 230, 206, ${(0.12 * breath).toFixed(3)})`);
    refl.addColorStop(1, "rgba(18, 18, 20, 0)");
    ctx.fillStyle = refl;
    ctx.fillRect(0, floorTop, w, h - floorTop);

    // 透视收束石缝线
    const lines = 12;
    ctx.strokeStyle = `rgba(232, 220, 198, ${(0.16 * breath).toFixed(3)})`;
    ctx.lineWidth = 0.9;
    for (let i = 0; i <= lines; i++) {
      const bx = (i / lines) * w;
      const t = (floorTop - vanishY) / (h - vanishY);
      const tx = vanishX + (bx - vanishX) * t;
      ctx.beginPath();
      ctx.moveTo(tx, floorTop);
      ctx.lineTo(bx, h);
      ctx.stroke();
    }

    // 透视横纹
    for (const frac of [0.16, 0.36, 0.62, 0.92]) {
      const y = floorTop + (h - floorTop) * frac;
      ctx.strokeStyle = `rgba(232, 220, 198, ${(0.08 + frac * 0.1) * breath})`;
      ctx.lineWidth = 0.8;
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
    drawCofferedVaultCeiling(ctx, w, h, now);
    drawGalleryLightShafts(ctx, w, h, now);
    drawColumnFluteSheen(ctx, w, h, now);
    drawPerspectiveMarbleFloor(ctx, w, h, now);

    // 缓升的圣殿香炉轻烟
    const wispSprite = getIncenseSprite();
    for (const wisp of wisps) {
      if (advance) {
        wisp.y += wisp.vy * dt;
        if (wisp.y < -wisp.radius) wisp.y = h + wisp.radius;
      }
      const wx = wisp.x + Math.sin(now * 0.0003 + wisp.phase) * wisp.amp;
      drawGlowSprite(ctx, wispSprite, wx, wisp.y, wisp.radius, wisp.alpha);
    }

    // 光束中飘浮的象牙石尘与古铜薄箔
    const ivorySprite = getIvoryMote();
    const bronzeSprite = getBronzeMote();
    for (const p of dust) {
      if (advance) {
        const sway = Math.sin(now * p.swayFreq + p.phase) * p.swayAmp;
        p.x = (p.x + (p.vx + sway * 0.5) * dt + w) % w;
        p.y = (p.y + p.vy * dt + h) % h;
        p.angle += p.spin * dt;
        p.tumble += p.tumbleSpeed * dt;
      }

      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0011 + p.phase);
      // 在左上至右下的主采光走廊内更明亮
      const corridor = Math.abs(p.y / h - (p.x / w) * 0.9 + 0.06);
      const litBoost = corridor < 0.28 ? 1.3 : 0.72;
      const a = Math.min(0.92, p.alpha * pulse * litBoost);

      if (p.kind === 1) {
        const flip = 0.22 + 0.78 * Math.abs(Math.cos(p.tumble));
        const spec = flip > 0.92;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = spec
          ? `rgba(255, 250, 236, ${a.toFixed(3)})`
          : `rgba(198, 168, 118, ${(a * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 0.72);
        ctx.lineTo(p.size * 0.45 * flip, 0);
        ctx.lineTo(0, p.size * 0.72);
        ctx.lineTo(-p.size * 0.45 * flip, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        drawGlowSprite(
          ctx,
          p.kind === 2 ? bronzeSprite : ivorySprite,
          p.x,
          p.y,
          p.size * 4.2,
          a,
        );
      }
    }
  };

  return { resize, render };
}
