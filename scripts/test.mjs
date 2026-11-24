// Runs all automated tests (npm test): Python analyzer tests + Node unit tests
import { spawnSync } from "node:child_process";
import path from "node:path";
import { ANALYZER, ROOT, python } from "./python.mjs";

const py = python();
if (!py) { console.error("Python not found. Run `npm run setup` first."); process.exit(1); }
console.log("\n▸ Python analyzer tests");
const a = spawnSync(py, ["-m", "pytest", "-q"], { cwd: ANALYZER, stdio: "inherit" }).status;
console.log("\n▸ Node server tests");
const b = spawnSync("npm", ["test"], { cwd: path.join(ROOT, "server"), stdio: "inherit", shell: process.platform === "win32" }).status;
process.exit(a || b ? 1 : 0);
