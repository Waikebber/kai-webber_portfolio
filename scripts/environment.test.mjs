import test from "node:test";
import assert from "node:assert/strict";
import { parseEnv } from "node:util";
import { readFileSync, existsSync } from "node:fs";
import { validateEnvironment, isProductionOrigin } from "./environment.mjs";

const env = {
  APP_ENV: "development",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
  SUPABASE_SECRET_KEY: "sb_secret_fixture",
  NEXT_PUBLIC_SUPABASE_URL: existsSync(".env.local")
    ? parseEnv(readFileSync(".env.local", "utf8")).NEXT_PUBLIC_SUPABASE_URL : undefined,
};
const local = { skip: !env.NEXT_PUBLIC_SUPABASE_URL && "Local project not configured" };

test("reject missing, foreign and production origins", () => {
  const urls = [undefined, "https://foreign.supabase.co", "https://kaiwebber.com"];
  if (existsSync(".env.local.pre-dev-backup")) {
    const source = parseEnv(readFileSync(".env.local.pre-dev-backup", "utf8"));
    assert.ok(isProductionOrigin(source.NEXT_PUBLIC_SUPABASE_URL));
    urls.push(source.NEXT_PUBLIC_SUPABASE_URL);
  }
  for (const url of urls) {
    const config = { ...env, NEXT_PUBLIC_SUPABASE_URL: url };
    assert.throws(() => validateEnvironment(config), /development Supabase/);
    assert.throws(() => validateEnvironment({...config, RENDER:"true", IS_PULL_REQUEST:"true"}));
  }
});

test("only the pinned deployment can load production", () => {
  assert.throws(() => validateEnvironment({ ...env, RENDER:"true", IS_PULL_REQUEST:"false",
    RENDER_GIT_BRANCH:"main", RENDER_SERVICE_ID:"different" }), /Unexpected production/);
});

test("accept pinned local environment and reject unsafe overrides", local, () => {
  assert.equal(validateEnvironment(env, true), "development");
  for (const config of [
    { APP_ENV: "production" }, { SUPABASE_SECRET_KEY: "" }, { NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "" },
    { NEXT_PUBLIC_SITE_URL: "https://kaiwebber.com" }, { PORT: "3001" },
    { NEXT_PUBLIC_MARKETS_ENABLED: "true" }, { MARKETS_API_KEY: "fixture" }, { MARKETS_API_URL: "fixture" },
    { RENDER: "true" },
  ]) assert.throws(() => validateEnvironment({ ...env, ...config }, true));
});

test("a preview requires an isolated backend and its own callback", local, () => {
  const preview = { ...env, RENDER: "true", IS_PULL_REQUEST: "true",
    RENDER_EXTERNAL_URL: "https://portfolio-pr-1.onrender.com" };
  assert.throws(() => validateEnvironment(preview));
  preview.NEXT_PUBLIC_SITE_URL = preview.RENDER_EXTERNAL_URL;
  assert.equal(validateEnvironment(preview), "preview");
  assert.throws(() => validateEnvironment(preview, true));
});
