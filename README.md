# Dionys

Dionys 的自留地：资产拆解、路上见闻，还有纯粹因为喜欢而写下的东西。

🔗 https://dionys.net

## 技术栈

- [Astro 6](https://astro.build/) + Svelte 5 + Tailwind CSS 4
- Cloudflare Pages（含 Pages Functions 音频 Range 流与播放列表接口）
- 朱雀仿宋 + Crimson Pro 子集化排版、构成主义硬边视觉与 Canvas 几何场景

## 本地开发

```bash
pnpm install
pnpm dev
```

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm run verify` | 运行单元测试、文章元数据校验、`tsc`、`astro check` 与 Prettier 检查 |
| `pnpm run build` | 生成缩略图、`astro build --force`、增强站点地图、字体子集化、CSS 优化与严格 CSP 哈希注入 |
| `pnpm run verify:e2e` | 对 `dist/` 执行 Playwright 端到端巡检（路由、链接、字体、CSP、交互、无控制台错误） |
| `pnpm run format` | 使用 Prettier 格式化 `src/` |

## 构建缓存与字体说明

- `scripts/generate-image-thumbs.mjs` 会为 `public/assets/posts/` 下大于 900px 的图片生成 `480w`/`640w`/`840w` AVIF 与 `.thumb.webp` 缩略图，并通过 `.cache/image-thumbs-manifest.json` 的 SHA-1 清单跳过未变更源图。
- CI 中会安装 `fonttools` 与 `brotli` 以生成页面级/共享字体切片及 Crimson Pro 静态子集；本地未安装时会自动跳过子集化并回退至仓库内的基础字体文件。
- 严格 CSP 由 `scripts/csp-script-hashes.mjs` 在构建末期根据 `dist/` 内实际内联 `<script>`/`<style>` 计算 SHA-256 哈希写入 `dist/_headers`。

## 部署

推送到 `main` 分支后，GitHub Actions 会自动执行 `verify`、`build`、`verify:e2e` 并通过 Wrangler 部署到 Cloudflare Pages（项目 `dionys-blog`）；Pull Request 仅执行校验与构建验证，不触发部署。

## 许可

- 源代码在 `package.json` 中标注为 Apache-2.0 许可（仓库当前未附独立 `LICENSE` 文件）。
- 文章、摄影与个人内容 © Dionys，保留所有权利。
