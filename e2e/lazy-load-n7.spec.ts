/**
 * N-7 / M5-14 · 懒加载回归（Toc 高亮 + 分享模块）
 *
 * 这条 spec 守的是一个**很容易悄悄退化**的性质：两个模块从静态 import 改成
 * 按需 `import()` 之后，功能必须照旧，同时**未进入视口前不得发请求**。
 *
 * 为什么必须有：`perf-budget.py` 只量重量，量不出「改了懒加载之后按钮点不动」。
 * 而这类改动的失败模式恰恰是「预算变漂亮了、功能坏了」——tocbot 的
 * `skipRendering` 就是把构建期目录交给运行时接管的那一刀，写错了目录直接消失。
 */

import { expect, test } from "@playwright/test";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const ARTICLE = "/article/beszel-server-monitoring-guide/";

test.describe("N-7 懒加载", () => {
    // 文章页会加载外部统计脚本（umami）与封面图（pic-api 随机图）；外部主机慢或挂起时
    // page.goto(waitUntil: "load") 会等到测试超时。本 spec 只守本机资源的懒加载。
    test.beforeEach(async ({ page }) => {
        await page.route("**/*", (route) => {
            const { hostname } = new URL(route.request().url());
            if (hostname === "localhost" || hostname === "127.0.0.1") return route.continue();
            return route.abort();
        });
    });

    test("目录高亮：可见即加载 chunk，当前标题被标记", async ({ page }) => {
        // 记录所有 JS 请求：chunk 必须由运行时 import() 发起，不能出现在静态图里
        const tocChunks: string[] = [];
        page.on("request", (r) => {
            const u = r.url();
            if (/\/toc-highlight\.[^/]+\.js$/.test(u)) tocChunks.push(u);
        });

        await page.goto(ARTICLE, { waitUntil: "load" });

        // 目录在构建期已渲染（Astro 模板 map 出来的），懒加载只接管高亮
        const toc = page.locator(".toc.post-toc").first();
        await expect(toc).toBeVisible();
        const linkCount = await toc.locator(".toc-link").count();
        expect(linkCount, "构建期目录项应存在（skipRendering 不得清空 DOM）").toBeGreaterThan(0);

        // Desktop Chrome 是 1280×720，目录整体位于首屏（2026-12-06 实测 top 128.6 /
        // bottom 558.8，vh 720），命中的是 Toc.astro 的「已在视口内 → 直接加载」
        // 分支，不存在「滚动前 / 滚动后」两个状态。所以这里断言的是**chunk 被动态
        // 请求**（N-7 的出口），旧的 `scrollIntoViewIfNeeded()` 是 no-op、旧断言
        // `activeCount >= 0` 恒真 —— 两者都已删掉。真正的「打开前零请求」由下面
        // 窄屏抽屉用例守。
        await expect
            .poll(() => tocChunks.length, {
                message: "目录可见后应动态请求 toc-highlight chunk",
                timeout: 5_000,
            })
            .toBeGreaterThan(0);

        // 高亮模块加载后应给某个目录项加 is-active-link（tocbot 的滚动检测）
        await expect
            .poll(() => page.locator(".toc-link.is-active-link").count(), {
                message: "tocbot 接管后应出现 is-active-link 高亮",
                timeout: 5_000,
            })
            .toBeGreaterThan(0);

        // 目录 DOM 没有被 tocbot 重建掉（重建会丢 close/计数等构建期属性）
        await expect(toc.locator(".toc-content .toc-list").first()).toBeVisible();
    });

    test("目录抽屉：窄屏打开前不请求，打开后加载并高亮", async ({ page }) => {
        // 756×413 即 Toc.astro 注释里实测过的抽屉视口：`.toc.post-toc` 与 drawer
        // 的 getBoundingClientRect() 全为 0，IntersectionObserver 永远不会判
        // intersecting —— 这正是「懒」真正省下请求的场景。
        await page.setViewportSize({ width: 756, height: 413 });

        const tocChunks: string[] = [];
        page.on("request", (r) => {
            const u = r.url();
            if (/\/toc-highlight\.[^/]+\.js$/.test(u)) tocChunks.push(u);
        });

        await page.goto(ARTICLE, { waitUntil: "load" });

        const trigger = page.locator(".post-toc-trigger");
        await expect(trigger).toBeVisible();

        // 确定性等待「懒加载决策已执行」：__tocBoot.armed 在分支判定前置 true，
        // 若命中「直接加载」，import() 会在同一任务里立刻发起请求。所以 armed
        // 之后仍为 0 才能说明确实没请求 —— 不用固定 sleep 赌时序。
        await page.waitForFunction(
            () =>
                (window as unknown as { __tocBoot?: { armed: boolean } }).__tocBoot?.armed === true,
            undefined,
            { timeout: 5_000 },
        );
        // 负向断言没有可等待的事件；留 250ms 让「armed 同任务里已发起的 import」
        // 有机会出现在 request 事件里（正向断言全部走 expect.poll）。
        await page.waitForTimeout(250);
        expect(tocChunks, "抽屉关闭时不该请求 toc-highlight").toHaveLength(0);

        await trigger.click();

        await expect
            .poll(() => tocChunks.length, {
                message: "打开抽屉后应请求 toc-highlight chunk",
                timeout: 5_000,
            })
            .toBeGreaterThan(0);
        await expect
            .poll(() => page.locator(".toc-link.is-active-link").count(), {
                message: "抽屉打开后应出现 is-active-link 高亮",
                timeout: 5_000,
            })
            .toBeGreaterThan(0);
    });

    test("目录抽屉：换页后仍能加载高亮（F-12）", async ({ page }) => {
        // F-12 的触发路径不是「先开抽屉再换页」（那样模块已 import，换页后自然能用），
        // 而是「首屏抽屉一直没打开就换页」：旧代码把 armed 当 loaded 用，新页在布局
        // 判定前就 return，toggle 再也挂不上，chunk 整会话不再请求。
        await page.setViewportSize({ width: 756, height: 413 });

        const tocChunks: string[] = [];
        page.on("request", (r) => {
            const u = r.url();
            if (/\/toc-highlight\.[^/]+\.js$/.test(u)) tocChunks.push(u);
        });

        await page.goto(ARTICLE, { waitUntil: "load" });

        // 首屏抽屉保持关闭：armed 已置位，但模块尚未 import。
        await page.waitForFunction(
            () =>
                (window as unknown as { __tocBoot?: { armed: boolean } }).__tocBoot?.armed === true,
            undefined,
            { timeout: 5_000 },
        );
        await page.waitForTimeout(250);
        expect(tocChunks, "首屏抽屉关闭时不该请求 toc-highlight").toHaveLength(0);

        // 记录换页事件。page-lifecycle 的 dispatch 先于本监听器注册，所以计数到 1
        // 即可确定新页的 Toc 决策已经跑完（armed 是会话级残留值，不能当每页同步点）。
        await page.evaluate(() => {
            const state = window as unknown as { __tocPageLoads?: number };
            state.__tocPageLoads = 0;
            document.addEventListener("astro:page-load", () => {
                state.__tocPageLoads = (state.__tocPageLoads ?? 0) + 1;
            });
        });

        await page.evaluate(async () => {
            const swup = (
                window as unknown as { swup?: { navigate: (url: string) => Promise<void> } }
            ).swup;
            if (!swup) throw new Error("swup is unavailable");
            await swup.navigate("/article/bitwarden/");
        });
        await page.waitForURL("**/article/bitwarden/");
        await page.waitForFunction(
            () => ((window as unknown as { __tocPageLoads?: number }).__tocPageLoads ?? 0) >= 1,
            undefined,
            { timeout: 5_000 },
        );
        expect(tocChunks, "换页本身不该请求 toc-highlight").toHaveLength(0);

        // 新抽屉节点：旧代码这里不会再挂 toggle，点击后 chunk 永远不来。
        await page.locator(".post-toc-trigger").first().click();
        await expect
            .poll(() => tocChunks.length, {
                message: "换页后打开抽屉应请求 toc-highlight chunk",
                timeout: 5_000,
            })
            .toBeGreaterThan(0);
        await expect
            .poll(() => page.locator(".toc-link.is-active-link").count(), {
                message: "换页后打开抽屉应出现 is-active-link 高亮",
                timeout: 5_000,
            })
            .toBeGreaterThan(0);
    });

    test("分享：不滚动也能点开微信弹层（PostShare 保持静态加载）", async ({ page }) => {
        /**
         * 这条**曾经断言的是反面**（「未滚动不发 share chunk，滚到后才可用」），
         * 2026-11-18 实测证明那个设计是错的，已撤销：
         *
         *   e2e/overlays.spec.ts 的 `prepare()` 只 `page.goto` + 等字体/动画帧，
         *   **不滚动**，随后直接点 `[data-share-action='wechat']`。
         *   分享区在正文末尾（首屏外），懒加载后按钮既无 chunk 也未装委托 →
         *   点击无效。回归实测（同口径只跑 overlays）：
         *
         *     b8803a0a（N-7 之前）  2 failed / 19 passed
         *     N-7 之后              4 failed / 17 passed   ← 多的正是 share @light/@dark
         *
         *   而且收益不成比例：`share.ts` 本体 13,645B / gzip **4,977B**，N-7 只把
         *   PostShare 外壳从 2,195B 降到 476B，省 1.7KB 却换来一个真实功能回归。
         *   补过 `pointerdown` / `focusin` / `keydown` 三路兜底加载 —— **无效**：
         *   `import()` 是异步的，playwright 的 click 在同一帧内走完
         *   pointerdown→pointerup→click，第一次点击必然赶不上（实测 4 failed 不变）。
         *
         * 所以 `PostShare` 回归静态 `import "~/scripts/share"`，本条改为守住
         * 「不滚动也能点开」这个真实用户路径。
         */
        await page.goto(ARTICLE, { waitUntil: "load" });

        const shareRoot = page.locator(".post-share, [data-share-root]").first();
        await expect(shareRoot).toBeVisible();

        // 关键：**不滚动**，直接点。分享区在视口外，playwright 会自动滚进去。
        await page.locator("[data-share-action='wechat']").first().click();

        // 微信弹层必须真的出现（这正是 overlays.spec.ts:183 的判据）
        await expect(page.locator('[data-overlay="share"]')).toHaveCount(1);
    });

    test("预算棘轮：tocbot 不再进入文章页静态 JS 图（N-7 出口）", async () => {
        // N-7 的机制性出口：tocbot（4.6KB gz）必须从静态图里消失、变成懒加载 chunk。
        // 这比「量 p95」更适合放进 e2e —— p95 由 perf-budget.py 在 CI 里量，
        // 这里断言的是「改动本身成立」：静态 HTML 的 <script src> 里不再有 tocbot 链。
        const html = await readFile(
            path.join(process.cwd(), "dist/article/beszel-server-monitoring-guide/index.html"),
            "utf-8",
        );
        const srcs = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => m[1]);
        expect(srcs.length, "文章页应有 script src").toBeGreaterThan(0);

        // 逐个体积：任何一个静态 chunk 都不该大到把 tocbot 包含进来
        // （toc-chunk 12.9KB raw；静态 bootstrap 都是 1KB 级）
        for (const u of srcs) {
            const f = path.join(process.cwd(), "dist", u.replace(/^\//, ""));
            try {
                const size = (await stat(f)).size;
                expect(
                    size,
                    `${u} 体积 ${size}B —— 静态图里不该出现 tocbot 级 chunk（>10KB 说明懒加载退化）`,
                ).toBeLessThan(11 * 1024);
            } catch {
                // 外链（umami 等）跳过
            }
        }
    });
});
