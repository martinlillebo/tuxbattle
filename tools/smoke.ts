/**
 * Browser smoke test: serve the build under a sub-path, open it in the installed Chromium, fail on any page error,
 * and save screenshots of the real page: the Title screen, and (as OUT-battle.png) a Battle after pressing Enter.
 *
 * Usage: bun tools/smoke.ts [OUT.png]   (run `bun run build` first; CHROMIUM overrides the browser path)
 */
import { join } from "node:path";
import { chromium } from "playwright-core";

const SUBPATH = "/games/tuxbattle/";
const out = process.argv[2] ?? "/tmp/tuxbattle-smoke.png";
const dist = join(import.meta.dir, "..", "dist");

const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (!path.startsWith(SUBPATH)) return new Response("not found", { status: 404 });
    const file = Bun.file(join(dist, path.slice(SUBPATH.length) || "index.html"));
    return (await file.exists()) ? new Response(file) : new Response("not found", { status: 404 });
  },
});

// Muted: automated runs stay silent, but the sound code still runs.
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? "/usr/bin/chromium-browser",
  args: ["--mute-audio"],
});
const errors: string[] = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("requestfailed", (request) => errors.push(`failed to load ${request.url()}`));
  await page.goto(new URL(SUBPATH, server.url).href);
  await page.waitForTimeout(1000);
  const icon = await page.$eval('link[rel="icon"]', (link) => (link as HTMLLinkElement).href);
  for (const url of [icon, new URL("og.png", page.url()).href]) {
    const response = await page.request.get(url);
    if (!response.ok()) errors.push(`${url}: ${response.status()}`);
  }
  const size = await page.$eval("#screen", (c) => [(c as HTMLCanvasElement).width, (c as HTMLCanvasElement).height]);
  if (size[0] !== 240 || size[1] !== 160) errors.push(`canvas is ${size.join("×")}, not 240×160`);
  await page.screenshot({ path: out });
  await page.keyboard.press("Enter");
  await page.keyboard.press("m");
  await page.waitForTimeout(3000);
  await page.screenshot({ path: out.replace(/\.png$/, "-battle.png") });
} finally {
  await browser.close();
  server.stop(true);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`ok, wrote ${out}`);
