const scenes = [
  { label: "Point Break · 2015", title: "Ozaki’s Eight", line: "Eight fictional trials. A tribute to nature.", seconds: 4 },
  { label: "01 / 08", title: "Emerging Force", line: "Ride the rapids.", seconds: 2.8 },
  { label: "02 / 08", title: "Birth of Sky", line: "Parachute from Everest.", seconds: 2.8 },
  { label: "03 / 08", title: "Awakening Earth", line: "Freefall into a vast cave.", seconds: 2.8 },
  { label: "04 / 08", title: "Life of Water", line: "Surf a giant wave.", seconds: 2.8 },
  { label: "05 / 08", title: "Life of Wind", line: "Fly between cliffs.", seconds: 2.8 },
  { label: "06 / 08", title: "Life of Ice", line: "Snowboard an untouched mountain.", seconds: 2.8 },
  { label: "07 / 08", title: "Master of Six Lives", line: "Climb without ropes.", seconds: 2.8 },
  { label: "08 / 08", title: "Act of Ultimate Trust", line: "Leap from a waterfall.", seconds: 2.8 },
  { label: "The Ninth", title: "Your ninth begins above Earth.", line: "Jump from space. Fly into the Himalayas. Ski down.", seconds: 4 },
];

export class Prologue {
  private index = 0;
  private elapsed = 0;
  private paused = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private overlay: HTMLElement, private enter: () => void, private back: () => void) {
    this.render();
  }

  update(dt: number) {
    if (this.paused || document.hidden || this.index >= scenes.length) return;
    this.elapsed += dt;
    if (this.elapsed >= scenes[this.index].seconds) {
      this.index++;
      this.elapsed = 0;
      this.render();
    }
    const progress = this.overlay.querySelector<HTMLElement>(".cinema-progress");
    if (progress && this.index < scenes.length)
      progress.style.transform = `scaleX(${this.elapsed / scenes[this.index].seconds})`;
  }

  private render(focus?: string) {
    if (!focus && this.overlay.contains(document.activeElement)) {
      const id = (document.activeElement as HTMLElement).id;
      if (id) focus = "#" + id;
    }
    const scene = scenes[this.index];
    const boarding = !scene;
    this.overlay.innerHTML = `<div class="start-screen cinema-scene">
      <img class="opening-earth" src="./textures/earth-horizon.jpg" alt="" />
      <div class="cinema-content ${boarding ? "boarding" : ""}">
        <p class="eyebrow">${boarding ? "SpaceX · Starship" : scene.label}</p>
        <h2>${boarding ? "You are now at the Starship." : scene.title}</h2>
        ${boarding
          ? '<button id="play">Enter the airlock</button><p class="mode-note">Journey · Challenge in development</p><p class="scene-note">Desktop &amp; keyboard</p>'
          : `<p class="scene-line">${scene.line}</p>`}
      </div>
      <nav class="cinema-controls" aria-label="Opening controls">
        <button class="quiet" id="title-back">Title</button>
        ${boarding ? "" : `<div class="transport"><button class="quiet" id="previous" aria-label="Previous scene">←</button><span class="scene-count">${this.index + 1} / ${scenes.length}</span><button class="quiet" id="pause-intro">${this.paused ? "Play" : "Pause"}</button><button class="quiet" id="next" aria-label="Next scene">→</button></div><button class="quiet" id="skip">Skip intro</button>`}
      </nav>
      ${boarding ? "" : '<div class="cinema-progress" aria-hidden="true"></div>'}
    </div>`;
    this.overlay.querySelector("#title-back")!.addEventListener("click", this.back);
    this.overlay.querySelector("#play")?.addEventListener("click", this.enter);
    this.overlay.querySelector("#skip")?.addEventListener("click", () => {
      this.index = scenes.length;
      this.render("#play");
    });
    this.overlay.querySelector("#next")?.addEventListener("click", () => {
      this.index++;
      this.elapsed = 0;
      this.render(this.index === scenes.length ? "#play" : "#next");
    });
    this.overlay.querySelector("#previous")?.addEventListener("click", () => {
      this.index = Math.max(0, this.index - 1);
      this.elapsed = 0;
      this.render("#previous");
    });
    this.overlay.querySelector("#pause-intro")?.addEventListener("click", (event) => {
      this.paused = !this.paused;
      (event.currentTarget as HTMLButtonElement).textContent = this.paused ? "Play" : "Pause";
    });
    if (focus) {
      const target = this.overlay.querySelector<HTMLButtonElement>(focus)
        ?? this.overlay.querySelector<HTMLButtonElement>("#play");
      target?.focus();
    }
  }
}
