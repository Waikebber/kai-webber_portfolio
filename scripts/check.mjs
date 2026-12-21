import { checkEnvironment } from "./check-environment.mjs";

const mode = process.argv[2] ?? "local";
const target = await checkEnvironment(mode);
if (mode === "start") {
  const { readFileSync } = await import("node:fs");
  const built = JSON.parse(readFileSync(".next/required-server-files.json", "utf8"));
  if (built.config.env.NEXT_PUBLIC_APP_ENV !== target) {
    throw Error("Build target mismatch. Rebuild with the current environment before starting.");
  }
}
console.log("Verified portfolio target: " + target);
