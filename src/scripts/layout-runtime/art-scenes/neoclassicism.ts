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
  kind: 0 | 1 | 2 | 3; // 0: travertine dust, 1: antique gold-leaf flake, 2: warm amber mote, 3: soft gleam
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
    getGlowSprite("neo4-ivory-mote", [
      [0, "rgba(255, 248, 228, 1)"],
      [0.36, "rgba(232, 210, 162, 0.34)"],
      [1, "rgba(232, 210, 162, 0)"],
    ]);

  const getAmberMote = () =>
    getGlowSprite("neo4-amber-mote", [
      [0, "rgba(244, 204, 130, 1)"],
      [0.42, "rgba(186, 138, 72, 0.32)"],
      [1, "rgba(186, 138, 72, 0)"],
    ]);

  const getIncenseSprite = () =>
    getGlowSprite(
      "neo4-incense",
      [
        [0, "rgba(236, 220, 192, 0.84)"],
        [0.48, "rgba(154, 136, 112, 0.24)"],
        [1, "rgba(14, 14, 16, 0)"],
      ],
      128,
    );

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1804);

    const moteCount = isMobile ? 58 : 120;
    motes = Array.from({ length: moteCount }, (_, i) => {
      const kind = (
        i % 13 === 0 ? 3 : i % 5 === 0 ? 1 : i % 3 === 0 ? 2 : 0
      ) as 0 | 1 | 2 | 3;
      return {
        x: rand() * w,
        y: rand() * h,
        size: kind === 1 ? 2.6 + rand() * 4.2 : 0.95 + rand() * 2.1,
        vx: -(0.07 + rand() * 0.14),
        vy: 0.08 + rand() * 0.18,
        angle: rand() * Math.PI * 2,
        spin: (rand() - 0.5) * 0.028,
        tumble: rand() * Math.PI * 2,
        tumbleSpeed: 0.016 + rand() * 0.028,
        alpha: 0.26 + rand() * 0.5,
        phase: rand() * Math.PI * 2,
        swayAmp: 0.12 + rand() * 0.24,
        swayFreq: 0.0005 + rand() * 0.0008,
        kind,
      };
    });

    const wispCount = isMobile ? 6 : 12;
    wisps = Array.from({ length: wispCount }, () => {
      const radius = 110 + rand() * 150;
      return {
        x: rand() * w,
        y: rand() * (h + radius * 2) - radius,
        radius,
        vy: -(0.07 + rand() * 0.13),
        phase: rand() * Math.PI * 2,
        amp: 18 + rand() * 34,
        alpha: 0.036 + rand() * 0.036,
      };
    });
  };

  const drawPantheonCofferedDome = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 宏伟万神殿顶穹 4 层三阶凹雕石藻井（横跨上部穹隆，绝不切入中央阅读正文）
    const cx = w * 0.52;
    const cy = -h * 0.08;
    const maxRx = Math.max(w * 0.68, 720);
    const maxRy = Math.max(h * 0.5, 420);
    const breath = 0.92 + 0.08 * Math.sin(now * 0.00038);

    ctx.save();
    const tiers = 4;
    const sectors = 16;

    for (let ring = 0; ring < tiers; ring++) {
      const tOut = 1.0 - ring * 0.18;
      const tIn = 1.0 - (ring + 1) * 0.18;
      const rxOut = maxRx * tOut;
      const ryOut = maxRy * tOut;
      const rxIn = maxRx * tIn;
      const ryIn = maxRy * tIn;
      const depthFade = (1 - ring * 0.12) * breath;

      for (let i = 0; i < sectors; i++) {
        const a0 = (i / sectors) * Math.PI + 0.016;
        const a1 = ((i + 1) / sectors) * Math.PI - 0.016;
        const midA = (a0 + a1) * 0.5;
        // 皮拉内西明暗对照：右上方天窗方向受暖金象牙光，左侧落入冷峻青灰石影
        const sunFacing = Math.max(0, Math.min(1, i / (sectors - 1)));

        // 第 1 阶：外受光洞石斜切边框
        ctx.beginPath();
        ctx.ellipse(cx, cy, rxOut, ryOut, 0, a0, a1);
        ctx.ellipse(cx, cy, rxIn, ryIn, 0, a1, a0, true);
        ctx.closePath();
        const outerFill =
          sunFacing > 0.48
            ? `rgba(232, 206, 158, ${((0.03 + 0.095 * sunFacing) * depthFade).toFixed(4)})`
            : `rgba(74, 86, 108, ${((0.04 + 0.06 * (1 - sunFacing)) * depthFade).toFixed(4)})`;
        ctx.fillStyle = outerFill;
        ctx.fill();
        ctx.strokeStyle =
          sunFacing > 0.45
            ? `rgba(242, 218, 166, ${((0.2 + 0.24 * sunFacing) * depthFade).toFixed(3)})`
            : `rgba(148, 158, 174, ${((0.18 + 0.12 * (1 - sunFacing)) * depthFade).toFixed(3)})`;
        ctx.lineWidth = ring === 0 ? 1.4 : 1.0;
        ctx.stroke();

        // 第 2 阶：内缩深凹石井（冷灰暗影）
        const padA = 0.022;
        const rMidOutX = rxOut - (rxOut - rxIn) * 0.18;
        const rMidOutY = ryOut - (ryOut - ryIn) * 0.18;
        const rMidInX = rxIn + (rxOut - rxIn) * 0.18;
        const rMidInY = ryIn + (ryOut - ryIn) * 0.18;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rMidOutX, rMidOutY, 0, a0 + padA, a1 - padA);
        ctx.ellipse(cx, cy, rMidInX, rMidInY, 0, a1 - padA, a0 + padA, true);
        ctx.closePath();
        ctx.fillStyle = `rgba(12, 13, 16, ${(0.42 * depthFade).toFixed(3)})`;
        ctx.fill();

        // 第 3 阶：古铜鎏金内沿与低调浮雕中心玫瑰饰
        const rCoreOutX = rxOut - (rxOut - rxIn) * 0.34;
        const rCoreOutY = ryOut - (ryOut - ryIn) * 0.34;
        const rCoreInX = rxIn + (rxOut - rxIn) * 0.34;
        const rCoreInY = ryIn + (ryOut - ryIn) * 0.34;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy,
          rCoreOutX,
          rCoreOutY,
          0,
          a0 + padA * 1.6,
          a1 - padA * 1.6,
        );
        ctx.ellipse(
          cx,
          cy,
          rCoreInX,
          rCoreInY,
          0,
          a1 - padA * 1.6,
          a0 + padA * 1.6,
          true,
        );
        ctx.closePath();
        ctx.strokeStyle = `rgba(234, 206, 148, ${((0.14 + 0.22 * sunFacing) * depthFade).toFixed(3)})`;
        ctx.lineWidth = 0.75;
        ctx.stroke();

        if (ring < 3) {
          const mx = cx + Math.cos(midA) * ((rxOut + rxIn) * 0.5);
          const my = cy + Math.sin(midA) * ((ryOut + ryIn) * 0.5);
          ctx.fillStyle = `rgba(244, 220, 168, ${((0.2 + 0.28 * sunFacing) * depthFade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(mx, my, ring === 0 ? 2.4 : 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  };

  const drawOculusAndCaravaggioBeams = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const isMobile = w < 768;
    const ox = w * (isMobile ? 0.76 : 0.64);
    const oy = h * (isMobile ? 0.1 : 0.11);
    const oRx = Math.min(w, h) * (isMobile ? 0.13 : 0.115);
    const oRy = oRx * 0.44;
    const pulse = 0.9 + 0.1 * Math.sin(now * 0.00044);

    // 1. 柔和卡拉瓦乔斜射天光柱（从右上天窗斜洒而下，入中轴前羽化淡出）
    const beams = [
      { oxOff: -0.78, bx0: 0.26, bx1: 0.46, alpha: 0.1, ph: 0.0 },
      { oxOff: -0.34, bx0: 0.4, bx1: 0.62, alpha: 0.125, ph: 1.2 },
      { oxOff: 0.08, bx0: 0.54, bx1: 0.78, alpha: 0.14, ph: 2.3 },
      { oxOff: 0.44, bx0: 0.66, bx1: 0.9, alpha: 0.11, ph: 3.4 },
      { oxOff: 0.82, bx0: 0.76, bx1: 0.98, alpha: 0.08, ph: 4.5 },
    ];

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const b of beams) {
      const sway = Math.sin(now * 0.00024 + b.ph) * w * 0.014;
      const sx = ox + b.oxOff * oRx;
      const a = b.alpha * pulse;
      const g = ctx.createLinearGradient(
        sx,
        oy,
        w * ((b.bx0 + b.bx1) * 0.5) + sway,
        h * 0.96,
      );
      g.addColorStop(0, `rgba(255, 240, 206, ${a.toFixed(4)})`);
      g.addColorStop(0.32, `rgba(238, 208, 152, ${(a * 0.48).toFixed(4)})`);
      g.addColorStop(0.7, `rgba(208, 174, 118, ${(a * 0.14).toFixed(4)})`);
      g.addColorStop(1, "rgba(14, 14, 16, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx - oRx * 0.22, oy);
      ctx.lineTo(sx + oRx * 0.22, oy);
      ctx.lineTo(w * b.bx1 + sway, h);
      ctx.lineTo(w * b.bx0 + sway, h);
      ctx.closePath();
      ctx.fill();
    }

    // 2. 雕塑感右上万神殿圆形天窗（Oculus）
    const glow = ctx.createRadialGradient(
      ox,
      oy,
      oRx * 0.12,
      ox,
      oy,
      oRx * 2.2,
    );
    glow.addColorStop(0, `rgba(255, 246, 222, ${(0.56 * pulse).toFixed(3)})`);
    glow.addColorStop(
      0.38,
      `rgba(232, 198, 134, ${(0.24 * pulse).toFixed(3)})`,
    );
    glow.addColorStop(1, "rgba(14, 14, 16, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(ox, oy, oRx * 2.2, oRy * 2.8, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(-0.06);
    // 天窗石框厚壁
    const rimGrad = ctx.createLinearGradient(-oRx, -oRy, oRx, oRy);
    rimGrad.addColorStop(0, "rgba(255, 246, 220, 0.85)");
    rimGrad.addColorStop(0.55, "rgba(214, 180, 122, 0.52)");
    rimGrad.addColorStop(1, "rgba(88, 78, 62, 0.36)");
    ctx.fillStyle = "rgba(255, 248, 232, 0.72)";
    ctx.beginPath();
    ctx.ellipse(0, 0, oRx * 0.88, oRy * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, oRx, oRy, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(244, 224, 178, 0.34)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, oRx * 1.18, oRy * 1.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  const drawPerspectiveMarbleFloor = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const breath = 0.88 + 0.12 * Math.sin(now * 0.00042);
    const floorTop = h * 0.76;
    const vanishX = w * 0.52;
    const vanishY = h * 0.44;

    ctx.save();
    // 远景超柔羽化雾带过渡（消除地面水平硬分界线）
    const floorWash = ctx.createLinearGradient(0, floorTop, 0, h);
    floorWash.addColorStop(0, "rgba(10, 10, 12, 0)");
    floorWash.addColorStop(0.5, "rgba(14, 13, 16, 0.16)");
    floorWash.addColorStop(1, "rgba(6, 6, 8, 0.68)");
    ctx.fillStyle = floorWash;
    ctx.fillRect(0, floorTop, w, h - floorTop);

    // 锚定在右侧天窗正下方的镜面大理石暖金光池
    const pool = ctx.createRadialGradient(
      w * 0.74,
      h * 0.94,
      10,
      w * 0.74,
      h * 0.94,
      w * 0.42,
    );
    pool.addColorStop(0, `rgba(246, 222, 172, ${(0.22 * breath).toFixed(3)})`);
    pool.addColorStop(
      0.48,
      `rgba(186, 152, 102, ${(0.08 * breath).toFixed(3)})`,
    );
    pool.addColorStop(1, "rgba(10, 10, 12, 0)");
    ctx.fillStyle = pool;
    ctx.fillRect(0, floorTop, w, h - floorTop);

    // 镶嵌黑曜石与洞石透视地砖
    const cols = 14;
    for (let i = 0; i <= cols; i++) {
      const bx = (i / cols) * w;
      const t = (floorTop - vanishY) / (h - vanishY);
      const tx = vanishX + (bx - vanishX) * t;
      const lg = ctx.createLinearGradient(tx, floorTop, bx, h);
      lg.addColorStop(0, "rgba(232, 210, 166, 0)");
      lg.addColorStop(
        0.35,
        `rgba(232, 210, 166, ${(0.1 * breath).toFixed(3)})`,
      );
      lg.addColorStop(1, `rgba(232, 210, 166, ${(0.2 * breath).toFixed(3)})`);
      ctx.strokeStyle = lg;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(tx, floorTop);
      ctx.lineTo(bx, h);
      ctx.stroke();
    }
    for (const f of [0.18, 0.36, 0.56, 0.76, 0.94]) {
      const y = floorTop + (h - floorTop) * f;
      ctx.strokeStyle = `rgba(232, 210, 166, ${((0.04 + f * 0.14) * breath).toFixed(3)})`;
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
    drawPantheonCofferedDome(ctx, w, h, now);
    drawOculusAndCaravaggioBeams(ctx, w, h, now);
    drawPerspectiveMarbleFloor(ctx, w, h, now);

    // 圣殿微烟
    const wispSprite = getIncenseSprite();
    for (const wisp of wisps) {
      if (advance) {
        wisp.y += wisp.vy * dt;
        if (wisp.y < -wisp.radius) wisp.y = h + wisp.radius;
      }
      const wx = wisp.x + Math.sin(now * 0.00028 + wisp.phase) * wisp.amp;
      drawGlowSprite(ctx, wispSprite, wx, wisp.y, wisp.radius, wisp.alpha);
    }

    // 漂浮洞石浮尘与翻转古铜金箔
    const ivorySp = getIvoryMote();
    const amberSp = getAmberMote();
    for (const p of motes) {
      if (advance) {
        const sway = Math.sin(now * p.swayFreq + p.phase) * p.swayAmp;
        p.x = (p.x + (p.vx + sway * 0.45) * dt + w) % w;
        p.y = (p.y + p.vy * dt + h) % h;
        p.angle += p.spin * dt;
        p.tumble += p.tumbleSpeed * dt;
      }
      const pulse = 0.54 + 0.46 * Math.sin(now * 0.0011 + p.phase);
      // 靠近右上天窗光柱的微尘更亮
      const sunProx = Math.max(
        0,
        1 - Math.hypot(p.x / w - 0.72, p.y / h - 0.32) * 1.15,
      );
      const a = Math.min(0.92, p.alpha * pulse * (0.58 + sunProx * 0.78));

      if (p.kind === 1) {
        const flip = 0.22 + 0.78 * Math.abs(Math.cos(p.tumble));
        const spec = flip > 0.9;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = spec
          ? `rgba(255, 250, 232, ${a.toFixed(3)})`
          : `rgba(222, 186, 118, ${(a * 0.88).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 0.7);
        ctx.lineTo(p.size * 0.44 * flip, 0);
        ctx.lineTo(0, p.size * 0.7);
        ctx.lineTo(-p.size * 0.44 * flip, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        drawGlowSprite(
          ctx,
          p.kind === 2 ? amberSp : ivorySp,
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
