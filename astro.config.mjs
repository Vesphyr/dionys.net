import sitemap from "@astrojs/sitemap";
import svelte, { vitePreprocess } from "@astrojs/svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import rehypeComponents from "rehype-components";
import rehypeSlug from "rehype-slug";
import remarkDirective from "remark-directive";
import remarkSectionize from "remark-sectionize";
import { siteConfig } from "./src/config.ts";
import { AdmonitionComponent } from "./src/plugins/rehype-component-admonition.mjs";
import { rehypeWrapTable, rehypeTableHeaderScope, rehypeImageWidth, rehypeMediaGrid } from "./src/plugins/rehype-enhancements.mjs";
import { parseDirectiveNode } from "./src/plugins/remark-directive-rehype.js";
import { remarkContent } from "./src/plugins/remark-content.mjs";
import rehypeExternalLinks from "rehype-external-links";
import { remarkFixGithubAdmonitions } from "./src/plugins/remark-fix-github-admonitions.js";
export default defineConfig({
    site: siteConfig.siteURL,
    base: "/",
    trailingSlash: "always",
    output: "static",
    compressHTML: true,
    prefetch: {
        prefetchAll: true,
        // hover（触摸设备为 tap 开始时）才预取目标页 HTML；viewport 策略会把
        // 首屏视口内所有链接页面全部拉下来，浪费带宽并争抢首屏资源。
        defaultStrategy: "hover",
    },
    build: {
        inlineStylesheets: "auto",
        concurrency: 4,
    },
    integrations: [
        svelte({
            preprocess: vitePreprocess(),
        }),
        sitemap({
            filter: (page) => !page.endsWith("/404/") && !page.endsWith("/404.html"),
            serialize: (item) => {
                const pathname = new URL(item.url).pathname;
                if (pathname.includes("/posts/")) {
                    item.changefreq = "monthly";
                    item.priority = 0.8;
                } else if (pathname === "/") {
                    item.changefreq = "weekly";
                    item.priority = 1.0;
                } else if (pathname === "/albums/" || pathname === "/archive/") {
                    item.changefreq = "weekly";
                    item.priority = 0.7;
                } else if (pathname.startsWith("/albums/")) {
                    item.changefreq = "monthly";
                    item.priority = 0.7;
                } else if (pathname === "/about/") {
                    item.changefreq = "monthly";
                    item.priority = 0.6;
                }
                return item;
            },
        }),
    ],
    markdown: {
        shikiConfig: {
            themes: {
                light: "github-light",
                dark: "github-dark",
            },
            defaultColor: false,
        },
        remarkPlugins: [
            remarkContent,
            remarkFixGithubAdmonitions,
            remarkDirective,
            remarkSectionize,
            parseDirectiveNode,
        ],
        rehypePlugins: [
            [
                rehypeExternalLinks,
                {
                    target: "_blank",
                    rel: ["nofollow", "noopener", "noreferrer"],
                },
            ],
            rehypeSlug,
            rehypeWrapTable,
            rehypeTableHeaderScope,
            rehypeImageWidth,
            rehypeMediaGrid,
            [
                rehypeComponents,
                {
                    components: {
                        note: (x, y) => AdmonitionComponent(x, y, "note"),
                        tip: (x, y) => AdmonitionComponent(x, y, "tip"),
                        important: (x, y) => AdmonitionComponent(x, y, "important"),
                        caution: (x, y) => AdmonitionComponent(x, y, "caution"),
                        warning: (x, y) => AdmonitionComponent(x, y, "warning"),
                    },
                },
            ],
        ],
    },
    vite: {
        plugins: [tailwindcss()],
        esbuild: {
            keepNames: false,
            drop: process.env.NODE_ENV === "production"
                ? ["console", "debugger"]
                : [],
        },
        build: {
            assetsInlineLimit: 4096,
            cssCodeSplit: true,
            minify: "esbuild",
            chunkSizeWarningLimit: 500,
            rollupOptions: {
                output: {
                    manualChunks(id) {
                        if (id.includes("fancybox-custom")) {
                            return "vendor-fancybox";
                        }
                        if (id.includes("node_modules")) {
                            if (id.includes("svelte"))
                                return "vendor-svelte";
                            if (id.includes("fancyapps"))
                                return "vendor-fancybox";
                        }
                    },
                    entryFileNames: "assets/[name].[hash].js",
                    chunkFileNames: "assets/[name].[hash].js",
                    assetFileNames: "assets/[name].[hash][extname]",
                },
                onwarn(warning, warn) {
                    if (warning.message.includes("is dynamically imported by") &&
                        warning.message.includes("but also statically imported by")) {
                        return;
                    }
                    warn(warning);
                },
            },
        },
        optimizeDeps: {
            include: ["@fancyapps/ui", "svelte"],
        },
    },
});
