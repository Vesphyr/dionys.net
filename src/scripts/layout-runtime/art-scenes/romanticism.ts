import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type StormStar = {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
};

type StormParticle = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
  phase: number;
  kind: 0 | 1 | 2; // 0: windswept rain streak, 1: golden spray spark, 2: sea-foam bokeh
};

type CloudPuff = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  vx: number;
  alpha: number;
  warm: boolean;
};

type GlintBar = {
  depth: number; // 0..1 from horizon to bottom
  spread: number; // -1..1 offset around sun-path center
  width: number;
  phase: number;
  speed: number;
};

export function createRomanticismScene(): SceneRenderer {
  let stars: StormStar[] = [];
  let constellationEdges: Array<[number, number]> = [];
  let particles: StormParticle[] = [];
  let clouds: CloudPuff[] = [];
  let glints: GlintBar[] = [];

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const rand = createRng(1824);

    stars = Array.from({ length: isMobile ? 34 : 68 }, () => ({
      x: rand() * w,
      y: rand() * h * 0.42,
      r: 0.6 + rand() * 1.4,
      phase: rand() * Math.PI * 2,
      speed: 0.0012 + rand() * 0.0022,
    }));

    constellationEdges = [];
    const starLimit = Math.min(stars.length, 26);
    for (let i = 0; i < starLimit; i++) {
      for (let j = i + 1; j < starLimit; j++) {
        const dx = stars[i].x - stars[j].x;
        const dy = stars[i].y - stars[j].y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 2200 && d2 < 24000) {
          constellationEdges.push([i, j]);
        }
      }
    }

    clouds = Array.from({ length: isMobile ? 8 : 16 }, (_, i) => ({
      x: rand() * w,
      y: h * (0.1 + rand() * 0.38),
      rx: w * (0.15 + rand() * 0.22),
      ry: h * (0.055 + rand() * 0.085),
      vx: 0.14 + rand() * 0.24,
      alpha: 0.09 + rand() * 0.11,
      warm: i % 3 === 0,
    }));

    particles = Array.from({ length: isMobile ? 52 : 105 }, (_, i) => {
      const kind = (i % 9 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as 0 | 1 | 2;
      return {
        x: rand() * w,
        y: kind === 2 ? h * (0.58 + rand() * 0.38) : rand() * h,
        r: kind === 2 ? 18 + rand() * 26 : 0.9 + rand() * 1.9,
        vx: kind === 2 ? 0.22 + rand() * 0.3 : 1.35 + rand() * 2.2,
        vy: kind === 2 ? -(0.08 + rand() * 0.14) : 0.32 + rand() * 0.58,
        len: 20 + rand() * 34,
        alpha: kind === 2 ? 0.065 + rand() * 0.06 : 0.2 + rand() * 0.44,
        phase: rand() * Math.PI * 2,
        kind,
      };
    });

    glints = Array.from({ length: isMobile ? 28 : 48 }, () => {
      const depth = 0.03 + rand() * 0.94;
      return {
        depth,
        spread: (rand() - 0.5) * 2,
        width: 14 + depth * 92 * (0.5 + rand() * 0.7),
        phase: rand() * Math.PI * 2,
        speed: 0.0014 + rand() * 0.0024,
      };
    });
  };

  const drawSkyAndTurnerRays = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    dt: number,
    advance: boolean,
    hz: number,
    hx: number,
  ) => {
    // 1. 高空星辰与星座连线
    for (const s of stars) {
      const tw = 0.38 + 0.62 * Math.sin(now * s.speed + s.phase);
      ctx.fillStyle = `rgba(232, 240, 252, ${(0.64 * tw).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (constellationEdges.length > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(182, 214, 250, 0.16)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      for (const [i, j] of constellationEdges) {
        ctx.moveTo(stars[i].x, stars[i].y);
        ctx.lineTo(stars[j].x, stars[j].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 2. 左上风暴夜空秘法弯月与潮汐星环
    const moonX = w * 0.15;
    const moonY = h * 0.17;
    const moonR = Math.min(w, h) * 0.044;
    const moonBreath = 0.8 + 0.2 * Math.sin(now * 0.00058);
    ctx.save();
    ctx.translate(moonX, moonY);
    const moonAura = ctx.createRadialGradient(
      0,
      0,
      moonR * 0.2,
      0,
      0,
      moonR * 4.5,
    );
    moonAura.addColorStop(
      0,
      `rgba(255, 234, 188, ${(0.3 * moonBreath).toFixed(3)})`,
    );
    moonAura.addColorStop(
      0.42,
      `rgba(148, 198, 248, ${(0.14 * moonBreath).toFixed(3)})`,
    );
    moonAura.addColorStop(1, "rgba(12, 20, 34, 0)");
    ctx.fillStyle = moonAura;
    ctx.beginPath();
    ctx.arc(0, 0, moonR * 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(now * 0.000085);
    ctx.setLineDash([4, 7]);
    ctx.strokeStyle = `rgba(246, 214, 152, ${(0.38 * moonBreath).toFixed(3)})`;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.arc(0, 0, moonR * 2.02, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(176, 214, 250, ${(0.28 * moonBreath).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, moonR * 1.56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = `rgba(255, 244, 212, ${(0.92 * moonBreath).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, moonR, 0.35, Math.PI * 1.65, false);
    ctx.quadraticCurveTo(
      -moonR * 0.22,
      0,
      Math.cos(0.35) * moonR,
      Math.sin(0.35) * moonR,
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 3. 锚定在海平线（hz）上的透纳式破云日冕与 16 道向上放射光束
    const sunBreath = 0.86 + 0.14 * Math.sin(now * 0.00052);
    const maxRay = Math.hypot(w, hz) * 1.08;
    const pivot = Math.sin(now * 0.00022) * 0.04;

    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // 无硬边日冕柔光（自然漫射过海平线，消除生硬水平截断）
    const corona = ctx.createRadialGradient(
      hx,
      hz,
      0,
      hx,
      hz,
      Math.max(w, h) * 0.56,
    );
    corona.addColorStop(
      0,
      `rgba(255, 232, 174, ${(0.42 * sunBreath).toFixed(3)})`,
    );
    corona.addColorStop(
      0.18,
      `rgba(246, 168, 96, ${(0.25 * sunBreath).toFixed(3)})`,
    );
    corona.addColorStop(
      0.46,
      `rgba(176, 98, 108, ${(0.12 * sunBreath).toFixed(3)})`,
    );
    corona.addColorStop(
      0.74,
      `rgba(68, 88, 148, ${(0.06 * sunBreath).toFixed(3)})`,
    );
    corona.addColorStop(1, "rgba(10, 18, 34, 0)");
    ctx.fillStyle = corona;
    ctx.fillRect(0, 0, w, h);

    // 仅向上裁切 16 道宽窄交替破云神光
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, hz + 2);
    ctx.clip();

    // 16 道宽窄交替破云神光，严格从海平线向上扇形绽放
    const rayCount = 16;
    for (let i = 0; i < rayCount; i++) {
      const ang =
        -Math.PI + 0.16 + (i / (rayCount - 1)) * (Math.PI - 0.32) + pivot;
      const spread = i % 2 === 0 ? 0.042 : 0.018;
      const pulse = 0.58 + 0.42 * Math.sin(now * 0.00078 + i * 0.74);
      const a = (i % 2 === 0 ? 0.14 : 0.09) * pulse * sunBreath;

      const grad = ctx.createLinearGradient(
        hx,
        hz,
        hx + Math.cos(ang) * maxRay * 0.85,
        hz + Math.sin(ang) * maxRay * 0.85,
      );
      grad.addColorStop(0, `rgba(255, 224, 152, ${a.toFixed(4)})`);
      grad.addColorStop(0.45, `rgba(238, 162, 92, ${(a * 0.38).toFixed(4)})`);
      grad.addColorStop(1, "rgba(148, 178, 228, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(hx, hz);
      ctx.lineTo(
        hx + Math.cos(ang - spread) * maxRay,
        hz + Math.sin(ang - spread) * maxRay,
      );
      ctx.lineTo(
        hx + Math.cos(ang + spread) * maxRay,
        hz + Math.sin(ang + spread) * maxRay,
      );
      ctx.closePath();
      ctx.fill();
    }

    // 远空极柔和的云层青蓝微雷（约 11.5s 周期）
    const flashCycle = (now * 0.000086) % 1;
    const thunder =
      flashCycle > 0.945
        ? Math.sin(((flashCycle - 0.945) / 0.055) * Math.PI) * 0.13
        : 0;
    if (thunder > 0.005) {
      const thGrad = ctx.createRadialGradient(
        w * 0.78,
        h * 0.18,
        0,
        w * 0.78,
        h * 0.18,
        w * 0.44,
      );
      thGrad.addColorStop(0, `rgba(176, 214, 255, ${thunder.toFixed(4)})`);
      thGrad.addColorStop(1, "rgba(176, 214, 255, 0)");
      ctx.fillStyle = thGrad;
      ctx.fillRect(0, 0, w, hz);
    }

    ctx.restore(); // end ray upward clip
    ctx.restore(); // end screen blend

    // 4. 体积风暴云团漂移
    const warmCloud = getGlowSprite(
      "roma-cloud-warm",
      [
        [0, "rgba(246, 178, 108, 0.95)"],
        [0.58, "rgba(136, 88, 98, 0.44)"],
        [1, "rgba(16, 26, 42, 0)"],
      ],
      128,
    );
    const coolCloud = getGlowSprite(
      "roma-cloud-cool",
      [
        [0, "rgba(44, 68, 102, 0.95)"],
        [0.64, "rgba(20, 34, 56, 0.48)"],
        [1, "rgba(10, 18, 30, 0)"],
      ],
      128,
    );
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
        c.warm ? warmCloud : coolCloud,
        0,
        0,
        c.rx,
        c.warm ? c.alpha * 1.15 : c.alpha * 1.4,
      );
      ctx.restore();
    }

    // 5. 四层镶金底边的流涌风暴云带
    const cloudBands = [
      { y: h * 0.14, amp: 20, freq: 0.0028, speed: 0.00018, rim: 0.16 },
      { y: h * 0.27, amp: 26, freq: 0.0022, speed: 0.00024, rim: 0.2 },
      { y: h * 0.4, amp: 22, freq: 0.0026, speed: 0.0003, rim: 0.24 },
      { y: h * 0.52, amp: 16, freq: 0.0032, speed: 0.00036, rim: 0.3 },
    ];
    const step = Math.max(36, Math.round(w / 32));
    for (let idx = 0; idx < cloudBands.length; idx++) {
      const b = cloudBands[idx];
      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const y =
          b.y +
          Math.sin(x * b.freq + now * b.speed + idx * 1.3) * b.amp +
          Math.cos(x * b.freq * 0.55 - now * b.speed * 0.65) * (b.amp * 0.42);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(248, 204, 138, ${b.rim})`;
      ctx.lineWidth = idx === 3 ? 1.4 : 0.95;
      ctx.stroke();
    }
  };

  const drawStormSea = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    hz: number,
    hx: number,
  ) => {
    // 深群青风暴海面基调
    const seaGrad = ctx.createLinearGradient(0, hz, 0, h);
    seaGrad.addColorStop(0, "rgba(22, 42, 72, 0.72)");
    seaGrad.addColorStop(0.35, "rgba(12, 26, 48, 0.84)");
    seaGrad.addColorStop(1, "rgba(5, 10, 20, 0.94)");
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, hz, w, h - hz);

    // 锋利的海平线暮光亮刃
    const hzGlow = ctx.createLinearGradient(0, hz, w, hz);
    hzGlow.addColorStop(0, "rgba(162, 204, 246, 0.14)");
    hzGlow.addColorStop(0.54, "rgba(255, 224, 158, 0.76)");
    hzGlow.addColorStop(1, "rgba(162, 204, 246, 0.14)");
    ctx.strokeStyle = hzGlow;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, hz);
    ctx.lineTo(w, hz);
    ctx.stroke();

    // 五层透视风暴涌浪（由远及近幅度渐增，浪脊带月蓝或金珀反光）
    const waves = [
      {
        d: 0.08,
        amp: 5,
        freq: 0.0052,
        speed: 0.0005,
        fill: "34, 62, 98",
        fa: 0.34,
        rim: "252, 212, 146",
        ra: 0.42,
      },
      {
        d: 0.24,
        amp: 9,
        freq: 0.0042,
        speed: 0.00066,
        fill: "24, 46, 78",
        fa: 0.44,
        rim: "178, 214, 250",
        ra: 0.3,
      },
      {
        d: 0.44,
        amp: 14,
        freq: 0.0034,
        speed: 0.00084,
        fill: "16, 34, 60",
        fa: 0.56,
        rim: "242, 198, 134",
        ra: 0.24,
      },
      {
        d: 0.67,
        amp: 19,
        freq: 0.0028,
        speed: 0.001,
        fill: "11, 22, 42",
        fa: 0.68,
        rim: "136, 184, 232",
        ra: 0.2,
      },
      {
        d: 0.87,
        amp: 24,
        freq: 0.0024,
        speed: 0.00118,
        fill: "7, 14, 28",
        fa: 0.82,
        rim: "96, 144, 196",
        ra: 0.16,
      },
    ];
    const step = Math.max(32, Math.round(w / 34));
    for (let i = 0; i < waves.length; i++) {
      const wv = waves[i];
      const baseY = hz + (h - hz) * wv.d;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + step; x += step) {
        const y =
          baseY +
          Math.sin(x * wv.freq + now * wv.speed + i * 1.9) * wv.amp +
          Math.cos(x * wv.freq * 0.56 - now * wv.speed * 0.7) * (wv.amp * 0.42);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = `rgba(${wv.fill}, ${wv.fa})`;
      ctx.fill();

      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const y =
          baseY +
          Math.sin(x * wv.freq + now * wv.speed + i * 1.9) * wv.amp +
          Math.cos(x * wv.freq * 0.56 - now * wv.speed * 0.7) * (wv.amp * 0.42);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${wv.rim}, ${wv.ra})`;
      ctx.lineWidth = i < 2 ? 1.25 : 1.0;
      ctx.stroke();
    }

    // 透纳金辉海面光路（无硬边羽化椭圆光晕 + 液态碎金波光）
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const seaH = h - hz;
    ctx.save();
    ctx.translate(hx, hz + seaH * 0.24);
    ctx.scale(1.65, 1.0);
    const pathGrad = ctx.createRadialGradient(
      0,
      -seaH * 0.14,
      0,
      0,
      seaH * 0.12,
      seaH * 0.72,
    );
    pathGrad.addColorStop(0, "rgba(255, 224, 152, 0.26)");
    pathGrad.addColorStop(0.45, "rgba(232, 168, 94, 0.1)");
    pathGrad.addColorStop(1, "rgba(232, 168, 94, 0)");
    ctx.fillStyle = pathGrad;
    ctx.beginPath();
    ctx.arc(0, seaH * 0.12, seaH * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (const g of glints) {
      const gy = hz + (h - hz) * g.depth;
      const maxSpread = w * (0.04 + g.depth * 0.22);
      const gx =
        hx +
        g.spread * maxSpread +
        Math.sin(now * g.speed * 0.6 + g.phase) * 14 * g.depth;
      const shimmer =
        0.25 +
        0.75 * Math.pow(0.5 + 0.5 * Math.sin(now * g.speed + g.phase), 2);
      const a = shimmer * (0.72 - g.depth * 0.34);
      const half = g.width * 0.5 * (0.8 + 0.25 * shimmer);
      const lg = ctx.createLinearGradient(gx - half, gy, gx + half, gy);
      lg.addColorStop(0, "rgba(255, 222, 152, 0)");
      lg.addColorStop(0.5, `rgba(255, 234, 182, ${a.toFixed(3)})`);
      lg.addColorStop(1, "rgba(255, 222, 152, 0)");
      ctx.strokeStyle = lg;
      ctx.lineWidth = 1.2 + g.depth * 2.1;
      ctx.beginPath();
      ctx.moveTo(gx - half, gy);
      ctx.lineTo(gx + half, gy);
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
    const hz = h * 0.64;
    const hx = w * (0.54 + 0.025 * Math.sin(now * 0.0002));

    drawSkyAndTurnerRays(ctx, w, h, now, dt, advance, hz, hx);
    drawStormSea(ctx, w, h, now, hz, hx);

    // 斜掠海风微雨丝、金珀水雾星火与海沫散景
    const sparkSprite = getGlowSprite("roma-spray-spark", [
      [0, "rgba(255, 214, 146, 1)"],
      [0.4, "rgba(232, 162, 92, 0.34)"],
      [1, "rgba(232, 162, 92, 0)"],
    ]);
    const mistSprite = getGlowSprite(
      "roma-sea-mist",
      [
        [0, "rgba(186, 220, 252, 0.9)"],
        [0.5, "rgba(116, 162, 214, 0.32)"],
        [1, "rgba(14, 24, 42, 0)"],
      ],
      96,
    );

    const gust = 1 + 0.36 * Math.sin(now * 0.00055);
    ctx.lineCap = "round";
    for (const p of particles) {
      if (advance) {
        p.x = (p.x + p.vx * gust * dt + w) % w;
        p.y = (p.y + p.vy * dt + h) % h;
        if (p.kind === 2 && p.y < hz - 30) p.y = h + 20;
      }

      const pulse = 0.56 + 0.44 * Math.sin(now * 0.0014 + p.phase);
      const a = p.alpha * pulse;

      if (p.kind === 0) {
        const tx = p.x - p.vx * p.len * 0.7;
        const ty = p.y - p.vy * p.len * 0.7;
        const mx = (p.x + tx) * 0.5;
        const my = (p.y + ty) * 0.5;
        ctx.lineWidth = 1.05;
        ctx.strokeStyle = `rgba(198, 224, 252, ${(a * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(mx, my);
        ctx.stroke();

        ctx.strokeStyle = `rgba(198, 224, 252, ${(a * 0.3).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      } else if (p.kind === 1) {
        drawGlowSprite(ctx, sparkSprite, p.x, p.y, p.r * 5.2, a);
      } else {
        drawGlowSprite(ctx, mistSprite, p.x, p.y, p.r, a);
      }
    }
  };

  return { resize, render };
}
