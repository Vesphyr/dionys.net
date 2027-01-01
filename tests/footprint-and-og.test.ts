import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import {
  buildOgSvg,
  escapeXml,
  renderOgCard,
  sanitizeOgKey,
  wrapTextLines,
} from "../scripts/generate-og-images.mjs";
import {
  buildPostHref,
  getAlbumsForPost,
  getJourneyNeighbors,
  getStandaloneAlbumNeighbors,
} from "../src/utils/album-relations";
import { scanAlbums } from "../src/utils/album-scanner";
import {
  buildFootprintMapData,
  type FootprintLabelBox,
} from "../src/utils/footprint-map";

function boxesOverlap(a: FootprintLabelBox, b: FootprintLabelBox): boolean {
  return !(
    a.x + a.width < b.x ||
    b.x + b.width < a.x ||
    a.y + a.height < b.y ||
    b.y + b.height < a.y
  );
}

test("all 13 albums carry coords, region, migrated notes, and valid journey order", async () => {
  const albums = await scanAlbums();
  assert.equal(albums.length, 13);

  for (const album of albums) {
    assert.ok(album.region, `album ${album.id} missing region`);
    assert.ok(
      Array.isArray(album.coords) && album.coords.length === 2,
      `album ${album.id} missing coords`,
    );
    assert.ok(
      Array.isArray(album.notes) && album.notes.length > 0,
      `album ${album.id} missing migrated notes`,
    );
    assert.equal(
      album.postSlug,
      undefined,
      `album ${album.id} should no longer link to deleted post`,
    );
  }

  const yunnanStops = albums
    .filter((a) => a.journey?.id === "yunnan-sichuan-2026")
    .sort((a, b) => (a.journey?.order ?? 0) - (b.journey?.order ?? 0));
  assert.equal(yunnanStops.length, 9);
  assert.deepEqual(
    yunnanStops.map((a) => a.journey?.order),
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
  );

  const jingdezhen = albums.find((a) => a.id === "jingdezhen-trip");
  assert.ok(jingdezhen);
  assert.ok(jingdezhen.notes!.some((n) => n.includes("景德镇手工瓷业遗存")));
  assert.ok(jingdezhen.notes!.some((n) => n.includes("御窑博物馆")));
  assert.ok(jingdezhen.notes!.some((n) => n.includes("无语佛")));
  assert.ok(jingdezhen.notes!.some((n) => n.includes("老国营宇宙瓷厂")));
  assert.ok(jingdezhen.photos.every((p) => !p.description));

  assert.equal(getAlbumsForPost(albums, "trader-manual").length, 0);
  assert.equal(getAlbumsForPost(albums, "elaina").length, 0);
  assert.equal(
    buildPostHref("trader-manual", "K线"),
    "/posts/trader-manual/#K%E7%BA%BF",
  );

  const firstNav = getJourneyNeighbors(albums, yunnanStops[0]);
  assert.ok(firstNav);
  assert.equal(firstNav.index, 1);
  assert.equal(firstNav.total, 9);
  assert.equal(firstNav.prev, undefined);
  assert.equal(firstNav.next?.id, "dali-erhai");

  const yadingNav = getJourneyNeighbors(albums, yunnanStops[7]);
  assert.ok(yadingNav);
  assert.equal(yadingNav.index, 8);
  assert.equal(yadingNav.prev?.id, "shangri-la-highlights");
  assert.equal(yadingNav.next?.id, "chengdu-2026");

  const lastNav = getJourneyNeighbors(albums, yunnanStops[8]);
  assert.ok(lastNav);
  assert.equal(lastNav.prev?.id, "daocheng-yading");
  assert.equal(lastNav.next, undefined);

  const wuhan = albums.find((a) => a.id === "wuhan-2026");
  assert.ok(wuhan);
  const wuhanNav = getStandaloneAlbumNeighbors(albums, wuhan);
  assert.ok(wuhanNav);
  assert.equal(wuhanNav.index, 1);
  assert.equal(wuhanNav.total, 4);
  assert.equal(wuhanNav.prev, undefined);
  assert.ok(wuhanNav.next);
});

test("footprint map plates keep nodes separated and label boxes non-overlapping", async () => {
  const albums = await scanAlbums();
  const data = buildFootprintMapData(albums);

  assert.ok(data.journeyPlate, "expected journeyPlate");
  assert.ok(data.standalonePlate, "expected standalonePlate");
  assert.equal(data.journeyPlate.nodes.length, 9);
  assert.equal(data.standalonePlate.nodes.length, 4);
  assert.equal(data.stops.length, 13);
  assert.match(data.standalonePlate.title, /足迹$/);
  for (const ch of ["赣", "鄂", "粤"]) {
    assert.ok(
      data.standalonePlate.title.includes(ch),
      `expected ${ch} in ${data.standalonePlate.title}`,
    );
  }
  assert.ok(data.standalonePlate.locator);
  for (const box of data.standalonePlate.locator.boxes) {
    assert.ok(box.x >= data.standalonePlate.locator.frame.x - 1);
    assert.ok(
      box.x + box.width <=
        data.standalonePlate.locator.frame.x +
          data.standalonePlate.locator.frame.width +
          1,
    );
  }

  for (const plate of [data.journeyPlate, data.standalonePlate]) {
    for (const node of plate.nodes) {
      assert.ok(
        node.x >= 0 && node.x <= plate.width,
        `${node.id} x out of bounds`,
      );
      assert.ok(
        node.y >= 0 && node.y <= plate.height,
        `${node.id} y out of bounds`,
      );
    }

    for (let i = 0; i < plate.nodes.length; i++) {
      for (let j = i + 1; j < plate.nodes.length; j++) {
        const a = plate.nodes[i];
        const b = plate.nodes[j];
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        assert.ok(
          dist >= 26,
          `${plate.id}: nodes ${a.id} and ${b.id} too close (${dist.toFixed(1)}px)`,
        );
        assert.equal(
          boxesOverlap(a.labelBox, b.labelBox),
          false,
          `${plate.id}: labels overlap for ${a.id} and ${b.id}`,
        );
      }
    }
  }
});

test("OG generator helpers escape XML, wrap CJK text, and render 1200x630 PNG", async () => {
  assert.equal(escapeXml(`<a & "b" 'c'>`), "&lt;a &amp; &quot;b&quot; &#39;c&#39;&gt;");
  assert.equal(sanitizeOgKey("Posts/My_Post 01!"), "posts--my_post-01");

  const wrapped = wrapTextLines(
    "景德镇：陶阳里、陶溪川与中国陶瓷博物馆之旅记录",
    10,
    2,
  );
  assert.equal(wrapped.length, 2);
  assert.ok(wrapped[1].endsWith("…"));

  const shortWrapped = wrapTextLines("交易者手册", 10, 2);
  assert.deepEqual(shortWrapped, ["交易者手册"]);

  const svg = buildOgSvg({
    badge: "游记",
    meta: "2026-06-19 · 四川稻城",
    title: "2026毕业季滇川行 <测试>",
    description: "腾冲、大理、泸沽湖、玉龙雪山、虎跳峡、香格里拉、稻城亚丁、成都。",
    footnote: "阅读全文 · dionys.net",
    artworkMode: "proun",
  });
  assert.match(svg, /width="1200" height="630"/);
  assert.match(svg, /Zhuque Fangsong \(technical preview\)/);
  assert.match(svg, /&lt;测试&gt;/);

  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "dionys-og-"));
  const outPath = path.join(tmpDir, "test-card.png");
  try {
    await renderOgCard({ svg, composites: [], outputPath: outPath });
    const stat = await fs.promises.stat(outPath);
    assert.ok(stat.size > 10_000, `expected PNG > 10KB, got ${stat.size}`);
    const meta = await sharp(outPath).metadata();
    assert.equal(meta.format, "png");
    assert.equal(meta.width, 1200);
    assert.equal(meta.height, 630);
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true });
  }
});
