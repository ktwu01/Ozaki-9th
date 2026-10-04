import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const requests = [];
page.on("request", (r) => requests.push(r.url()));
await mkdir("output/playwright/ninth", { recursive: true });
await page.goto(
  `${process.env.NINTH_URL ?? "http://127.0.0.1:5174"}/ninth.html`,
);
await page.getByRole("button", { name: "Start", exact: true }).click();
await page.getByRole("button", { name: "Skip intro", exact: true }).click();
await page.getByRole("button", { name: "Enter the airlock", exact: true }).click();
await page.waitForFunction(
  () => window.ninthTelemetry.state.elapsed > 0,
  null,
  { timeout: 120000 },
);
await page.waitForTimeout(5500);
await page.screenshot({ path: "output/playwright/ninth/airlock-earth.png" });
await page.keyboard.press("Escape");
if (!(await page.getByRole("button", { name: "Resume" }).isVisible()))
  throw Error("pause menu missing");
const before = await page.evaluate(() => window.ninthTelemetry.state.elapsed);
await page.waitForTimeout(300);
const after = await page.evaluate(() => window.ninthTelemetry.state.elapsed);
if (before !== after) throw Error("paused simulation advanced");
await page.getByRole("button", { name: "Resume" }).click();
await page.keyboard.press("Space");
await page.waitForTimeout(300);
if ((await page.evaluate(() => window.ninthTelemetry.state.stage)) !== "tumble")
  throw Error("Space did not leave airlock");
await page.screenshot({ path: "output/playwright/ninth/tumble.png" });
const baseline = await page.evaluate(() => window.ninthTelemetry);
const restarts = [];
for (let n = 0; n < 5; n++) {
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await page.waitForTimeout(200);
  const state = await page.evaluate(() => window.ninthTelemetry);
  restarts.push(state);
  if (
    state.meshCount !== baseline.meshCount ||
    state.textureCount !== baseline.textureCount
  )
    throw Error("Restart grew scene resources");
}
await page.keyboard.press("Escape");
await page.getByLabel("Low camera motion").check();
await page.getByLabel("Subtitles").uncheck();
await page.getByLabel("Quality").selectOption("low");
await page.getByLabel("Volume").fill("0");
await page.getByRole("button", { name: "Resume" }).click();
const recovery = await browser.newPage();
let missing = true;
await recovery.route("**/textures/earth-surface.jpg", (route) =>
  missing ? route.abort() : route.continue(),
);
await recovery.goto(
  `${process.env.NINTH_URL ?? "http://127.0.0.1:5174"}/ninth.html`,
);
await recovery.getByRole("button", { name: "Start", exact: true }).click();
await recovery.getByRole("button", { name: "Skip intro", exact: true }).click();
await recovery
  .getByRole("button", { name: "Enter the airlock", exact: true })
  .click();
await recovery
  .getByText("Could not load the flight.", { exact: true })
  .waitFor();
missing = false;
await recovery.getByRole("button", { name: "Retry", exact: true }).click();
await recovery.getByRole("button", { name: "Start", exact: true }).click();
await recovery.getByRole("button", { name: "Skip intro", exact: true }).click();
await recovery
  .getByRole("button", { name: "Enter the airlock", exact: true })
  .click();
await recovery.waitForFunction(() => window.ninthTelemetry.state.elapsed > 0);
await recovery.close();
await writeFile(
  "output/playwright/ninth/smoke.json",
  JSON.stringify(
    {
      errors,
      restarts,
      missingAssetRecovery: true,
      cityRequests: requests.filter((u) => u.includes("/city/")),
      telemetry: await page.evaluate(() => window.ninthTelemetry),
    },
    null,
    2,
  ),
);
await browser.close();
if (errors.length) throw Error(errors.join("\n"));
console.log(
  "Browser launch, airlock, pause/resume and keyboard departure passed.",
);
