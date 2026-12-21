import { createHash } from "node:crypto";

// SHA-256 of the exact project origins and Render service ID. These identify
// deployment targets, never credentials. Changing targets requires code review.
const development = "5e8dc306d5e3c4fdb77b14dcd08b05a0cbffe3ca684a7548a86f194bda9dbd2c";
const production = "bd1529e2f5b4d250a08789c73f06a0f9a80545cf9c163ece00a905f4616addb3";
const renderService = "62ae5923ab6f284fe1deab23c320e09570e25564a63ba0be0e1fde9a5fc00d89";

function fingerprint(value) {
  return createHash("sha256").update(value ?? "").digest("hex");
}

export function isProductionOrigin(url) {
  return fingerprint(url) === production;
}

export function validateEnvironment(env, localOnly = false) {
  const origin = env.NEXT_PUBLIC_SUPABASE_URL;
  const site = env.NEXT_PUBLIC_SITE_URL;
  if (env.RENDER === "true" && env.IS_PULL_REQUEST === "false") {
    if (localOnly || fingerprint(env.RENDER_SERVICE_ID) !== renderService ||
        env.RENDER_GIT_BRANCH !== "main" || !isProductionOrigin(origin) ||
        (env.APP_ENV && env.APP_ENV !== "production") ||
        !/^https:\/\/(www\.)?kaiwebber\.com\/?$/.test(site ?? "")) {
      throw Error("Unexpected production service, branch or backend. Refusing to start.");
    }
    if (!env.SUPABASE_SECRET_KEY || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      throw Error("Missing Render Supabase configuration.");
    }
    return "production";
  }

  if (env.APP_ENV !== "development" || fingerprint(origin) !== development) {
    throw Error("Expected the approved development Supabase project. Refusing to start.");
  }
  const preview = env.IS_PULL_REQUEST === "true";
  if (preview || env.RENDER) {
    if (localOnly || !preview || env.RENDER !== "true" || !env.RENDER_EXTERNAL_URL ||
        !/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(env.RENDER_EXTERNAL_URL) ||
        site !== env.RENDER_EXTERNAL_URL) {
      throw Error("Preview requires isolated development settings and its own callback origin.");
    }
  } else if (site !== "http://localhost:3000" || (env.PORT && env.PORT !== "3000")) {
    throw Error("Development callbacks and PORT must use localhost:3000.");
  }
  if (env.MARKETS_API_KEY || env.MARKETS_API_URL ||
      (env.NEXT_PUBLIC_MARKETS_ENABLED && env.NEXT_PUBLIC_MARKETS_ENABLED !== "false")) {
    throw Error("Remove all Markets credentials and disable Markets outside production.");
  }
  if (!env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_") ||
      !env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_")) {
    throw Error("Set both development keys in .env.local. Never reuse the production keys.");
  }
  return preview ? "preview" : "development";
}
