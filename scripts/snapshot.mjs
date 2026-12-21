// Explicit one-time import. Never called by development, seed or reset.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { isProductionOrigin } from "./environment.mjs";

const source = parseEnv(await readFile(".env.local.pre-dev-backup", "utf8"));
const base = source.NEXT_PUBLIC_SUPABASE_URL;
const key = source.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!isProductionOrigin(base) || !key?.startsWith("sb_publishable_")) {
  throw Error("Expected the original production origin and a publishable key.");
}
const directory = ".local-dev/public";
await mkdir(directory, { recursive: true, mode: 0o700 });

async function get(path, headers = {}) {
  const response = await fetch(base + path, { headers, redirect: "error", signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw Error("Public media read failed: " + response.status);
  return response;
}

const photos = await (await get("/rest/v1/photos?select=filename,location,region,country,display_order,is_hero&order=display_order", { apikey: key })).json();
const images = await (await get("/rest/v1/project_images?select=project_id,image_type,storage_path,display_bottom_offset", { apikey: key })).json();
if (!photos.length || !images.length) throw Error("Expected public photos and project images.");

const assets = [
  ["assets", "kai.webp"],
  ["docs", "projects/Final Report Capstone.pdf"],
  ...photos.map(row => ["photos", row.filename]),
  ...images.map(row => ["projects", row.storage_path]),
];
for (const [index, [bucket, path]] of assets.entries()) {
  const parts = path.split("/");
  if (parts.some(p => !p || p === "." || p === ".." || p.includes("\\"))) throw Error("Invalid storage path");
  const response = await get("/storage/v1/object/public/" + bucket + "/" + parts.map(encodeURIComponent).join("/"));
  const bytes = Buffer.from(await response.arrayBuffer());
  const mime = response.headers.get("content-type")?.split(";")[0];
  if (!bytes.length || !/^(image\/(webp|jpeg|png|avif)|application\/pdf)$/.test(mime)) {
    throw Error("Unexpected media type for asset " + index + ": " + mime);
  }
  assets[index].push(mime);
  await writeFile(directory + "/" + index, bytes);
}
await writeFile(directory + "/manifest.json", JSON.stringify({ photos, images, assets }, null, 2));
console.log("Saved independent public copies:", photos.length, "photos,", images.length, "project images, portrait and project PDF.");
