import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type SpaceStar = {
  x: number;
  y: number;
  r: number;
  alpha: number;
  phase: number;
  speed: number;
  kind: 0 | 1 | 2 | 3; // 0: ice white, 1: cyan blue, 2: champagne gold, 3: 4-point beacon star
};

type NebulaCloud = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  vx: number;
  alpha: number;
  phase: number;
  tone: 0 | 1; // 0: electric sapphire/cyan, 1: royal amethyst/violet
};

type ShootingStar = {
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

const SECTOR_COLORS = [
  "74, 152, 246", // Electric Sapphire
  "138, 86, 224", // Deep Amethyst
  "96, 198, 242", // Ice Cyan
  "238, 198, 122", // Starlight Champagne Gold
];

export function createSpaceScene(): SceneRenderer {
  let stars: SpaceStar[] = [];
  let constellationEdges: Array<[number, number]> = [];
  let clouds: NebulaCloud[] = [];
  let meteors: ShootingStar[] = [];
  let cachedRadius = -1;
  let cachedCtx: CanvasRenderingContext2D | null = null;
  let cachedSectorGrads: CanvasGradient[] = [];
  let lastRand = createRng(2077);

  const getNebulaSprite = (tone: 0 | 1) => {
    if (tone === 0) {
      return getGlowSprite(
        "space-nebula-cyan",
        [
          [0, "rgba(76, 168, 255, 0.85)"],
          [0.45, "rgba(44, 96, 198, 0.34)"],
          [1, "rgba(10, 18, 42, 0)"],
        ],
        128,
      );
    }
    return getGlowSprite(
      "space-nebula-violet",
      [
        [0, "rgba(164, 98, 242, 0.78)"],
        [0.48, "rgba(92, 48, 156, 0.3)"],
        [1, "rgba(10, 14, 34, 0)"],
      ],
      128,
    );
  };

  const getStarSprite = (kind: SpaceStar["kind"]) => {
    if (kind === 1) {
      return getGlowSprite("space-star-cyan", [
        [0, "rgba(176, 228, 255, 1)"],
        [0.35, "rgba(108, 182, 252, 0.36)"],
        [1, "rgba(108, 182, 252, 0)"],
      ]);
    }
    if (kind === 2) {
      return getGlowSprite("space-star-gold", [
        [0, "rgba(255, 232, 184, 1)"],
        [0.35, "rgba(238, 188, 108, 0.34)"],
        [1, "rgba(238, 188, 108, 0)"],
      ]);
    }
    return getGlowSprite("space-star-white", [
      [0, "rgba(244, 248, 255, 1)"],
      [0.36, "rgba(196, 218, 255, 0.34)"],
      [1, "rgba(196, 218, 255, 0)"],
    ]);
  };

  const spawnMeteor = (
    m: ShootingStar,
    w: number,
    h: number,
    delay: number,
  ) => {
    m.active = false;
    m.cooldown = delay;
    m.progress = 0;
    m.startX = w * (0.12 + lastRand() * 0.56);
    m.startY = h * (0.04 + lastRand() * 0.24);
    const angle = 0.34 + lastRand() * 0.28;
    const speed = w * (0.36 + lastRand() * 0.14);
    m.vx = Math.cos(angle) * speed;
    m.vy = Math.sin(angle) * speed;
    m.duration = 0.9 + lastRand() * 0.4;
    m.length = 110 + lastRand() * 75;
  };

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(2077);
    lastRand = rand;

    const starCount = isMobile ? 60 : 120;
    stars = Array.from({ length: starCount }, (_, i) => {
      const isBeacon = i % 11 === 0;
      const isGold = !isBeacon && i % 5 === 0;
      const isCyan = !isBeacon && !isGold && i % 2 === 0;
      return {
        x: rand() * w,
        y: rand() * h,
        r: isBeacon ? 2.2 + rand() * 1.4 : 0.7 + rand() * 1.65,
        alpha: isBeacon ? 0.68 + rand() * 0.26 : 0.32 + rand() * 0.58,
        phase: rand() * Math.PI * 2,
        speed: 0.001 + rand() * 0.0022,
        kind: (isBeacon ? 3 : isGold ? 2 : isCyan ? 1 : 0) as 0 | 1 | 2 | 3,
      };
    });

    // 仅在左右两侧上空建立优雅的星座连线，避免中心区杂乱
    constellationEdges = [];
    const candidates: number[] = [];
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      if (s.y < h * 0.62 && (s.x < w * 0.33 || s.x > w * 0.67)) {
        candidates.push(i);
      }
    }
    const limit = Math.min(candidates.length, 28);
    for (let a = 0; a < limit; a++) {
      for (let b = a + 1; b < limit; b++) {
        const si = stars[candidates[a]];
        const sj = stars[candidates[b]];
        if (si.x < w * 0.5 !== sj.x < w * 0.5) continue;
        const dx = si.x - sj.x;
        const dy = si.y - sj.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 2400 && d2 < 23000) {
          constellationEdges.push([candidates[a], candidates[b]]);
        }
      }
    }

    const cloudCount = isMobile ? 5 : 10;
    clouds = Array.from({ length: cloudCount }, (_, i) => ({
      x: rand() * w,
      y: h * (0.08 + rand() * 0.78),
      rx: Math.min(w, 1600) * (0.14 + rand() * 0.16),
      ry: Math.min(h, 1000) * (0.09 + rand() * 0.12),
      vx: (0.08 + rand() * 0.14) * (i % 2 === 0 ? 1 : -1),
      alpha: 0.065 + rand() * 0.065,
      phase: rand() * Math.PI * 2,
      tone: (i % 2 === 0 ? 0 : 1) as 0 | 1,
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
        cooldown: 2.2,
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
        cooldown: 7.4,
        length: 150,
      },
    ];
    spawnMeteor(meteors[0], w, h, 2.2);
    spawnMeteor(meteors[1], w, h, 7.4);
  };

  const drawNebulaRibbons = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    const ribbons = [
      {
        y0: h * 0.76,
        y1: h * 0.18,
        ctrlY: h * 0.36,
        width: Math.min(h * 0.18, 175),
        rgb: "66, 148, 248",
        alpha: 0.11,
        phase: 0.0,
      },
      {
        y0: h * 0.66,
        y1: h * 0.08,
        ctrlY: h * 0.44,
        width: Math.min(h * 0.15, 145),
        rgb: "148, 86, 232",
        alpha: 0.095,
        phase: 2.1,
      },
      {
        y0: h * 0.84,
        y1: h * 0.24,
        ctrlY: h * 0.5,
        width: Math.min(h * 0.075, 72),
        rgb: "242, 206, 138",
        alpha: 0.075,
        phase: 4.3,
      },
    ];

    for (const rib of ribbons) {
      const breath = 0.82 + 0.18 * Math.sin(now * 0.00038 + rib.phase);
      const drift = Math.sin(now * 0.00022 + rib.phase) * h * 0.035;
      const grad = ctx.createLinearGradient(0, rib.y0, w, rib.y1);
      grad.addColorStop(0, `rgba(${rib.rgb}, 0)`);
      grad.addColorStop(
        0.28,
        `rgba(${rib.rgb}, ${(rib.alpha * breath).toFixed(4)})`,
      );
      grad.addColorStop(
        0.55,
        `rgba(${rib.rgb}, ${(rib.alpha * 1.2 * breath).toFixed(4)})`,
      );
      grad.addColorStop(
        0.8,
        `rgba(${rib.rgb}, ${(rib.alpha * 0.65 * breath).toFixed(4)})`,
      );
      grad.addColorStop(1, `rgba(${rib.rgb}, 0)`);

      ctx.strokeStyle = grad;
      ctx.lineCap = "round";
      ctx.lineWidth = rib.width;
      ctx.beginPath();
      ctx.moveTo(-w * 0.08, rib.y0 + drift);
      ctx.quadraticCurveTo(
        w * 0.5,
        rib.ctrlY - drift * 0.6,
        w * 1.08,
        rib.y1 + drift * 0.8,
      );
      ctx.stroke();

      // 细亮丝核（保持克制，不抢正文对比度）
      ctx.lineWidth = 1.0;
      ctx.strokeStyle = `rgba(220, 238, 255, ${(0.068 * breath).toFixed(3)})`;
      ctx.stroke();
    }

    ctx.restore();
  };

  const drawAstrolabe = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const cx = w * 0.5;
    const cy = Math.min(h * 0.3, 285);
    const radius = Math.min(w * 0.34, h * 0.45, 395);
    const slowRot = now * 0.000048;
    const shimmer = 0.88 + 0.12 * Math.sin(now * 0.00052);

    ctx.save();
    ctx.translate(cx, cy);

    // 1. 多层星穹脉冲光晕（香槟金核心 -> 电光蓝 -> 皇室紫）
    const aura = ctx.createRadialGradient(
      0,
      0,
      radius * 0.04,
      0,
      0,
      radius * 1.42,
    );
    aura.addColorStop(0, `rgba(255, 224, 158, ${(0.24 * shimmer).toFixed(3)})`);
    aura.addColorStop(
      0.24,
      `rgba(82, 168, 255, ${(0.22 * shimmer).toFixed(3)})`,
    );
    aura.addColorStop(
      0.58,
      `rgba(128, 76, 212, ${(0.14 * shimmer).toFixed(3)})`,
    );
    aura.addColorStop(1, "rgba(8, 12, 28, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.42, 0, Math.PI * 2);
    ctx.fill();

    // 2. 12 宫天球经纬扇面（按半径缓存渐变）
    const sectors = 12;
    if (
      cachedCtx !== ctx ||
      Math.abs(radius - cachedRadius) > 0.5 ||
      cachedSectorGrads.length !== sectors
    ) {
      cachedCtx = ctx;
      cachedRadius = radius;
      cachedSectorGrads = Array.from({ length: sectors }, (_, i) => {
        const a0 = (i / sectors) * Math.PI * 2;
        const a1 = ((i + 1) / sectors) * Math.PI * 2;
        const mid = (a0 + a1) * 0.5;
        const rgb = SECTOR_COLORS[i % SECTOR_COLORS.length];
        const g = ctx.createRadialGradient(
          Math.cos(mid) * radius * 0.48,
          Math.sin(mid) * radius * 0.48,
          0,
          0,
          0,
          radius,
        );
        g.addColorStop(0, `rgba(${rgb}, 0.185)`);
        g.addColorStop(1, `rgba(${rgb}, 0.03)`);
        return g;
      });
    }

    ctx.save();
    ctx.rotate(slowRot);
    for (let i = 0; i < sectors; i++) {
      const a0 = (i / sectors) * Math.PI * 2;
      const a1 = ((i + 1) / sectors) * Math.PI * 2;
      const mid = (a0 + a1) * 0.5;
      const rgb = SECTOR_COLORS[i % SECTOR_COLORS.length];
      const pulse = 0.8 + 0.2 * Math.sin(now * 0.00055 + i * 0.78);

      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * radius * 0.24, Math.sin(a0) * radius * 0.24);
      ctx.arc(0, 0, radius * 0.92, a0, a1);
      ctx.arc(0, 0, radius * 0.24, a1, a0, true);
      ctx.closePath();

      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = prevAlpha * pulse;
      ctx.fillStyle = cachedSectorGrads[i];
      ctx.fill();
      ctx.globalAlpha = prevAlpha;

      // 扇面分割金青细线
      ctx.strokeStyle =
        i % 2 === 0
          ? `rgba(176, 224, 255, ${(0.34 * shimmer).toFixed(3)})`
          : `rgba(244, 214, 152, ${(0.32 * shimmer).toFixed(3)})`;
      ctx.lineWidth = i % 3 === 0 ? 1.25 : 0.85;
      ctx.stroke();

      // 外圈星轨徽章节点
      const nx = Math.cos(mid) * radius * 0.78;
      const ny = Math.sin(mid) * radius * 0.78;
      ctx.beginPath();
      ctx.arc(nx, ny, radius * (i % 3 === 0 ? 0.055 : 0.036), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rgb}, ${(0.24 * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(232, 224, 200, ${(0.44 * shimmer).toFixed(3)})`;
      ctx.lineWidth = 0.95;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(nx, ny, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 240, 204, ${(0.76 * pulse).toFixed(3)})`;
      ctx.fill();
    }
    ctx.restore();

    // 3. 反向旋转的星盘刻度环 + 六芒星历几何
    ctx.save();
    ctx.rotate(-slowRot * 1.45);
    for (const ring of [1.16, 1.08, 0.98, 0.9, 0.58, 0.28]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * ring, 0, Math.PI * 2);
      const isMain = ring === 0.98 || ring === 1.16;
      ctx.strokeStyle =
        ring === 0.98 || ring === 0.58
          ? `rgba(248, 220, 156, ${(isMain ? 0.52 : 0.36) * shimmer})`
          : `rgba(148, 214, 255, ${(isMain ? 0.42 : 0.3) * shimmer})`;
      ctx.lineWidth = isMain ? 1.55 : 0.95;
      ctx.stroke();
    }

    // 72 道精密星历刻度
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const major = i % 6 === 0;
      const mid = i % 3 === 0;
      const r0 = radius * (major ? 1.06 : mid ? 1.09 : 1.115);
      const r1 = radius * 1.16;
      ctx.strokeStyle = major
        ? `rgba(255, 226, 162, ${(0.62 * shimmer).toFixed(3)})`
        : `rgba(164, 216, 255, ${(0.28 * shimmer).toFixed(3)})`;
      ctx.lineWidth = major ? 1.25 : 0.75;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }

    // 内接双交错正三角形（星图六芒印）
    for (let offset = 0; offset < 2; offset++) {
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + offset * (Math.PI / 3);
        const px = Math.cos(a) * radius * 0.9;
        const py = Math.sin(a) * radius * 0.9;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle =
        offset === 0
          ? `rgba(148, 218, 255, ${(0.34 * shimmer).toFixed(3)})`
          : `rgba(244, 206, 134, ${(0.34 * shimmer).toFixed(3)})`;
      ctx.lineWidth = 1.05;
      ctx.stroke();
    }

    // 四方位脉冲信标
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const mx = Math.cos(a) * radius * 1.16;
      const my = Math.sin(a) * radius * 1.16;
      ctx.beginPath();
      ctx.arc(mx, my, 4.8, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 232, 178, ${(0.82 * shimmer).toFixed(3)})`;
      ctx.fill();
    }

    // 中心八芒脉冲星奇点
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = i % 2 === 0 ? radius * 0.28 : radius * 0.09;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(252, 222, 152, ${(0.28 * shimmer).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 240, 206, ${(0.68 * shimmer).toFixed(3)})`;
    ctx.lineWidth = 1.15;
    ctx.stroke();
    ctx.restore();

    // 4. 三条 3D 倾斜行星公转椭圆轨道与运行卫星
    const orbits = [
      {
        rx: radius * 1.48,
        ry: radius * 0.44,
        tilt: -0.34,
        speed: 0.00024,
        phase: 0.6,
        color: "162, 220, 255",
        satColor: "255, 232, 176",
        dashed: false,
      },
      {
        rx: radius * 1.24,
        ry: radius * 0.36,
        tilt: 0.42,
        speed: -0.00019,
        phase: 2.5,
        color: "242, 204, 132",
        satColor: "152, 224, 255",
        dashed: true,
      },
      {
        rx: radius * 1.72,
        ry: radius * 0.56,
        tilt: 0.14,
        speed: 0.00014,
        phase: 4.4,
        color: "184, 146, 255",
        satColor: "238, 224, 255",
        dashed: false,
      },
    ];

    const satGlow = getStarSprite(2);
    for (const ob of orbits) {
      ctx.save();
      ctx.rotate(ob.tilt);
      if (ob.dashed) ctx.setLineDash([5, 9]);
      ctx.beginPath();
      ctx.ellipse(0, 0, ob.rx, ob.ry, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${ob.color}, ${(0.28 * shimmer).toFixed(3)})`;
      ctx.lineWidth = 1.05;
      ctx.stroke();
      ctx.setLineDash([]);

      // 沿轨道运行的卫星光点 + 尾迹
      const ang = now * ob.speed + ob.phase;
      const sx = Math.cos(ang) * ob.rx;
      const sy = Math.sin(ang) * ob.ry;
      for (let t = 1; t <= 4; t++) {
        const tang = ang - Math.sign(ob.speed) * t * 0.09;
        drawGlowSprite(
          ctx,
          satGlow,
          Math.cos(tang) * ob.rx,
          Math.sin(tang) * ob.ry,
          7 - t,
          0.26 * (1 - t * 0.2),
        );
      }
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${ob.satColor}, 0.94)`;
      ctx.fill();
      drawGlowSprite(ctx, satGlow, sx, sy, 16, 0.72);
      ctx.restore();
    }

    ctx.restore();
  };

  const drawEclipsePlanet = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const pr = Math.min(w, h) * 0.56;
    const px = w * 0.87;
    const py = h * 0.98 + pr * 0.26;
    const pulse = 0.88 + 0.12 * Math.sin(now * 0.00042);

    ctx.save();

    // 行星环后弧
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.28);
    for (const [rw, rh, alpha] of [
      [1.46, 0.26, 0.22],
      [1.36, 0.22, 0.3],
      [1.26, 0.18, 0.16],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * rw, pr * rh, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = `rgba(244, 212, 152, ${(alpha * pulse).toFixed(3)})`;
      ctx.lineWidth = rw === 1.36 ? 2.2 : 1.0;
      ctx.stroke();
    }
    ctx.restore();

    // 大气瑞利散射辉光（外青蓝）
    const atmo = ctx.createRadialGradient(px, py, pr * 0.92, px, py, pr * 1.18);
    atmo.addColorStop(0, `rgba(116, 198, 255, ${(0.34 * pulse).toFixed(3)})`);
    atmo.addColorStop(0.35, `rgba(68, 128, 232, ${(0.14 * pulse).toFixed(3)})`);
    atmo.addColorStop(1, "rgba(6, 12, 28, 0)");
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(px, py, pr * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // 行星暗体遮挡
    const bodyGrad = ctx.createRadialGradient(
      px - pr * 0.45,
      py - pr * 0.65,
      pr * 0.05,
      px,
      py,
      pr,
    );
    bodyGrad.addColorStop(0, "rgba(22, 36, 72, 0.86)");
    bodyGrad.addColorStop(0.45, "rgba(8, 13, 28, 0.96)");
    bodyGrad.addColorStop(1, "rgba(4, 6, 14, 0.98)");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    // 锋利日食晨昏线双层光刃
    const rimGrad = ctx.createLinearGradient(
      px - pr * 0.9,
      py - pr * 0.2,
      px + pr * 0.1,
      py - pr,
    );
    rimGrad.addColorStop(0, "rgba(118, 198, 255, 0)");
    rimGrad.addColorStop(
      0.45,
      `rgba(148, 224, 255, ${(0.62 * pulse).toFixed(3)})`,
    );
    rimGrad.addColorStop(
      0.75,
      `rgba(255, 226, 166, ${(0.92 * pulse).toFixed(3)})`,
    );
    rimGrad.addColorStop(1, "rgba(255, 200, 122, 0)");
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(px, py, pr, Math.PI * 1.04, Math.PI * 1.62);
    ctx.stroke();

    // 晨昏线峰点星芒
    const fx = px + Math.cos(Math.PI * 1.38) * pr;
    const fy = py + Math.sin(Math.PI * 1.38) * pr;
    drawGlowSprite(ctx, getStarSprite(2), fx, fy, 42, 0.72 * pulse);

    // 行星环前弧
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.28);
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 1.36, pr * 0.22, 0, 0, Math.PI);
    ctx.strokeStyle = `rgba(164, 218, 255, ${(0.28 * pulse).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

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

    // 1. 飘逸星云雾团
    for (const c of clouds) {
      if (advance) {
        c.x += c.vx * dt;
        if (c.x - c.rx > w) c.x = -c.rx;
        if (c.x + c.rx < 0) c.x = w + c.rx;
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(1, c.ry / c.rx);
      drawGlowSprite(ctx, getNebulaSprite(c.tone), 0, 0, c.rx, c.alpha);
      ctx.restore();
    }

    // 2. 斜贯天穹的银河星云丝带
    drawNebulaRibbons(ctx, w, h, now);

    // 3. 中央星穹浑天星盘 + 倾斜公转轨道
    drawAstrolabe(ctx, w, h, now);

    // 4. 星座连线
    if (constellationEdges.length > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(168, 212, 255, 0.16)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      for (const [i, j] of constellationEdges) {
        ctx.moveTo(stars[i].x, stars[i].y);
        ctx.lineTo(stars[j].x, stars[j].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 5. 多色闪烁星群与四角信标星
    for (const s of stars) {
      const tw = 0.45 + 0.55 * Math.sin(now * s.speed + s.phase);
      const a = s.alpha * tw;
      drawGlowSprite(ctx, getStarSprite(s.kind), s.x, s.y, s.r * 4.2, a);

      if (s.kind === 3) {
        const arm = s.r * 4.6 * (0.72 + 0.28 * tw);
        ctx.strokeStyle = `rgba(232, 244, 255, ${(a * 0.88).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - arm * 1.35);
        ctx.lineTo(s.x, s.y + arm * 1.35);
        ctx.moveTo(s.x - arm, s.y);
        ctx.lineTo(s.x + arm, s.y);
        ctx.stroke();
      }
    }

    // 6. 右下角巨型日食行星弧缘与星环
    drawEclipsePlanet(ctx, w, h, now);

    // 7. 双错峰流星
    for (let i = 0; i < meteors.length; i++) {
      const m = meteors[i];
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
          spawnMeteor(m, w, h, 4.8 + lastRand() * 4.2);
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
      grad.addColorStop(0, `rgba(255, 244, 214, ${(0.95 * fade).toFixed(3)})`);
      grad.addColorStop(
        0.25,
        `rgba(148, 218, 255, ${(0.65 * fade).toFixed(3)})`,
      );
      grad.addColorStop(1, "rgba(148, 218, 255, 0)");
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.0;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      drawGlowSprite(ctx, getStarSprite(2), hx, hy, 18, 0.85 * fade);
      ctx.restore();
    }
  };

  return { resize, render };
}
