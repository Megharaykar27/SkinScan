// One-time setup: npm run setup
// 1) Python virtual environment + analyzer packages  2) npm packages  3) .env files
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ANALYZER, ROOT, VENV_PY, systemPython } from "./python.mjs";

const step = (msg) => console.log(`\n\x1b[35m▸ ${msg}\x1b[0m`);
const run = (cmd, args, cwd = ROOT) => {
  const r = spawnSync(cmd, args, { cwd, stdio: "inherit", shell: process.platform === "win32" && cmd === "npm" });
  if (r.status !== 0) { console.error(`\n✖ Failed: ${cmd} ${args.join(" ")}`); process.exit(1); }
};

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(`✖ SkinScan needs Node.js 22.13 or newer (you have ${process.versions.node}). Get it from https://nodejs.org`);
  process.exit(1);
}

step("Python analysis engine");
if (!fs.existsSync(VENV_PY)) {
  const py = systemPython();
  if (!py) { console.error("✖ Python 3.10+ not found. Install it from https://python.org (tick 'Add to PATH'), then run npm run setup again."); process.exit(1); }
  console.log(`Using Python ${py.version} to create analyzer/.venv`);
  run(py.cmd, ["-m", "venv", ".venv"], ANALYZER);
}
run(VENV_PY, ["-m", "pip", "install", "--upgrade", "pip", "--quiet"]);
run(VENV_PY, ["-m", "pip", "install", "-r", "requirements-dev.txt", "--quiet"], ANALYZER);

step("Node packages (tools, server and website)");
run("npm", ["install", "--no-fund", "--no-audit"], ROOT);
run("npm", ["install", "--no-fund", "--no-audit"], path.join(ROOT, "server"));
run("npm", ["install", "--no-fund", "--no-audit"], path.join(ROOT, "client"));

step("Settings files");
for (const dir of ["server", "client"]) {
  const env = path.join(ROOT, dir, ".env");
  if (!fs.existsSync(env)) { fs.copyFileSync(path.join(ROOT, dir, ".env.example"), env); console.log(`Created ${dir}/.env`); }
}

console.log("\n\x1b[32m✔ All set. Start SkinScan with:  npm run dev\x1b[0m\n  Then open http://localhost:5175\n");
