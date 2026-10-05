# The Ninth — From Space to the Himalayas

Step out of a spacecraft, fall through the atmosphere, fly into the Himalayas and ski to the finish. The Ninth is a free 3D browser game built around one uninterrupted descent.

[Play The Ninth](https://koutian.is-a.dev/Ozaki-9th/) on a desktop browser with a keyboard.

![The Ninth key art: a suited skier above the Himalayas beneath a glowing reentry trail](public/ninth/social-preview.jpg)

*Key art. Gameplay screenshots below.*

## Why “The Ninth”?

In the 2015 film *Point Break*, **Ozaki’s Eight** are eight fictional extreme-sport trials inspired by the forces of nature. They take people into mountains, oceans and the sky, testing their limits while honoring the natural world. They are challenges, not eight people—and you do not need to know the film to play.

The Ninth imagines what comes after those eight trials. In a future where SpaceX has taken travelers beyond Earth, one person steps out of a spacecraft and attempts a new challenge: return from space to the Himalayas in one uninterrupted descent.

**Eight trials on Earth. A ninth beyond it.**

Space tourism was only the beginning. Your journey continues through reentry, a wingsuit flight into the mountains and a ski run to the finish.

## The journey in screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/airlock.jpg" alt="At the doorway — 143.2 km above Earth" width="100%"><br><strong>At the doorway — 143.2 km above Earth.</strong> Take a breath before the jump.</td>
    <td width="50%"><img src="docs/screenshots/departure.jpg" alt="Leaving the spacecraft" width="100%"><br><strong>Leaving the spacecraft.</strong> The hull falls behind as the descent begins.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/departure-helmet.jpg" alt="Helmet view of the spacecraft falling behind above Earth" width="100%"></td>
    <td width="50%"><img src="docs/screenshots/meteor.jpg" alt="Reentry from a distance" width="100%"><br><strong>Reentry from a distance.</strong> A bright trail crosses Earth’s curved horizon.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/reentry-trail.jpg" alt="A glowing reentry trail above Earth" width="100%"></td>
    <td width="50%"><img src="docs/screenshots/reentry-helmet.jpg" alt="Helmet view of bright reentry sparks above Earth" width="100%"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/mountain-descent.jpg" alt="A distant view of the descent into snow-covered Himalayan peaks" width="100%"></td>
    <td width="50%"><img src="docs/screenshots/himalayas.jpg" alt="The Himalayan reveal" width="100%"><br><strong>The Himalayan reveal.</strong> Snow-covered peaks stretch into the distance.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/wingsuit-chase.jpg" alt="The suited flyer approaching a Himalayan valley" width="100%"></td>
    <td width="50%"><img src="docs/screenshots/skiing.jpg" alt="The suited skier descending beside blue ice walls and rocks" width="100%"><br><strong>The final ski run.</strong> Follow the flags between snow, rock and blue ice.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/skiing-chase.jpg" alt="The suited skier turning past an orange flag on a snowy slope" width="100%"><br><strong>Following the flags.</strong> Turn through the snowy valley.</td>
    <td width="50%"></td>
  </tr>
</table>

## Your first descent

Choose **Start** for a short, skippable introduction to Ozaki’s Eight. Then choose **Enter the airlock**, take a moment at the doorway, then press **Space** to jump. Journey mode includes flight assistance for stabilization and the approach; you can steer and change your viewpoint along the way. A typical assisted run takes about four minutes. Challenge mode is in development.

| Action | Control |
| --- | --- |
| Jump from the spacecraft | Space |
| Steer during flight | A / D |
| Adjust flight pitch | W / S |
| Turn on skis | A / D |
| Tuck for speed / slow down on skis | W / S |
| Brake on skis | Space |
| Change helmet, chase or distant view | V |
| Look around / zoom | Mouse / scroll wheel |
| Pause and settings | Esc |

Settings include reduced camera motion, subtitles, volume and graphics quality. Use a desktop browser with hardware graphics acceleration; touch controls are not available.

This is an early playable build. Rock collisions and the skier's placement in external views still need improvement. The descent is fictional and is not a real-world flight simulation or an official SpaceX product.

## Development

Use Node.js 22 or later. Run `npm ci`, then `npm run dev` and open `/ninth.html`. Run `npm test` for the simulation checks and `npm run build` for the production build.

- [MVP plan](docs/the-ninth-mvp-plan.md)
- [Visual references](docs/the-ninth-visual-references.md)
- [Asset credits](docs/ninth-asset-credits.md)
- [Search and sharing](docs/search-and-sharing.md)

Downloaded reference images are kept locally in `output/the-ninth-research/`.

## Publishing

GitHub Actions tests and builds pull requests. Updates to `main` publish only `dist/ninth/` to GitHub Pages. The repository remains private; the built game is public. Research images in `output/` are not part of the site.

Run `npm ci`, `npm test`, and `npm run build` locally. The build supports a repository subpath and serves both `index.html` and `ninth.html`.
