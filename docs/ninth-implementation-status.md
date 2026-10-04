# The Ninth — current implementation

## Playable behavior

The default experience is an assisted descent. The player starts voluntarily with Space or the Jump button. Stabilization and the Nepal course correction complete without a timed key combination. A/D steers within the valley, with gradual assistance away from the terrain and rocks. Landing assistance slows the suit before snow contact. Skiing is a real descent of about 1.1 km and 330 m of vertical: an apron, a first steep pitch, a roller bench, a 26° couloir between blue serac walls, then a run-out onto a finish bench. Gravity acts along the direction of travel; A/D carve (the lean follows the lateral acceleration), W tucks, S sits back, and Space skids the skis into a snowplough. Four rocks sit just off a fall line of three linked S-turns marked by flagged bamboo wands; clipping one costs speed once and throws the skier clear. With no input the line takes over, so a first-time player still finishes (about 60 s; a tucked run takes about 50 s; holding one turn throughout about 85 s). Holding a turn through the cloud phase cannot leave an inherited heading offset at the mountain handoff. The camera follows mouse position with smoothing and does not fight the player with automatic recentering or roll oscillation.

The opening screen contains the title, Begin descent, and Settings. Controls appear when relevant. Eight audible guidance calls and matching subtitles explain departure, reentry, correction, descent, wingsuit flight, skiing and completion. These are temporary synthesized performances.

## Visual implementation

The airlock includes panel hardware, structural ribs, conduits, grab rails, lights, latches and floor grating, and sits in a Starship hull: a 9 m stainless barrel with weld rings and seams, an ogive nose, four flaps and a black hexagonal heat shield whose border zigzags tile by tile on the Earth-facing side (after ship-02, ship-04, ship-10). On the jump, a camera bolted to the hull beside the door (after the Stratos exit camera, stratos-07) watches the suit push off and tumble toward Earth. The view then cuts to the helmet for one head-over-heels turn that decays to level, with the ship receding overhead; low camera motion keeps only a gentle sway.

Reentry is drawn as a sheath, not flames (after reentry-00/03/06 and the Orion window footage): a white-pink bow shock just below the frame, translucent lavender sheets streaming back from it, and a violet wash through which the horizon stays readable. The gloves glow at their leading edges, the skip adds one sharp kick, and the body buffets slightly.

Earth uses NASA land/ocean and cloud composites, a higher-resolution regional approach texture, and a ray-integrated atmospheric layer. Camera-to-Earth distance changes with altitude; the surface view moves toward Nepal. Below 100 km a procedural stratocumulus deck builds over the approach, replacing the satellite mosaic that went soft at low altitude. The descent reaches 15 km in 12 s, then spends 18 s gliding in along the valley axis; a cirrus veil at 16 km hides the switch to the local mountain scene, and the peaks then stand above a cloud sea (after cloud-01/02/03), which settles into the low valleys during the wingsuit flight. Reentry uses a translucent turbulent edge glow rather than separate rectangular strips.

The mountains use the resampled Copernicus DEM with Everest directly down the run: the playable valley ends at about z = 5.7 km and the real massif closes it instead of a trench. Ridged, domain-warped relief adds the erosion detail the 140 m grid cannot carry; the skiable corridor stays exactly on the physics surface. Per-vertex sun visibility, sky occlusion and concavity are baked from heightfields at load, so snow collects in gullies, crests shed to dark rock, and cliffs cast soft shadows. The terrain shader adds fluted ice on steep snow, strata rock, wind-scoured snow and sparkle under a sun about 55 degrees up. Sky and terrain share one aerial-perspective model, so distant ridges fade into the sky behind them. Procedural ranges continue to an 85 km horizon, with a broken cloud sea in the low valleys.

During every flight stage, V cycles the camera between helmet, chase and far views. The mouse orbits the camera and the scroll wheel zooms. The far view pulls back kilometres, so the diver reads as a meteor: a white-hot core with a plasma trail during reentry and a smoke-flare trail through the cloud and wingsuit stages. Gloves have separate fingers and a wrist seal; skis have raised tips, boots and clasps.

## Verification

- TypeScript and the independent production build pass.
- 2026-10-04 terrain and camera revision: a GPU route capture (`NINTH_GPU=1 node scripts/capture-ninth.mjs`, Apple M4) reached the ending from one Jump in 225 s, with a 16.7 ms median frame and 18.5 ms p95 in every stage. Default headless runs use SwiftShader and are too slow to finish within the script's time limit.
- 2026-10-04 jump and ski revision: GPU route capture (Apple M4, 1920×1080) reached the ending from one Jump in 245 s with 61 s of skiing; every stage has a 16.7–17.5 ms median frame, 18.9 ms p95 overall, 21.1 ms p99, at most 57 draw calls and 809k triangles (above the plan's 500k budget). 22 logic/terrain tests pass, including carving, tuck/brake ordering, rock strikes and the departure choreography.
- Earlier: 18 logic/terrain tests pass, including a full single-jump route, assisted landing, safe cloud handoff under held steering, fixed-step consistency, checkpoint restoration and terrain orientation.
- A browser run with only the initial Jump action reached the ending without retries.
- The revised opening, Earth, stage guidance and departure have been inspected in the browser. The final mountain and atmospheric revisions are receiving a further complete visual pass.
- The export contains five valid GLBs (the icewall and rock GLBs are no longer placed: seracs are terrain and rocks are generated), no city assets, and approximately 19.7 MB before transport compression.

## Remaining release work

Visual quality is still stylized rather than photoreal. Final recorded voice performances, hardware frame-time profiling, independent visual review and three first-time human playtests remain outstanding. Earlier performance captures do not establish the performance of this revision. The complete original MVP plan has not been signed off.
