// Integration smoke test for the hosted development project. Inputs are local
// fixtures, and neither the credentials nor session tokens are written to logs.
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { checkEnvironment } from "./check-environment.mjs";

function check(ok, message) {
  if (!ok) throw Error(message);
}
check(await checkEnvironment() === "development", "Only run against local development.");
const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key, SUPABASE_SECRET_KEY: secret } = process.env;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, secret, options);
const fixtures = JSON.parse(await readFile(".local-dev/accounts.json", "utf8"));
const clients = [];
for (const [index, name] of ["owner", "admin", "guest"].entries()) {
  const client = createClient(url, key, options);
  const {data, error} = await client.auth.signInWithPassword(fixtures[index]);
  check(!error && data.user?.app_metadata.fixture === name, name + " sign-in failed");
  const {data: roles} = await client.from("admin_roles").select("role");
  check(roles?.length === 1 && roles[0].role === (index === 2 ? "guest-admin" : "full-admin"), name + " role mismatch");
  clients.push(client);
  console.log(name + " sign-in and role isolation passed");
}

const path = "smoke-" + randomUUID() + ".png";
const photo = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
const photos = admin.storage.from("photos");
check(!(await photos.upload(path, photo, {contentType:"image/png"})).error, "Photo upload failed");
try {
  const {data} = await photos.download(path);
  check(data && photo.equals(Buffer.from(await data.arrayBuffer())), "Photo round trip failed");
} finally {
  check(!(await photos.remove([path])).error, "Test photo cleanup failed");
}
const docs = admin.storage.from("docs");
const pdf = await docs.download("resume/development.pdf");
check(pdf.data, "Sample resume missing");
const temp = "resume/smoke-" + randomUUID() + ".pdf";
check(!(await docs.upload(temp, pdf.data)).error, "Sample upload failed");
try {
  check(!(await docs.update(temp, pdf.data)).error, "Sample replacement failed");
} finally {
  check(!(await docs.remove([temp])).error, "Sample cleanup failed");
}
console.log("Development photo and sample PDF storage passed");

const email = "smoke-" + randomUUID() + "@example.com";
const invite = await admin.auth.admin.generateLink({type:"invite",email});
check(!invite.error && invite.data.user, "Development invite generation failed");
const invitedId = invite.data.user.id;
try {
  const client = createClient(url,key,options);
  const verified = await client.auth.verifyOtp({type:"invite",token_hash:invite.data.properties.hashed_token});
  check(verified.data.user?.id === invitedId, "Invite verification failed");
  const guest = await client.from("admin_roles").select("role").single();
  check(guest.data?.role === "guest-admin", "Invite did not create a guest");
  const recovery = await admin.auth.admin.generateLink({type:"recovery",email});
  check(!recovery.error, "Recovery generation failed");
  const recovered = await client.auth.verifyOtp({type:"recovery",token_hash:recovery.data.properties.hashed_token});
  check(recovered.data.user?.id === invitedId, "Recovery verification failed");
  const factor = await client.auth.mfa.enroll({factorType:"totp"});
  check(factor.data?.id, "TOTP enrollment failed");
  console.log("Disposable guest invite, recovery and TOTP enrollment passed");
} finally {
  check(!(await admin.auth.admin.deleteUser(invitedId)).error, "Disposable account cleanup failed");
}
for (const client of clients) await client.auth.signOut({scope:"local"});
