// Starts the Python analysis engine on http://127.0.0.1:8001 (used by npm run dev)
import { spawn } from "node:child_process";
import { ANALYZER, python } from "./python.mjs";

const py = python();
if (!py) {
  console.error("Python not found. Run `npm run setup` first.");
  process.exit(1);
}
const child = spawn(py, ["-m", "uvicorn", "app:app", "--host", "127.0.0.1", "--port", process.env.ANALYZER_PORT || "8001"], { cwd: ANALYZER, stdio: "inherit" });
child.on("exit", (code) => {
  if (code) console.error("The analyzer stopped. If packages are missing, run `npm run setup`.");
  process.exit(code ?? 0);
});
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
