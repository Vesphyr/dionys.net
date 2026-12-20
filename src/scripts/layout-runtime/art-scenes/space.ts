import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type DeepStar = {
  x: number;
  y: number;
  r: number;
  layer: 0 | 1 | 2;
  alpha: number;
  phase: number;
  speed: number;
  tone: 0 | 1 | 2 | 3;
};

type HeroStar = {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  tone: 0 | 1 | 2;
};

type NebulaPuff = {
  nx: number;
  ny: number;
  rx: number;
  ry: number;
  rot: number;
  alpha: number;
  phase: number;
  driftAmp: number;
  tone: 0 | 1 | 2 | 3;
};

type DustPillar = {
  nx: number;
  ny: number;
  rx: number;
  ry: number;
  rot: number;
  alpha: number;
};

type DiskParticle = {
  angle: number;
  rMul: number;
  speed: number;
  size: number;
  alpha: number;
  streak: number;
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
  let stars: DeepStar[] = [];
  let heroStars: HeroStar[] = [];
  let nebulaPuffs: NebulaPuff[] = [];
  let dustPillars: DustPillar[] = [];
  let diskParticles: DiskParticle[] = [];
  let meteors: Meteor[] = [];
  let rand = createRng(2399);

  const getNebulaSprite = (tone: 0 | 1 | 2 | 3) => {
    if (tone === 0) {
      return getGlowSprite(
        "sp5-neb-sapphire",
        [
          [0, "rgba(38, 112, 245, 0.92)"],
          [0.42, "rgba(18, 48, 152, 0.38)"],
          [1, "rgba(2, 5, 16, 0)"],
        ],
        128,
      );
    }
    if (tone === 1) {
      return getGlowSprite(
        "sp5-neb-cyan",
        [
          [0, "rgba(82, 224, 255, 0.88)"],
          [0.42, "rgba(22, 108, 182, 0.34)"],
          [1, "rgba(2, 5, 16, 0)"],
        ],
        128,
      );
    }
    if (tone === 2) {
      return getGlowSprite(
        "sp5-neb-magenta",
        [
          [0, "rgba(228, 88, 206, 0.84)"],
          [0.42, "rgba(116, 32, 142, 0.34)"],
          [1, "rgba(2, 5, 16, 0)"],
        ],
        128,
      );
    }
    return getGlowSprite(
      "sp5-neb-violet",
      [
        [0, "rgba(142, 82, 255, 0.86)"],
        [0.46, "rgba(62, 26, 148, 0.34)"],
        [1, "rgba(2, 5, 16, 0)"],
      ],
      128,
    );
  };

  const getStarSprite = (tone: 0 | 1 | 2 | 3) => {
    if (tone === 1) {
      return getGlowSprite("sp5-star-cyan", [
        [0, "rgba(196, 246, 255, 1)"],
        [0.34, "rgba(72, 192, 255, 0.42)"],
        [1, "rgba(72, 192, 255, 0)"],
      ]);
    }
    if (tone === 2) {
      return getGlowSprite("sp5-star-violet", [
        [0, "rgba(236, 206, 255, 1)"],
        [0.34, "rgba(164, 92, 255, 0.4)"],
        [1, "rgba(164, 92, 255, 0)"],
      ]);
    }
    if (tone === 3) {
      return getGlowSprite("sp5-star-rose", [
        [0, "rgba(255, 220, 246, 1)"],
        [0.34, "rgba(226, 102, 204, 0.36)"],
        [1, "rgba(226, 102, 204, 0)"],
      ]);
    }
    return getGlowSprite("sp5-star-white", [
      [0, "rgba(248, 252, 255, 1)"],
      [0.34, "rgba(182, 220, 255, 0.38)"],
      [1, "rgba(182, 220, 255, 0)"],
    ]);
  };

  const resetMeteor = (m: Meteor, w: number, h: number, delay: number) => {
    m.active = false;
    m.cooldown = delay;
    m.progress = 0;
    m.startX = w * (0.06 + rand() * 0.48);
    m.startY = h * (0.03 + rand() * 0.16);
    const ang = 0.36 + rand() * 0.3;
    const speed = w * (0.34 + rand() * 0.14);
    m.vx = Math.cos(ang) * speed;
    m.vy = Math.sin(ang) * speed;
    m.duration = 0.9 + rand() * 0.4;
    m.length = 120 + rand() * 90;
  };

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    rand = createRng(2399);

    const starCount = isMobile ? 120 : 280;
    stars = Array.from({ length: starCount }, (_, i) => {
      const layer = (i % 21 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as 0 | 1 | 2;
      const tone = (
        i % 13 === 0 ? 3 : i % 5 === 0 ? 2 : i % 2 === 0 ? 1 : 0
      ) as 0 | 1 | 2 | 3;
      return {
        x: rand() * w,
        y: rand() * h,
        r:
          layer === 2
            ? 2.0 + rand() * 1.3
            : layer === 1
              ? 0.9 + rand() * 1.1
              : 0.42 + rand() * 0.68,
        layer,
        alpha:
          layer === 2
            ? 0.8 + rand() * 0.2
            : layer === 1
              ? 0.44 + rand() * 0.42
              : 0.22 + rand() * 0.38,
        phase: rand() * Math.PI * 2,
        speed: 0.0008 + rand() * 0.0022,
        tone,
      };
    });

    // 6 颗韦伯望远镜（JWST）六芒衍射主星，锚定在星云外翼，绝不压中央阅读区
    const heroAnchors = isMobile
      ? [
          [0.14, 0.14],
          [0.88, 0.12],
          [0.12, 0.72],
          [0.86, 0.68],
        ]
      : [
          [0.09, 0.16],
          [0.92, 0.11],
          [0.15, 0.78],
          [0.89, 0.74],
          [0.7, 0.86],
          [0.24, 0.11],
        ];
    heroStars = heroAnchors.map(([nx, ny], i) => ({
      x: w * nx,
      y: h * ny,
      r: 3.1 + (i % 3) * 0.8,
      phase: rand() * Math.PI * 2,
      speed: 0.0009 + rand() * 0.0009,
      tone: (i % 3) as 0 | 1 | 2,
    }));

    // 斜向船底座星云流带：从左下 (0.08, 0.86) 扫向右上方 (0.88, 0.14)，避让中央文字通道
    const puffCount = isMobile ? 16 : 30;
    nebulaPuffs = Array.from({ length: puffCount }, (_, i) => {
      const t = i / (puffCount - 1);
      const lane = i % 3 === 0 ? -0.14 : i % 3 === 1 ? 0.16 : 0;
      const nx = 0.06 + t * 0.88 + (rand() - 0.5) * 0.12;
      const ny = 0.88 - t * 0.74 + lane * 0.5 + (rand() - 0.5) * 0.12;
      // 中央阅读走廊适度降低雾度，保证首屏字迹通透锐利
      const inCenter = nx > 0.25 && nx < 0.65 && ny > 0.18 && ny < 0.84;
      const baseR = Math.min(w, h) * (0.14 + rand() * 0.18);
      return {
        nx,
        ny,
        rx: baseR * (1.1 + rand() * 0.65),
        ry: baseR * (0.58 + rand() * 0.36),
        rot: -0.58 + (rand() - 0.5) * 0.48,
        alpha: (inCenter ? 0.032 : 0.085) + rand() * (inCenter ? 0.025 : 0.075),
        phase: rand() * Math.PI * 2,
        driftAmp: 8 + rand() * 16,
        tone: (i % 4) as 0 | 1 | 2 | 3,
      };
    });

    // 暗分子尘埃云柱（source-over 压暗星云交错处，雕塑 JWST 深邃立体感）
    dustPillars = [
      {
        nx: 0.1,
        ny: 0.86,
        rx: Math.min(w, h) * 0.22,
        ry: Math.min(w, h) * 0.11,
        rot: -0.46,
        alpha: 0.52,
      },
      {
        nx: 0.22,
        ny: 0.92,
        rx: Math.min(w, h) * 0.18,
        ry: Math.min(w, h) * 0.09,
        rot: -0.62,
        alpha: 0.46,
      },
      {
        nx: 0.88,
        ny: 0.84,
        rx: Math.min(w, h) * 0.24,
        ry: Math.min(w, h) * 0.13,
        rot: -0.35,
        alpha: 0.54,
      },
      {
        nx: 0.44,
        ny: 0.48,
        rx: Math.min(w, h) * 0.34,
        ry: Math.min(w, h) * 0.28,
        rot: -0.1,
        alpha: 0.42,
      },
      {
        nx: 0.72,
        ny: 0.08,
        rx: Math.min(w, h) * 0.16,
        ry: Math.min(w, h) * 0.08,
        rot: -0.5,
        alpha: 0.42,
      },
      {
        nx: 0.95,
        ny: 0.52,
        rx: Math.min(w, h) * 0.17,
        ry: Math.min(w, h) * 0.1,
        rot: -0.72,
        alpha: 0.48,
      },
    ];

    // 170 条开普勒剪切相对论等离子粒子
    const diskCount = isMobile ? 85 : 170;
    diskParticles = Array.from({ length: diskCount }, () => {
      const rMul = 1.15 + Math.pow(rand(), 1.12) * 2.35;
      return {
        angle: rand() * Math.PI * 2,
        rMul,
        speed: 0.0009 / Math.pow(rMul * 0.62, 1.38),
        size: 0.9 + rand() * 2.1,
        alpha:
          (0.48 + rand() * 0.52) * Math.max(0.24, 1 - (rMul - 1.15) * 0.26),
        streak: 0.09 + rand() * 0.18,
      };
    });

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
        length: 135,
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
        length: 165,
      },
    ];
    resetMeteor(meteors[0], w, h, 2.2);
    resetMeteor(meteors[1], w, h, 7.4);
  };

  const drawVolumetricNebulaAndDust = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const p of nebulaPuffs) {
      const breath = 0.84 + 0.16 * Math.sin(now * 0.00032 + p.phase);
      const dx = Math.sin(now * 0.00016 + p.phase) * p.driftAmp;
      const dy = Math.cos(now * 0.00012 + p.phase) * p.driftAmp * 0.7;
      ctx.save();
      ctx.translate(p.nx * w + dx, p.ny * h + dy);
      ctx.rotate(p.rot);
      ctx.scale(1, p.ry / p.rx);
      drawGlowSprite(
        ctx,
        getNebulaSprite(p.tone),
        0,
        0,
        p.rx,
        p.alpha * breath,
      );
      ctx.restore();
    }
    ctx.restore();

    // 暗分子尘埃云剪影（雕刻出深邃宇宙峡谷，同时稳定中央阅读区暗度）
    const dustSprite = getGlowSprite(
      "sp5-dark-dust",
      [
        [0, "rgba(2, 4, 12, 0.96)"],
        [0.52, "rgba(3, 6, 16, 0.56)"],
        [1, "rgba(2, 5, 16, 0)"],
      ],
      128,
    );
    ctx.save();
    for (const d of dustPillars) {
      ctx.save();
      ctx.translate(d.nx * w, d.ny * h);
      ctx.rotate(d.rot);
      ctx.scale(1, d.ry / d.rx);
      drawGlowSprite(ctx, dustSprite, 0, 0, d.rx, d.alpha);
      ctx.restore();
    }
    ctx.restore();
  };

  const drawHeroJwstStars = (ctx: CanvasRenderingContext2D, now: number) => {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const s of heroStars) {
      const tw = 0.76 + 0.24 * Math.sin(now * s.speed + s.phase);
      const rgb =
        s.tone === 1
          ? "138, 232, 255"
          : s.tone === 2
            ? "218, 178, 255"
            : "242, 250, 255";
      drawGlowSprite(
        ctx,
        getStarSprite(s.tone === 0 ? 0 : s.tone),
        s.x,
        s.y,
        s.r * 9.5,
        0.72 * tw,
      );
      const arm = s.r * 10.5 * (0.86 + 0.14 * tw);
      // 真实 JWST 六芒衍射尖刺（0° / ±60°）
      for (const deg of [0, 60, -60]) {
        const rad = (deg * Math.PI) / 180;
        const c = Math.cos(rad);
        const sn = Math.sin(rad);
        const g = ctx.createLinearGradient(
          s.x - c * arm,
          s.y - sn * arm,
          s.x + c * arm,
          s.y + sn * arm,
        );
        g.addColorStop(0, `rgba(${rgb}, 0)`);
        g.addColorStop(0.5, `rgba(${rgb}, ${(0.88 * tw).toFixed(3)})`);
        g.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.strokeStyle = g;
        ctx.lineWidth = deg === 0 ? 1.15 : 0.9;
        ctx.beginPath();
        ctx.moveTo(s.x - c * arm, s.y - sn * arm);
        ctx.lineTo(s.x + c * arm, s.y + sn * arm);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  const drawGargantua = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const isMobile = w < 768;
    // 锚定右上宇宙外舞台，避开文章「复制链接」与路线文本尾端
    const cx = w * (isMobile ? 0.76 : 0.835);
    const cy = h * (isMobile ? 0.24 : 0.36);
    const r = Math.min(w, h) * (isMobile ? 0.135 : 0.145);
    const tilt = -0.3;
    const diskRx = r * 3.2;
    const diskRy = r * 0.44;
    const pulse = 0.9 + 0.1 * Math.sin(now * 0.00052);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    // 1. 细腻双极相对论喷流（Polar Jets）
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const dir of [-1, 1]) {
      const jetLen = r * 3.5;
      const jetGrad = ctx.createLinearGradient(0, 0, 0, dir * jetLen);
      jetGrad.addColorStop(
        0,
        `rgba(148, 232, 255, ${(0.24 * pulse).toFixed(3)})`,
      );
      jetGrad.addColorStop(
        0.34,
        `rgba(154, 92, 255, ${(0.12 * pulse).toFixed(3)})`,
      );
      jetGrad.addColorStop(1, "rgba(154, 92, 255, 0)");
      ctx.fillStyle = jetGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.09, 0);
      ctx.lineTo(-r * 0.46, dir * jetLen);
      ctx.lineTo(r * 0.46, dir * jetLen);
      ctx.lineTo(r * 0.09, 0);
      ctx.closePath();
      ctx.fill();
    }

    // 2. 爱因斯坦环体积日冕辉光
    const corona = ctx.createRadialGradient(0, 0, r * 0.88, 0, 0, r * 3.15);
    corona.addColorStop(0, `rgba(176, 240, 255, ${(0.52 * pulse).toFixed(3)})`);
    corona.addColorStop(
      0.24,
      `rgba(72, 168, 255, ${(0.28 * pulse).toFixed(3)})`,
    );
    corona.addColorStop(
      0.56,
      `rgba(182, 76, 236, ${(0.14 * pulse).toFixed(3)})`,
    );
    corona.addColorStop(1, "rgba(2, 5, 16, 0)");
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 3.55, r * 2.15, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. 光线追踪感上下连续弯曲引力透镜光拱（多层柔辉 + 炽亮等离子细丝）
    const drawLensArch = (
      signY: -1 | 1,
      scaleX: number,
      scaleY: number,
      lw: number,
      a: number,
      phaseOff: number,
    ) => {
      ctx.beginPath();
      const segs = 44;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const ang = signY < 0 ? Math.PI + t * Math.PI : t * Math.PI;
        const warp =
          1 +
          0.024 * Math.sin(now * 0.001 + t * Math.PI * 4 + phaseOff) +
          0.03 * Math.pow(Math.sin(t * Math.PI), 2);
        const px = Math.cos(ang) * r * scaleX * warp;
        const py = Math.sin(ang) * r * scaleY * warp;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      const g = ctx.createLinearGradient(-r * scaleX, 0, r * scaleX, 0);
      g.addColorStop(0, `rgba(232, 250, 255, ${(a * 1.25).toFixed(3)})`);
      g.addColorStop(0.28, `rgba(92, 226, 255, ${a.toFixed(3)})`);
      g.addColorStop(0.68, `rgba(138, 118, 255, ${(a * 0.82).toFixed(3)})`);
      g.addColorStop(1, `rgba(226, 86, 206, ${(a * 0.56).toFixed(3)})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = lw;
      ctx.lineCap = "round";
      ctx.stroke();
    };

    // 上弯曲光拱（从吸积盘平滑向上翻折，宛如光被重力撕弯）
    drawLensArch(-1, 1.38, 1.18, 24, 0.16 * pulse, 0.0);
    drawLensArch(-1, 1.24, 1.12, 11, 0.32 * pulse, 0.7);
    drawLensArch(-1, 1.14, 1.07, 4.4, 0.56 * pulse, 1.4);
    drawLensArch(-1, 1.07, 1.03, 1.9, 0.92 * pulse, 2.2);
    // 下弯曲光拱
    drawLensArch(1, 1.34, 1.13, 20, 0.14 * pulse, 1.1);
    drawLensArch(1, 1.2, 1.08, 9, 0.28 * pulse, 2.0);
    drawLensArch(1, 1.11, 1.05, 3.6, 0.48 * pulse, 2.8);
    drawLensArch(1, 1.05, 1.02, 1.6, 0.8 * pulse, 3.6);
    ctx.restore();

    // 4. 22 层湍流谐波吸积盘光丝（前/后景分层 + 多普勒红蓝移）
    const drawDiskHalf = (front: boolean) => {
      ctx.save();
      ctx.globalCompositeOperation = "screen";

      const filaments = 22;
      const segs = 40;
      for (let i = 0; i < filaments; i++) {
        const f = i / (filaments - 1);
        const rx = r * (1.12 + Math.pow(f, 1.08) * 2.18);
        const ry = rx * (diskRy / diskRx) * (front ? 1.0 : 0.92);
        const shimmer =
          0.74 + 0.26 * Math.sin(now * 0.0012 + i * 0.74 + (front ? 0 : 1.7));
        const baseA =
          Math.pow(1 - f * 0.74, 1.15) * (front ? 0.34 : 0.2) * shimmer * pulse;

        ctx.beginPath();
        for (let k = 0; k <= segs; k++) {
          const t = k / segs;
          const ang = front ? t * Math.PI : Math.PI + t * Math.PI;
          const turb =
            1 +
            0.032 *
              Math.sin(ang * 3 - now * 0.0014 + i * 0.6) *
              (0.35 + f * 0.65);
          const px = Math.cos(ang) * rx * turb;
          const py = Math.sin(ang) * ry * turb;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }

        const g = ctx.createLinearGradient(-rx, 0, rx, 0);
        g.addColorStop(0, `rgba(232, 252, 255, ${(baseA * 1.4).toFixed(3)})`);
        g.addColorStop(
          0.26,
          `rgba(86, 224, 255, ${(baseA * 1.12).toFixed(3)})`,
        );
        g.addColorStop(
          0.54,
          `rgba(82, 134, 255, ${(baseA * 0.76).toFixed(3)})`,
        );
        g.addColorStop(0.8, `rgba(188, 76, 240, ${(baseA * 0.72).toFixed(3)})`);
        g.addColorStop(1, `rgba(228, 78, 190, ${(baseA * 0.44).toFixed(3)})`);

        ctx.strokeStyle = g;
        ctx.lineWidth = front ? 1.8 + (1 - f) * 5.6 : 1.4 + (1 - f) * 4.0;
        ctx.stroke();
      }

      // 相对论剪切粒子流
      for (const p of diskParticles) {
        const ang = p.angle + now * p.speed;
        const sA = Math.sin(ang);
        if (front ? sA < 0 : sA >= 0) continue;
        const rx = r * p.rMul;
        const ry = rx * (diskRy / diskRx);
        const x0 = Math.cos(ang) * rx;
        const y0 = sA * ry;
        const angTail = ang - p.streak;
        const x1 = Math.cos(angTail) * rx;
        const y1 = Math.sin(angTail) * ry;
        const doppler = 0.5 - 0.5 * Math.cos(ang);
        const rgb =
          doppler > 0.58
            ? "226, 250, 255"
            : doppler > 0.32
              ? "92, 218, 255"
              : "212, 102, 255";
        ctx.strokeStyle = `rgba(${rgb}, ${(p.alpha * (front ? 0.94 : 0.52) * pulse).toFixed(3)})`;
        ctx.lineWidth = p.size * (front ? 1.15 : 0.8);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.restore();
    };

    // 后半部吸积盘
    drawDiskHalf(false);

    // 5. 事件视界纯黑核心（极深曜石黑）
    const ehGrad = ctx.createRadialGradient(0, 0, r * 0.58, 0, 0, r);
    ehGrad.addColorStop(0, "#000104");
    ehGrad.addColorStop(0.88, "#010207");
    ehGrad.addColorStop(1, "#040b1e");
    ctx.fillStyle = ehGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 锋利非对称多普勒光子环（左侧迎面极致白青增亮）
    const pRing = ctx.createLinearGradient(-r, -r * 0.25, r, r * 0.25);
    pRing.addColorStop(0, `rgba(246, 253, 255, ${(1.0 * pulse).toFixed(3)})`);
    pRing.addColorStop(
      0.38,
      `rgba(92, 226, 255, ${(0.92 * pulse).toFixed(3)})`,
    );
    pRing.addColorStop(
      0.75,
      `rgba(156, 108, 255, ${(0.7 * pulse).toFixed(3)})`,
    );
    pRing.addColorStop(1, `rgba(222, 88, 206, ${(0.56 * pulse).toFixed(3)})`);
    ctx.strokeStyle = pRing;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // 前半部吸积盘横掠黑洞腰际
    drawDiskHalf(true);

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

    // 1. 斜向船底座体积星云与暗分子尘埃云柱
    drawVolumetricNebulaAndDust(ctx, w, h, now);

    // 2. 三层光谱闪烁深空星海
    for (const s of stars) {
      if (advance) {
        const drift = s.layer === 2 ? 0.028 : s.layer === 1 ? 0.014 : 0.005;
        s.x = (s.x + drift * dt + w) % w;
        s.y = (s.y - drift * 0.24 * dt + h) % h;
      }
      const tw = 0.45 + 0.55 * Math.sin(now * s.speed + s.phase);
      const a = s.alpha * tw;
      drawGlowSprite(
        ctx,
        getStarSprite(s.tone),
        s.x,
        s.y,
        s.r * (s.layer === 2 ? 4.8 : 3.0),
        a,
      );
      if (s.layer === 2) {
        const arm = s.r * 4.8 * (0.72 + 0.28 * tw);
        ctx.strokeStyle = `rgba(228, 246, 255, ${(a * 0.85).toFixed(3)})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(s.x - arm, s.y);
        ctx.lineTo(s.x + arm, s.y);
        ctx.moveTo(s.x, s.y - arm * 1.2);
        ctx.lineTo(s.x, s.y + arm * 1.2);
        ctx.stroke();
      }
    }

    // 3. 韦伯望远镜六芒主星
    drawHeroJwstStars(ctx, now);

    // 4. 视觉主核：右上宇宙舞台的卡冈图雅黑洞
    drawGargantua(ctx, w, h, now);

    // 5. 双错峰冰青流星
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
          resetMeteor(m, w, h, 5.2 + rand() * 4.6);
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
      grad.addColorStop(0, `rgba(248, 253, 255, ${(0.95 * fade).toFixed(3)})`);
      grad.addColorStop(
        0.28,
        `rgba(92, 225, 255, ${(0.68 * fade).toFixed(3)})`,
      );
      grad.addColorStop(1, "rgba(182, 92, 255, 0)");
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.0;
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
