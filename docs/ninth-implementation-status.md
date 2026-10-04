# The Ninth — current implementation

## Playable behavior

The default experience is an assisted descent. The player starts voluntarily with Space or the Jump button. Stabilization and the Nepal course correction complete without a timed key combination. A/D steers within the valley, with gradual assistance away from the terrain and rocks. Landing assistance slows the suit before snow contact; skiing continues to a stopping area and the ending. Holding a turn through the cloud phase cannot leave an inherited heading offset at the mountain handoff. The camera follows mouse position with smoothing and does not fight the player with automatic recentering or roll oscillation.

The opening screen contains the title, Begin descent, and Settings. Controls appear when relevant. Eight audible guidance calls and matching subtitles explain departure, reentry, correction, descent, wingsuit flight, skiing and completion. These are temporary synthesized performances.

## Visual implementation

The airlock includes panel hardware, structural ribs, conduits, grab rails, lights, latches and floor grating. The departure moves the suit forward through the doorway with an initial lift above the threshold. The third-person suit is shown only for the opening and departure; it does not reappear in front of the first-person camera during cloud descent.

Earth uses NASA land/ocean and cloud composites, a higher-resolution regional approach texture, and a ray-integrated atmospheric layer. Camera-to-Earth distance changes with altitude; the surface view moves toward Nepal. Cloud cover obscures the switch to the local mountain coordinate system. Reentry uses a translucent turbulent edge glow rather than separate rectangular strips.

The mountain backdrop uses resampled Copernicus DEM. The playable snow valley and nearby cliff formations share continuous terrain geometry. Snow and exposed rock are shaded by surface slope and procedural detail, with distance haze. The sky has a vertical color gradient. Gloves have separate fingers and a wrist seal; skis have raised tips, boots and clasps.

## Verification

- TypeScript and the independent production build pass.
- 18 logic/terrain tests pass, including a full single-jump route, assisted landing, safe cloud handoff under held steering, fixed-step consistency, checkpoint restoration and terrain orientation.
- A browser run with only the initial Jump action reached the ending without retries.
- The revised opening, Earth, stage guidance and departure have been inspected in the browser. The final mountain and atmospheric revisions are receiving a further complete visual pass.
- The export contains five valid GLBs, no city assets, and approximately 19.7 MB before transport compression.

## Remaining release work

Visual quality is still stylized rather than photoreal. Final recorded voice performances, hardware frame-time profiling, independent visual review and three first-time human playtests remain outstanding. Earlier performance captures do not establish the performance of this revision. The complete original MVP plan has not been signed off.
