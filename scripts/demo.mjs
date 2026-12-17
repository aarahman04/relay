// Cross-platform `DEMO_MODE=true next <args>` (Windows shells reject the inline form).
import { spawn } from "node:child_process";
const next = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", ...process.argv.slice(2)],
  { stdio: "inherit", env: { ...process.env, DEMO_MODE: "true" } },
);
next.on("exit", (code) => process.exit(code ?? 1));
