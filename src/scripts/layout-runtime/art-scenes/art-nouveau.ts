import {
  createRng,
  drawGlowSprite,
  getGlowSprite,
  type SceneRenderer,
} from "./types";

type NouveauSprite = {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  alpha: number;
  phase: number;
  freq: number;
  amp: number;
  kind: 0 | 1 | 2; // 0: glowing firefly, 1: Mucha gilded botanical petal, 2: Klimt gold mosaic tile
};

export function createArtNouveauScene(): SceneRenderer {
  let sprites: NouveauSprite[] = [];

  const resize = (w: number, h: number) => {
    const isMobile = w < 768;
    const count = isMobile ? 42 : 84;
    const rand = createRng(1899);

    sprites = Array.from({ length: count }, (_, i) => ({
      x: rand() * w,
      y: rand() * h,
      size:
        i % 5 === 0
          ? 5 + rand() * 6
          : i % 3 === 0
            ? 7 + rand() * 8
            : 2 + rand() * 2.8,
      vx: 0.1 + rand() * 0.24,
      vy: -(0.09 + rand() * 0.2),
      angle: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 0.018,
      alpha: 0.28 + rand() * 0.52,
      phase: rand() * Math.PI * 2,
      freq: 0.00075 + rand() * 0.0009,
      amp: 0.42 + rand() * 0.65,
      kind: (i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as 0 | 1 | 2,
    }));
  };

  const drawMuchaHalo = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    const cx = w * 0.5;
    const cy = Math.min(h * 0.34, 310);
    const radius = Math.min(w * 0.34, h * 0.46, 400);
    const rot = now * 0.00005;
    const pulse = 0.8 + 0.2 * Math.sin(now * 0.0007);

    ctx.save();
    ctx.translate(cx, cy);

    // 1. 穆夏标志性孔雀翠绿与克里姆特暖金光环底晕
    const aura = ctx.createRadialGradient(
      0,
      0,
      radius * 0.1,
      0,
      0,
      radius * 1.3,
    );
    aura.addColorStop(0, `rgba(232, 198, 112, ${(0.18 * pulse).toFixed(3)})`);
    aura.addColorStop(0.45, `rgba(42, 148, 108, ${(0.22 * pulse).toFixed(3)})`);
    aura.addColorStop(0.8, `rgba(22, 92, 74, ${(0.12 * pulse).toFixed(3)})`);
    aura.addColorStop(1, "rgba(7, 16, 13, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.3, 0, Math.PI * 2);
    ctx.fill();

    // 2. 缓慢旋转的穆夏同心装饰金环与莲瓣/新月纹样
    ctx.save();
    ctx.rotate(rot);
    for (const r of [1.0, 0.94, 0.78, 0.72]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(234, 200, 118, ${(r > 0.9 ? 0.44 : 0.3).toFixed(3)})`;
      ctx.lineWidth = r > 0.9 ? 1.5 : 0.95;
      ctx.stroke();
    }

    const medallions = 16;
    for (let i = 0; i < medallions; i++) {
      const a = (i / medallions) * Math.PI * 2;
      const mx = Math.cos(a) * radius * 0.86;
      const my = Math.sin(a) * radius * 0.86;
      const mPulse = 0.65 + 0.35 * Math.sin(now * 0.001 + i * 0.7);

      // 孔雀羽眼（蓝绿虹彩 + 鎏金镶边）
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(a + Math.PI * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.052, radius * 0.032, 0, 0, Math.PI * 2);
      ctx.fillStyle =
        i % 2 === 0
          ? `rgba(46, 168, 136, ${(0.28 * mPulse).toFixed(3)})`
          : `rgba(234, 196, 108, ${(0.24 * mPulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(240, 208, 126, ${(0.52 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.015, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(248, 224, 152, ${(0.65 * mPulse).toFixed(3)})`;
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 3. 反向旋转的精灵星月法阵环与四角新月徽记
    ctx.save();
    ctx.rotate(-rot * 1.6);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.12, 0, Math.PI * 2);
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = `rgba(132, 224, 180, ${(0.34 * pulse).toFixed(3)})`;
    ctx.lineWidth = 1.05;
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const sx = Math.cos(a) * radius * 1.12;
      const sy = Math.sin(a) * radius * 1.12;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a);
      // 精灵四角星辉
      ctx.fillStyle = `rgba(248, 224, 150, ${(0.78 * pulse).toFixed(3)})`;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const ka = (k / 8) * Math.PI * 2;
        const kr = k % 2 === 0 ? 11 : 3;
        const px = Math.cos(ka) * kr;
        const py = Math.sin(ka) * kr;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    ctx.restore();
  };

  const drawWhiplashRibbons = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
  ) => {
    // 两侧随风曼舞的穆夏鞭打藤蔓鎏金丝带
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const sides = [-1, 1];
    for (const side of sides) {
      for (let strand = 0; strand < 2; strand++) {
        ctx.beginPath();
        const baseX =
          side < 0 ? w * (0.06 + strand * 0.035) : w * (0.94 - strand * 0.035);
        for (let y = 0; y <= h; y += 24) {
          const wave =
            Math.sin(y * 0.0075 + now * 0.00075 + strand * 1.4) *
              (26 + strand * 12) *
              side +
            Math.cos(y * 0.0038 - now * 0.00045) * 14 * side;
          if (y === 0) ctx.moveTo(baseX + wave, y);
          else ctx.lineTo(baseX + wave, y);
        }
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "rgba(236, 202, 118, 0.04)");
        g.addColorStop(
          0.5,
          strand === 0
            ? "rgba(242, 208, 126, 0.32)"
            : "rgba(92, 198, 154, 0.24)",
        );
        g.addColorStop(1, "rgba(236, 202, 118, 0.04)");
        ctx.strokeStyle = g;
        ctx.lineWidth = strand === 0 ? 2.2 : 1.2;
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
    drawMuchaHalo(ctx, w, h, now);
    drawWhiplashRibbons(ctx, w, h, now);

    const emeraldFirefly = getGlowSprite("nouveau-firefly-emerald", [
      [0, "rgba(116, 224, 178, 1)"],
      [0.36, "rgba(116, 224, 178, 0.38)"],
      [1, "rgba(116, 224, 178, 0)"],
    ]);
    const goldFirefly = getGlowSprite("nouveau-firefly-gold", [
      [0, "rgba(246, 212, 126, 1)"],
      [0.36, "rgba(246, 212, 126, 0.38)"],
      [1, "rgba(246, 212, 126, 0)"],
    ]);

    // 8 字曲线飘浮的鎏金花瓣叶片、克里姆特金箔方片与孔雀绿萤火
    for (const p of sprites) {
      if (advance) {
        const t = now * p.freq + p.phase;
        const cx = Math.sin(t) * p.amp;
        const cy = Math.sin(t * 2) * (p.amp * 0.36);
        p.x = (p.x + (p.vx + cx * 0.48) * dt + w) % w;
        p.y = (p.y + (p.vy + cy * 0.48) * dt + h) % h;
        p.angle += p.spin * dt;
      }

      const pulse = 0.55 + 0.45 * Math.sin(now * 0.0014 + p.phase);
      const a = p.alpha * pulse;

      if (p.kind === 1) {
        // 穆夏风双弧金边花瓣/柳叶
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle + Math.sin(now * p.freq + p.phase) * 0.4);
        const len = p.size;
        const wid = len * 0.44;
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.quadraticCurveTo(0, -wid, len, 0);
        ctx.quadraticCurveTo(0, wid, -len, 0);
        ctx.closePath();
        ctx.fillStyle = `rgba(98, 196, 152, ${(a * 0.24).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(244, 212, 132, ${(a * 0.85).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
        // 中央叶脉金线
        ctx.beginPath();
        ctx.moveTo(-len * 0.72, 0);
        ctx.lineTo(len * 0.72, 0);
        ctx.strokeStyle = `rgba(248, 224, 158, ${(a * 0.55).toFixed(3)})`;
        ctx.lineWidth = 0.65;
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 2) {
        // 克里姆特标志性装饰鎏金马赛克方片（外框金线 + 内嵌翠玉点）
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        const s = p.size;
        ctx.fillStyle = `rgba(238, 200, 108, ${(a * 0.34).toFixed(3)})`;
        ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
        ctx.strokeStyle = `rgba(248, 222, 144, ${(a * 0.82).toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.strokeRect(-s * 0.5, -s * 0.5, s, s);
        ctx.fillStyle = `rgba(82, 204, 166, ${(a * 0.68).toFixed(3)})`;
        ctx.fillRect(-s * 0.18, -s * 0.18, s * 0.36, s * 0.36);
        ctx.restore();
      } else {
        // 祖母绿与鎏金萤火光球
        const radius = p.size * 5.6;
        const isEmerald = p.phase > Math.PI;
        drawGlowSprite(
          ctx,
          isEmerald ? emeraldFirefly : goldFirefly,
          p.x,
          p.y,
          radius,
          a,
        );
      }
    }
  };

  return { resize, render };
}
