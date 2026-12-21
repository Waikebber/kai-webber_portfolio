import nextEnv from "@next/env";
import { validateEnvironment } from "./environment.mjs";

export async function checkEnvironment(mode = "local") {
  const env = process.env;
  const dev = mode === "local" || mode === "dev";
  nextEnv.loadEnvConfig(process.cwd(), dev, { info() {}, error() {} });
  const target = validateEnvironment(env, dev);
  if (target === "production") return target;

  // Test the two opaque keys against the pinned development host before writes.
  const settings = await fetch(env.NEXT_PUBLIC_SUPABASE_URL + "/auth/v1/settings", {
    headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
    redirect: "error", signal: AbortSignal.timeout(15000),
  });
  if (!settings.ok) throw Error("The development publishable key was rejected.");
  const auth = await settings.json();
  if (!auth.disable_signup || !auth.external?.email || auth.external.anonymous_users) {
    throw Error("Enable email login and disable public and anonymous signup in development Auth.");
  }
  const admin = await fetch(env.NEXT_PUBLIC_SUPABASE_URL + "/storage/v1/bucket", {
    headers: { apikey: env.SUPABASE_SECRET_KEY },
    redirect: "error", signal: AbortSignal.timeout(15000),
  });
  if (!admin.ok) throw Error("The development server key was rejected.");
  const buckets = await admin.json();
  for (const name of ["assets", "projects", "photos", "docs", "guitar-tabs"]) {
    if (buckets.find(b => b.id === name)?.public !== (name !== "guitar-tabs")) {
      throw Error("Missing development bucket or wrong visibility. Check migrations.");
    }
  }
  return target;
}
