// Finds the right Python: the project's virtual environment if it exists, otherwise the system one.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ANALYZER = path.join(ROOT, "analyzer");
const win = process.platform === "win32";
export const VENV_PY = path.join(ANALYZER, ".venv", win ? "Scripts\\python.exe" : "bin/python");

export function systemPython() {
  for (const cmd of win ? ["py", "python", "python3"] : ["python3", "python"]) {
    const r = spawnSync(cmd, ["-c", "import sys; print('%d.%d' % sys.version_info[:2])"], { encoding: "utf8" });
    if (r.status === 0) {
      const [maj, min] = r.stdout.trim().split(".").map(Number);
      if (maj === 3 && min >= 10) return { cmd, version: r.stdout.trim() };
    }
  }
  return null;
}

export const python = () => (fs.existsSync(VENV_PY) ? VENV_PY : systemPython()?.cmd);
