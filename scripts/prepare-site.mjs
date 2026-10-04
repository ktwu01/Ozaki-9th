import { copyFileSync } from "node:fs";

// Serve the game at the site root while preserving existing ninth.html links.
copyFileSync("dist/ninth/ninth.html", "dist/ninth/index.html");
