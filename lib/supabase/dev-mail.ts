import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import { createAdminClient } from "./admin";

// Offline delivery for the local test project only. Never return the token to
// the browser that requested the reset or put a message in a public folder.
export async function deliverTestLink(type: "invite" | "recovery", email: string) {
  if (process.env.NEXT_PUBLIC_APP_ENV !== "development" || process.env.RENDER ||
      process.env.APP_ENV !== "development" ||
      process.env.NEXT_PUBLIC_SITE_URL !== "http://localhost:3000") {
    return { error: "Local test mail is disabled here." };
  }
  if (typeof email !== "string" || !/^[a-z0-9._+-]{1,64}@example\.com$/i.test(email)) {
    return { error: "Use a synthetic address ending in @example.com." };
  }

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({ type, email });
  if (error || !data.properties?.hashed_token) {
    return { error: "Could not create the development link. Check the test account." };
  }

  const url = new URL("/auth/callback", process.env.NEXT_PUBLIC_SITE_URL);
  url.searchParams.set("type", type);
  url.searchParams.set("token_hash", data.properties.hashed_token);
  if (type === "recovery") url.searchParams.set("next", "/reset-password");
  const inbox = ".local-dev/inbox";
  await mkdir(inbox, { recursive: true, mode: 0o700 });
  await writeFile(`${inbox}/${type}.txt`, url.href + "\n", { mode: 0o600 });
  return { error: null };
}
