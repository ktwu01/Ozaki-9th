import {
  Engine,
  Scene,
  FreeCamera,
  Vector3,
  Color4,
  HemisphericLight,
  DirectionalLight,
  SceneInstrumentation,
} from "@babylonjs/core";
import { Environment } from "./environment";
import { enter, Run, velocity } from "./simulation";
import opening from "./opening.html?raw";
import credits from "./credits.html?raw";
import { Prologue } from "./prologue";
import "./style.css";
import "./opening.css";
import { NinthAudio } from "./audio";
import { ViewPrompt } from "./view-prompt";
import { isLocal, valleyCeiling } from "./flight-camera";
const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
const engine = new Engine(canvas, true);
// Terrain reaches the horizon; reversed depth keeps near skis stable.
engine.useReverseDepthBuffer = true;
const scene = new Scene(engine);
scene.clearColor = new Color4(0.005, 0.009, 0.018, 1);
const camera = new FreeCamera("helmet", new Vector3(0, 0, -8), scene);
camera.minZ = 0.1;
camera.maxZ = 150000;
camera.fov = 1.15;
new HemisphericLight("sky", new Vector3(0, 1, 0), scene).intensity = 0.65;
const sun = new DirectionalLight("sun", new Vector3(-0.5, -0.8, 0.4), scene);
sun.intensity = 1.3;
const environment = new Environment(scene, camera);
if (import.meta.env.DEV) Object.assign(window, { ninthScene: scene });
const instrumentation = new SceneInstrumentation(scene);
const frameSamples: {
  stage: string;
  milliseconds: number;
  drawCalls: number;
  triangles: number;
}[] = [];
Object.defineProperty(window, "ninthPerformance", {
  get: () => ({
    browser: navigator.userAgent,
    graphics: engine.getGlInfo(),
    samples: structuredClone(frameSamples),
  }),
});
const run = new Run(),
  keys = new Set<string>();
let started = false,
  paused = false,
  lowShake = false,
  subtitles = true,
  volume = 0.35,
  quality = "standard";
Object.defineProperty(window, "ninthTelemetry", {
  get: () => ({
    state: structuredClone(run.state),
    paused,
    meshCount: scene.meshes.length,
    textureCount: scene.textures.length,
    fps: engine.getFps(),
  }),
});
// Dev-only: ?at=wingsuit&t=8 skips ahead for visual iteration.
function fastForward() {
  const params = new URLSearchParams(location.search),
    target = params.get("at"),
    extra = Number(params.get("t") ?? 0);
  if (!target) return;
  const idle = { pitch: 0, bank: 0, brake: false };
  for (let n = 0; n < 200000 && run.state.stage !== target; n++)
    run.update({ ...idle, brake: run.state.stage === "airlock" }, 1 / 120);
  for (let n = 0; n < extra * 120; n++) run.update(idle, 1 / 120);
}
let jumpRequested = false;
const jump = document.querySelector<HTMLButtonElement>("#jump")!;
jump.addEventListener("click", () => {
  jumpRequested = true;
  canvas.focus();
});
let lookX = 0,
  lookY = 0,
  targetLookX = 0,
  targetLookY = 0;
const sound = new NinthAudio();
const hud = document.querySelector<HTMLDivElement>("#hud")!,
  caption = document.querySelector<HTMLDivElement>("#caption")!,
  overlay = document.querySelector<HTMLDivElement>("#overlay")!;

let prologue: Prologue | undefined;
let savedCreditPosition: { marginTop: string; scrollTop: number } | undefined;
const viewPrompt = new ViewPrompt();
const viewNotice = document.querySelector<HTMLElement>("#view-notice")!;

function menu(settings = false) {
  const roll = overlay.querySelector<HTMLElement>(".credits-roll");
  if (roll?.dataset.manual) {
    savedCreditPosition = {
      marginTop: roll.style.marginTop,
      scrollTop: roll.parentElement!.scrollTop,
    };
  }
  delete overlay.dataset.card;
  prologue = undefined;
  overlay.innerHTML = `<div><h1>THE NINTH</h1><p>W / S · Pitch down / pull up<br>A / D · Bank left / right<br>Space · Jump / steady / brake<br>V · Change view (helmet, chase, far)<br>Mouse · Look around · Scroll · Zoom · Esc · Pause</p><label><input id="shake" type="checkbox" ${lowShake ? "checked" : ""}> Low camera motion</label><label><input id="subs" type="checkbox" ${subtitles ? "checked" : ""}> Subtitles</label><label>Quality <select id="quality"><option value="standard">Standard</option><option value="low">Low</option></select></label><label>Volume <input id="volume" type="range" min="0" max="1" step=".05" value="${volume}"></label><button id="play">${started ? "Resume" : "▶"}</button>${started ? '<button id="restart">Restart</button>' : ""}</div>`;
  if (!started && !settings)
    overlay.innerHTML = opening;
  if (!started && settings) {
    document.querySelector("#play")!.textContent = "Start";
    const back = document.createElement("button");
    back.textContent = "Back to title";
    back.addEventListener("click", () => menu());
    overlay.firstElementChild!.append(back);
  }
  document
    .querySelector("#settings")
    ?.addEventListener("click", () => menu(true));
  document.querySelector("#play")!.addEventListener("click", () => {
    if (started) void startFlight();
    else prologue = new Prologue(overlay, () => void startFlight());
  });
  document.querySelector("#restart")?.addEventListener("click", () => {
    savedCreditPosition = undefined;
    run.restart();
    sound.reset();
    environment.viewpoint.reset();
    paused = false;
    keys.clear();
    overlay.innerHTML = "";
  });
  if (!document.querySelector("#shake")) return;
  document.querySelector<HTMLInputElement>("#shake")!.onchange = (e) =>
    (lowShake = (e.target as HTMLInputElement).checked);
  document.querySelector<HTMLInputElement>("#subs")!.onchange = (e) =>
    (subtitles = (e.target as HTMLInputElement).checked);
  const qualitySelect = document.querySelector<HTMLSelectElement>("#quality")!;
  qualitySelect.value = quality;
  qualitySelect.onchange = () => {
    quality = qualitySelect.value;
    engine.setHardwareScalingLevel(
      quality === "low" ? Math.max(1, window.innerHeight / 720) : 1,
    );
  };
  document.querySelector<HTMLInputElement>("#volume")!.oninput = (e) =>
    (volume = Number((e.target as HTMLInputElement).value));
}
async function startFlight() {
  try {
    const button = document.querySelector<HTMLButtonElement>("#play")!;
    button.disabled = true;
    button.textContent = "Loading…";
    overlay.querySelectorAll<HTMLButtonElement>("button").forEach((control) => {
      control.disabled = true;
    });
    await Promise.all([environment.ready(), sound.unlock()]);
    if (!started) enter(run.state, "airlock");
    prologue = undefined;
    started = true;
    paused = false;
    if (import.meta.env.DEV) fastForward();
    keys.clear();
    jumpRequested = false;
    overlay.innerHTML = "";
    canvas.focus();
  } catch {
    overlay.innerHTML =
      "<div><p>Could not load the flight.</p><button id=reload>Retry</button></div>";
    document
      .querySelector("#reload")!
      .addEventListener("click", () => location.reload());
  }
}

window.addEventListener("keydown", (e) => {
  if (started && !paused && run.state.stage !== "ending" && ["Space", "ArrowUp", "ArrowDown"].includes(e.code))
    e.preventDefault();
  if (e.code === "Escape" && started) {
    paused = !paused;
    keys.clear();
    if (paused) menu();
    else {
      overlay.innerHTML = "";
      delete overlay.dataset.card;
    }
    return;
  }
  if (e.code === "Space" && started && !paused && run.state.stage === "airlock")
    jumpRequested = true;
  if (e.code === "KeyV" && started && !paused && !e.repeat) {
    environment.viewpoint.cycle();
    viewPrompt.acknowledge();
  }
  keys.add(e.code);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => {
  keys.clear();
  if (started) {
    paused = true;
    menu();
  }
});
canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  targetLookX = Math.max(
    -0.4,
    Math.min(0.4, ((e.clientX - rect.left) / rect.width - 0.5) * 0.8),
  );
  targetLookY = Math.max(
    -0.2,
    Math.min(0.2, ((e.clientY - rect.top) / rect.height - 0.5) * 0.4),
  );
});
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    environment.viewpoint.wheel(e.deltaY);
  },
  { passive: false },
);
window.addEventListener("resize", () => engine.resize());
menu();
engine.runRenderLoop(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.1);
  if (!started) prologue?.update(dt);
  if (started && !paused)
    run.update(
      {
        pitch: Number(keys.has("KeyS")) - Number(keys.has("KeyW")),
        bank: Number(keys.has("KeyD")) - Number(keys.has("KeyA")),
        brake: keys.has("Space") || jumpRequested,
      },
      dt,
    );
  const s = run.state;
  if (s.stage !== "airlock") jumpRequested = false;
  jump.hidden = !started || paused || s.stage !== "airlock";
  if (!paused) {
    lookX += (targetLookX - lookX) * (1 - Math.exp(-dt * 9));
    lookY += (targetLookY - lookY) * (1 - Math.exp(-dt * 9));
  }
  environment.update(s, camera, lowShake, lookX, lookY, paused ? 0 : dt, keys.has("Space"));
  const arrival = !started && prologue?.boarding === true;
  if (arrival) environment.showArrival(
    camera, dt, lowShake || matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  scene.clearColor =
    isLocal(s)
      ? new Color4(0.51, 0.66, 0.76, 1)
      : new Color4(0.005, 0.009, 0.018, 1);
  sound.update(s, dt, !started || paused, volume);
  const shock = document.querySelector<HTMLElement>("#shock")!;
  shock.style.opacity =
    !lowShake && s.stage === "skip" && s.skipUsed && s.skipArc < 0.15
      ? String(0.18 * (1 - s.skipArc / 0.15))
      : "0";
  const attitude = document.querySelector<HTMLElement>("#attitude")!,
    direction = document.querySelector<HTMLElement>("#direction")!;
  attitude.hidden = direction.hidden = ["black", "airlock", "ending"].includes(
    s.stage,
  );
  attitude.style.transform = `translateX(-50%) rotate(${s.roll * 30}deg)`;
  direction.style.transform = `translateX(${Math.max(-200, Math.min(200, -(s.heading - s.routeBearing) * 200))}px)`;
  const guide =
    s.stage === "tumble"
      ? "CLEAR OF SHIP · STABILIZING"
      : s.stage === "reentry"
        ? "ENTERING ATMOSPHERE"
        : s.stage === "skip"
          ? "TURNING TOWARD THE HIMALAYAS"
          : s.stage === "cloud"
            ? "MOUNTAINS BELOW · SLOWING FOR DESCENT"
            : s.stage === "wingsuit"
              ? "A / D · STEER    FOLLOW THE VALLEY"
              : s.stage === "ski"
                ? "A / D · CARVE    W · TUCK    S / SPACE · SLOW    FOLLOW THE FLAGS"
                : "";
  hud.style.display = started ? "" : "none";
  const canLook = ["tumble", "reentry", "skip", "cloud", "wingsuit", "ski"].includes(s.stage);
  const showViewPrompt = viewPrompt.update(canLook && started, s.elapsed, dt, paused);
  viewNotice.hidden = !showViewPrompt;
  viewNotice.classList.toggle("compact", !viewPrompt.prominent);
  viewNotice.classList.toggle("fading", viewPrompt.fading);
  hud.innerHTML = `ALTITUDE ${(s.altitude / 1000).toFixed(1)} KM<br>VELOCITY ${velocity(s)}<div class="guide">${guide}</div>`;
  const cloudVeil = document.querySelector<HTMLElement>("#cloud-veil")!;
  // A cirrus layer at the switch to the valley scene hides the change of
  // scale; below it the peaks stand clear above the cloud sea.
  const inCloud =
    s.stage === "cloud"
      ? Math.max(0, 1 - Math.abs(s.altitude - valleyCeiling) / 2200)
      : 0;
  // The veil is the view from inside the cloud; outside views only get haze.
  const veil = environment.viewpoint.mode === "helmet" ? 1.7 : 0.5;
  cloudVeil.style.opacity = String(Math.min(1, inCloud * veil));
  caption.textContent =
    s.stage === "airlock"
      ? "Space tourism was only the beginning."
      : subtitles
        ? sound.subtitle
        : "";
  canvas.style.opacity =
    !arrival && (s.stage === "black" || s.stage === "ending") ? "0" : "1";
  if (s.stage === "failed" && !paused && !document.querySelector("#retry")) {
    overlay.innerHTML = `<div><p>${s.reason}</p><button id="retry">↻ Retry</button><button id="again">Restart</button></div>`;
    document.querySelector<HTMLButtonElement>("#retry")!.onclick = () => {
      run.retry();
      sound.reset();
      keys.clear();
      overlay.innerHTML = "";
    };
    document.querySelector<HTMLButtonElement>("#again")!.onclick = () => {
      savedCreditPosition = undefined;
      run.restart();
      sound.reset();
      keys.clear();
      overlay.innerHTML = "";
    };
  }
  if (s.stage === "ending") {
    hud.innerHTML = "";
    caption.textContent = "";
  }
  if (
    s.stage === "ending" && !paused &&
    overlay.dataset.card !== "ending"
  ) {
    overlay.dataset.card = "ending";
    hud.innerHTML = "";
    caption.textContent = "";
    overlay.innerHTML = `<div class="ending-sequence"><div class="completion"><h1>Congratulations!</h1><p>You completed the Ninth.<br>Welcome back to Earth.</p></div><div class="ending-credits" style="opacity:0;pointer-events:none" inert><div class="credits-window" tabindex="0" aria-label="Credits">${credits}</div><button id="again">Play again</button></div></div>`;
    const creditsWindow = overlay.querySelector<HTMLElement>(".credits-window");
    const restoredRoll = creditsWindow?.querySelector<HTMLElement>(".credits-roll");
    if (restoredRoll && savedCreditPosition) {
      restoredRoll.dataset.manual = "true";
      restoredRoll.style.transform = "none";
      restoredRoll.style.marginTop = savedCreditPosition.marginTop;
      creditsWindow!.scrollTop = savedCreditPosition.scrollTop;
    }
    const enableCreditScrolling = () => {
      const roll = creditsWindow?.querySelector<HTMLElement>(".credits-roll");
      if (!roll || roll.dataset.manual) return;
      const offset = new DOMMatrixReadOnly(getComputedStyle(roll).transform).m42;
      const scrollTop = creditsWindow!.scrollTop;
      roll.dataset.manual = "true";
      roll.style.transform = "none";
      roll.style.marginTop = `${Math.max(0, offset)}px`;
      creditsWindow!.scrollTop = scrollTop + Math.max(0, -offset);
    };
    creditsWindow?.addEventListener("pointerdown", enableCreditScrolling);
    creditsWindow?.addEventListener("focusin", enableCreditScrolling);
    creditsWindow?.addEventListener("wheel", enableCreditScrolling, { passive: true });
    document.querySelector("#again")?.addEventListener("click", () => {
      savedCreditPosition = undefined;
      run.restart();
      sound.reset();
      overlay.innerHTML = "";
      delete overlay.dataset.card;
    });
  }
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const completion = overlay.querySelector<HTMLElement>(".completion");
  const endingCredits = overlay.querySelector<HTMLElement>(".ending-credits");
  if (completion && endingCredits) {
    const fade = reducedMotion ? Number(s.time >= 6) : Math.min(1, Math.max(0, (s.time - 4.5) / 1.5));
    completion.style.opacity = String(1 - fade);
    completion.hidden = fade === 1;
    endingCredits.style.opacity = String(fade);
    endingCredits.style.pointerEvents = fade === 1 ? "auto" : "none";
    endingCredits.inert = fade < 1;
  }
  const creditRoll = overlay.querySelector<HTMLElement>(".credits-roll");
  if (creditRoll && !creditRoll.dataset.manual) {
    const initialOffset = creditRoll.parentElement!.clientHeight * 0.25;
    const distance = Math.max(0, initialOffset + creditRoll.scrollHeight - creditRoll.parentElement!.clientHeight);
    const progress = Math.min(1, Math.max(0, (s.time - 6) / 48));
    creditRoll.style.transform = reducedMotion
      ? "none"
      : `translateY(${initialOffset - progress * distance}px)`;
  }
  scene.render();
  if (started && !paused && frameSamples.length < 60000)
    frameSamples.push({
      stage: s.stage,
      milliseconds: engine.getDeltaTime(),
      drawCalls: instrumentation.drawCallsCounter.current,
      triangles: scene.getActiveIndices() / 3,
    });
});
