// Zips the extension folder, unchanged, into dist/riddle-gate.zip for the Chrome Web Store.

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const extension = `${root}extension`;
const { version } = JSON.parse(readFileSync(`${extension}/manifest.json`, "utf8"));

rmSync(`${root}dist`, { recursive: true, force: true });
mkdirSync(`${root}dist`);
// The manifest must sit at the top level of the zip, so zip the contents, not the folder.
execFileSync("python3", ["-m", "zipfile", "-c", `${root}dist/riddle-gate.zip`, ...readdirSync(extension)], { cwd: extension });
console.log(`Ready to upload: dist/riddle-gate.zip (version ${version})`);
