# THE NINTH — Orbital Reentry

A descent from orbit through the atmosphere into the Himalayas, ending with wingsuit flight and skiing.

[Play The Ninth](https://koutian.is-a.dev/Ozaki-9th/) on a desktop browser with a keyboard.

- [MVP plan](docs/the-ninth-mvp-plan.md)
- [Visual references](docs/the-ninth-visual-references.md)

Downloaded reference images are kept locally in `output/the-ninth-research/`.

## Publishing

GitHub Actions tests and builds pull requests. Updates to `main` publish only `dist/ninth/` to GitHub Pages. The repository remains private; the built game is public. Research images in `output/` are not part of the site.

Run `npm ci`, `npm test`, and `npm run build` locally. The build supports a repository subpath and serves both `index.html` and `ninth.html`.
