import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
// NINTH_GPU=1 uses the hardware GPU; default headless falls back to SwiftShader.
const browser = await chromium.launch({
  headless: true,
  args: process.env.NINTH_GPU
    ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
    : [],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [],
  record = [],
  frames = [];
page.on("pageerror", (e) => errors.push(String(e)));
await mkdir("output/playwright/ninth", { recursive: true });
await page.goto(
  `${process.env.NINTH_URL ?? "http://127.0.0.1:5174"}/ninth.html`,
);
await page.getByRole("button", { name: "Begin descent", exact: true }).click();
await page.waitForFunction(
  () => window.ninthTelemetry.state.elapsed > 0,
  null,
  { timeout: 120000 },
);
let held = new Set(),
  failed = false,
  previous = "",
  started = Date.now();
const captured = new Set();
async function controls(next) {
  const target = new Set(next);
  for (const key of held) if (!target.has(key)) await page.keyboard.up(key);
  for (const key of target) if (!held.has(key)) await page.keyboard.down(key);
  held = target;
}
while (Date.now() - started < 600000) {
  const t = await page.evaluate(() => window.ninthTelemetry),
    s = t.state;
  frames.push({ elapsed: s.elapsed, fps: t.fps, stage: s.stage });
  if (s.stage !== previous) {
    console.log(s.stage, s.elapsed.toFixed(1));
    previous = s.stage;
    record.push({ wallTime: Date.now() - started, state: s });
  }
  const names = {
    airlock: "airlock-earth",
    tumble: "tumble",
    reentry: "plasma",
    skip: "skip",
    cloud: "cloud-reveal",
    wingsuit: "wingsuit-icewall",
    ski: "snow-touchdown",
    ending: "ending",
  };
  const name = names[s.stage];
  if (name && !captured.has(name)) {
    await page.screenshot({ path: `output/playwright/ninth/${name}.png` });
    captured.add(name);
  }
  if (s.stage === "failed") throw Error(`Assisted route failed: ${s.reason}`);
  if (s.stage === "ending") {
    await controls([]);
    break;
  }
  const input = s.stage === "airlock" ? ["Space"] : [];
  if (input.join() !== [...held].join())
    record.push({ elapsed: s.elapsed, stage: s.stage, keys: input });
  await controls(input);
  await page.waitForTimeout(100);
}
const performance = await page.evaluate(() => window.ninthPerformance);
const sorted = performance.samples
  .map((s) => s.milliseconds)
  .sort((a, b) => a - b);
const percentile = (p) =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
await writeFile(
  "output/playwright/ninth/performance.json",
  JSON.stringify(
    {
      ...performance,
      summary: {
        p95: percentile(0.95),
        p99: percentile(0.99),
        max: Math.max(...sorted),
        maxDrawCalls: Math.max(...performance.samples.map((s) => s.drawCalls)),
        maxTriangles: Math.max(...performance.samples.map((s) => s.triangles)),
      },
    },
    null,
    2,
  ),
);
const final = await page.evaluate(() => window.ninthTelemetry);
await writeFile(
  "output/playwright/ninth/input-runs.json",
  JSON.stringify(
    { failedAttempt: failed, errors, final, record, frames },
    null,
    2,
  ),
);
await browser.close();
if (final.state.stage !== "ending" || errors.length)
  throw Error("Route acceptance failed");
console.log("Single-jump assisted full-route success passed.");
