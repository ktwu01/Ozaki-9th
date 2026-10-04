# The Ninth — current implementation

## Playable behavior

The default experience is an assisted descent. The player starts voluntarily with Space or the Jump button. Stabilization and the Nepal course correction complete without a timed key combination. A/D steers within the valley, with gradual assistance away from the terrain and rocks. Landing assistance slows the suit before snow contact; skiing continues to a stopping area and the ending. Holding a turn through the cloud phase cannot leave an inherited heading offset at the mountain handoff. The camera follows mouse position with smoothing and does not fight the player with automatic recentering or roll oscillation.

The opening screen contains the title, Begin descent, and Settings. Controls appear when relevant. Eight audible guidance calls and matching subtitles explain departure, reentry, correction, descent, wingsuit flight, skiing and completion. These are temporary synthesized performances.

## Visual implementation

The airlock includes panel hardware, structural ribs, conduits, grab rails, lights, latches and floor grating. The departure moves the suit forward through the doorway with an initial lift above the threshold. The third-person suit is shown only for the opening and departure; it does not reappear in front of the first-person camera during cloud descent.

Earth uses NASA land/ocean and cloud composites, a higher-resolution regional approach texture, and a ray-integrated atmospheric layer. Camera-to-Earth distance changes with altitude; the surface view moves toward Nepal. Cloud cover obscures the switch to the local mountain coordinate system. Reentry uses a translucent turbulent edge glow rather than separate rectangular strips.

The mountains use the resampled Copernicus DEM with Everest directly down the run: the playable valley ends at about z = 5.7 km and the real massif closes it instead of a trench. Ridged, domain-warped relief adds the erosion detail the 140 m grid cannot carry; the skiable corridor stays exactly on the physics surface. Per-vertex sun visibility, sky occlusion and concavity are baked from heightfields at load, so snow collects in gullies, crests shed to dark rock, and cliffs cast soft shadows. The terrain shader adds fluted ice on steep snow, strata rock, wind-scoured snow and sparkle under a side-lit sun about 43 degrees up. Sky and terrain share one aerial-perspective model, so distant ridges fade into the sky behind them. Procedural ranges continue to an 85 km horizon, with a broken cloud sea in the low valleys.

During every flight stage, V cycles the camera between helmet, chase and far views. The mouse orbits the camera and the scroll wheel zooms. The far view pulls back kilometres, so the diver reads as a meteor: a white-hot core with a plasma trail during reentry and a smoke-flare trail through the cloud and wingsuit stages. Gloves have separate fingers and a wrist seal; skis have raised tips, boots and clasps.

## Verification

- TypeScript and the independent production build pass.
- 2026-10-04 terrain and camera revision: a GPU route capture (`NINTH_GPU=1 node scripts/capture-ninth.mjs`, Apple M4) reached the ending from one Jump in 225 s, with a 16.7 ms median frame and 18.5 ms p95 in every stage. Default headless runs use SwiftShader and are too slow to finish within the script's time limit.
- 18 logic/terrain tests pass, including a full single-jump route, assisted landing, safe cloud handoff under held steering, fixed-step consistency, checkpoint restoration and terrain orientation.
- A browser run with only the initial Jump action reached the ending without retries.
- The revised opening, Earth, stage guidance and departure have been inspected in the browser. The final mountain and atmospheric revisions are receiving a further complete visual pass.
- The export contains five valid GLBs, no city assets, and approximately 19.7 MB before transport compression.

## Remaining release work

Visual quality is still stylized rather than photoreal. Final recorded voice performances, hardware frame-time profiling, independent visual review and three first-time human playtests remain outstanding. Earlier performance captures do not establish the performance of this revision. The complete original MVP plan has not been signed off.
