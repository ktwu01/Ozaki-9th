// Dev visual iteration: NINTH_SHOTS="tumble:1,reentry:5" node scripts/shots-ninth.mjs <outdir>
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const out = process.argv[2] ?? "output/playwright/ninth/shots";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
const base = process.env.NINTH_URL ?? "http://127.0.0.1:5190";
for (const shot of (process.env.NINTH_SHOTS ?? "airlock:0").split(",")) {
  const [at, t, view] = shot.split(":");
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on("pageerror", (e) => console.log("pageerror", String(e)));
  await page.goto(`${base}/ninth.html?at=${at}&t=${t ?? 0}`);
  await page.getByRole("button", { name: "Begin descent", exact: true }).click();
  await page.waitForFunction(() => window.ninthTelemetry.state.elapsed > 0, null, { timeout: 120000 });
  for (let n = 0; n < Number(view ?? 0); n++) await page.keyboard.press("KeyV");
  await page.waitForTimeout(1500);
  const s = await page.evaluate(() => window.ninthTelemetry.state);
  const name = `${at}-${t ?? 0}${view ? "-v" + view : ""}`;
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(name, s.stage, s.altitude.toFixed(0), s.z.toFixed(0));
  await page.close();
}
await browser.close();
