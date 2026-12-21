import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { createClient } from "@supabase/supabase-js";
import { checkEnvironment } from "./check-environment.mjs";

const reset = process.argv[2] === "--reset";
if (process.argv.length !== (reset ? 3 : 2)) throw Error("Usage: npm run db:seed or npm run db:reset");
if (await checkEnvironment() !== "development") throw Error("Local development only.");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function result(request, operation) {
  const {data, error} = await request;
  if (error) throw Error(operation + " failed (" + (error.code ?? error.status ?? "check configuration") + ")");
  return data;
}

const root = ".local-dev";
await mkdir(root, { recursive: true, mode: 0o700 });
const snapshot = root + "/public/";
const {photos, images, assets} = JSON.parse(await readFile(snapshot + "manifest.json", "utf8"));
const tunings = JSON.parse(await readFile("supabase/seed/tunings.json", "utf8"));
// Validate the local copies before touching a remote object, especially on reset.
const files = await Promise.all(assets.map(async ([bucket, path, type], index) => {
  const bytes = await readFile(snapshot + index);
  if (!bytes.length || !["assets", "docs", "projects", "photos"].includes(bucket) ||
      path.split("/").some(p => !p || p === "." || p === "..")) throw Error("Invalid fixture");
  return {bucket, path, type, bytes};
}));
if (!photos.length || !images.length || !tunings.length || files.length !== photos.length + images.length + 2) {
  throw Error("Incomplete fixture manifest");
}

function samplePdf(label) {
  const stream = "BT /F1 18 Tf 56 700 Td (" + label + ") Tj ET\n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream",
  ];
  let pdf = "%PDF-1.4\n";
  let xref = "xref\n0 6\n0000000000 65535 f \n";
  for (const [i, value] of objects.entries()) {
    xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += (i+1) + " 0 obj\n" + value + "\nendobj\n";
  }
  return Buffer.from(pdf + xref + "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + pdf.length + "\n%%EOF\n");
}

const resume = "resume/development.pdf";
const tab = "samples/practice.pdf";
files.push(
  { bucket: "docs", path: resume, type: "application/pdf", bytes: samplePdf("Development - sample resume") },
  { bucket: "guitar-tabs", path: tab, type: "application/pdf", bytes: samplePdf("Practice - open strings E A D G B E") },
);

async function listFiles(bucket, folder = "") {
  const paths = [];
  for (let offset = 0; ; offset += 100) {
    const items = await result(db.storage.from(bucket).list(folder, {limit: 100, offset}), "List files");
    for (const item of items) {
      const path = folder ? folder + "/" + item.name : item.name;
      if (item.id) paths.push(path);
      else paths.push(...await listFiles(bucket, path));
    }
    if (items.length < 100) return paths;
  }
}

// A second checkout must reuse the existing test logins. Generating new passwords
// there would leave a convincing but unusable accounts.json after a reset.
const accounts = ["owner", "admin", "guest"];
const addresses = accounts.map(name => "portfolio-dev-" + name + "@example.com");
const accountFile = root + "/accounts.json";
const { users, nextPage } = await result(db.auth.admin.listUsers({ perPage: 1000 }), "Read development users");
if (nextPage) throw Error("Too many users to verify the test accounts safely.");
const existingUsers = addresses.map(email => users.find(user => user.email === email));
let credentials;
try {
  credentials = JSON.parse(await readFile(accountFile, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw Error("Cannot read the private development accounts file.");
  if (existingUsers.some(Boolean)) {
    throw Error("Test accounts already exist. Restore .local-dev/accounts.json from your private copy before seeding.");
  }
  credentials = addresses.map(email => ({
    email, password: randomBytes(24).toString("base64url") + "aA9!",
  }));
  await writeFile(accountFile, JSON.stringify(credentials, null, 2), { flag: "wx", mode: 0o600 });
}
for (const [index, name] of accounts.entries()) {
  const login = credentials?.[index];
  if (login?.email !== addresses[index] || typeof login.password !== "string" || !login.password) {
    throw Error("Unexpected fixture identity or missing password.");
  }
  const existing = existingUsers[index];
  if (existing && existing.app_metadata?.fixture !== name) throw Error("Refusing to change an unrelated user.");
}

if (reset) {
  if (!process.stdin.isTTY) throw Error("Reset requires an interactive terminal.");
  const prompt = createInterface({input:process.stdin, output:process.stdout});
  const answer = await prompt.question("Delete ALL development content and media, keeping accounts and MFA? Type RESET KaiWebberPortfolioDB-Dev: ");
  prompt.close();
  if (answer !== "RESET KaiWebberPortfolioDB-Dev") throw Error("Cancelled. Nothing changed.");
  for (const table of ["user_watchlist","tab_recents","tabs","songs","artists","genres","tunings","photos","resume","project_images"]) {
    const field = ["user_watchlist","tab_recents"].includes(table) ? "user_id" : "id";
    await result(db.from(table).delete().not(field, "is", null), "Clear " + table);
  }
  for (const bucket of new Set(files.map(f => f.bucket))) {
    const paths = await listFiles(bucket);
    for (let i = 0; i < paths.length; i += 100) {
      await result(db.storage.from(bucket).remove(paths.slice(i,i+100)), "Clear " + bucket);
    }
  }
}

// Fill missing objects and empty tables. Only the three test roles are restored on every run.
for (const bucket of new Set(files.map(f => f.bucket))) {
  const existing = new Set(await listFiles(bucket));
  for (const file of files.filter(f => f.bucket === bucket && !existing.has(f.path))) {
    await result(db.storage.from(bucket).upload(file.path, file.bytes, { contentType:file.type, upsert:false }), "Upload to " + bucket);
  }
}
async function seedEmpty(table, rows) {
  const existing = await result(db.from(table).select("id").limit(1), "Check " + table);
  if (!existing.length) await result(db.from(table).insert(rows), "Seed " + table);
}

await seedEmpty("photos", photos);
await seedEmpty("project_images", images);
await seedEmpty("resume", [{filename:"development.pdf",storage_path:resume}]);
await seedEmpty("tunings", tunings);
const standard = await result(db.from("tunings").select("id").eq("name","Standard").maybeSingle(), "Read tuning");
const genre = "10000000-0000-4000-8000-000000000001";
const artist = "10000000-0000-4000-8000-000000000002";
const song = "10000000-0000-4000-8000-000000000003";
for (const [table, row] of [
  ["genres", {id:genre, name:"Practice"}],
  ["artists", {id:artist, name:"Demo Artist", genre_id:genre}],
  ["songs", {id:song, title:"Open Strings", artist_id:artist}],
  ["tabs", {id:"10000000-0000-4000-8000-000000000004", description:"Practice PDF",
    source_type:"file", source_value:tab, tuning_id:standard?.id ?? null, song_id:song}],
]) {
  await result(db.from(table).upsert(row, {onConflict:"id",ignoreDuplicates:true}), "Seed " + table);
}

for (const [index, name] of accounts.entries()) {
  const {email,password} = credentials[index];
  const existing = existingUsers[index];
  const user = existing ?? (await result(db.auth.admin.createUser({
    email, password, email_confirm:true, app_metadata:{fixture:name},
  }), "Create " + name)).user;
  await result(db.from("admin_roles").upsert({
    user_id:user.id, role:name === "guest" ? "guest-admin" : "full-admin",
  }), "Assign " + name);
  await result(db.from("onboarding_status").upsert({
    user_id:user.id, password_set_at:user.created_at,
  }, {onConflict:"user_id",ignoreDuplicates:true}), "Seed onboarding");
}
console.log("Development content ready. Three test identities use the private .local-dev/accounts.json file.");
