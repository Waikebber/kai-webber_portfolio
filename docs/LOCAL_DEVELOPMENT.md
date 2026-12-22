# Local development

In a configured checkout, run `npm run dev` from the repository root and open the [site](http://localhost:3000) or [admin login](http://localhost:3000/admin/login). Use `npm.cmd` if PowerShell blocks the npm script. Stop with Ctrl+C. Restart after changing configuration.

Next.js runs on this computer. Auth, Postgres and files live in a separate hosted Supabase development project. You need network access. All checkouts pointing there share data, uploads and test users.

## Start a fresh development environment

1. With Node 22 (tested on 22.19.0), run `npm ci` to install the [locked dependencies](../package-lock.json).
2. If `.env.local` is missing, copy [`.env.example`](../.env.example) to that path. Fill in the URL, publishable key and server secret from the approved development project privately. Keep the template's development mode and localhost origin. Remove conflicting shell variables.
3. Run `npm run dev:check`. It verifies the target, both keys, email login, closed registration and bucket visibility. If it fails, check the selected project and its availability, Auth settings and [database setup](../supabase/README.md). Resolve the mismatch before making changes.
4. Run `npm run dev`. It repeats the check and binds to localhost on port 3000. Free that port if occupied. Use the same hostname and port for callbacks.

## Test accounts and mail

Look for the **Development** badge. Open the ignored `.local-dev/accounts.json` privately or use its saved password manager entries. Keep passwords out of chat, logs and commits. A fresh clone needs the existing private credentials for a shared project. Only the first seed creates the file.

| Account in file order | Role | Expected destination |
| --- | --- | --- |
| Owner | `full-admin` | Dashboard |
| Admin | `full-admin` | Dashboard |
| Guest | `guest-admin` | Guitar Tabs |

Owner and Admin have the same permissions. Test users start without MFA. Use a disposable invite for enrollment, password changes and recovery so the shared logins keep working. Opening MFA setup can start enrollment. Any development authenticator is separate from the live account.

To try invitations, sign in as a full admin, open Users and invite a new address ending in `@example.com`. Open the one-time URL in `.local-dev/inbox/invite.txt` in a private window to keep the admin session separate. For an existing test address, use **Forgot password?** and open `.local-dev/inbox/recovery.txt`. Each file holds only the latest link of that type. Keep links private. Local delivery skips external email. Confirmation resends are disabled outside production.

## Configuration

The application uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for browser and cookie-aware clients. Privileged server operations use `SUPABASE_SECRET_KEY`. Auth redirects use `NEXT_PUBLIC_SITE_URL`. Any setting prefixed with `NEXT_PUBLIC_` can enter a browser bundle. Next derives `NEXT_PUBLIC_APP_ENV` from the [validated target](../scripts/environment.mjs). Keep secrets server-side.

## Validation

| Command | What it checks or changes |
| --- | --- |
| `npm run test:env` | Offline checks for target selection, unsafe overrides and preview settings. Some cases need a configured checkout. |
| `npm run typecheck` | Strict TypeScript checks without emitting files. |
| `npm run test:dev` | Uses the private accounts file to check logins and roles. Uploads temporary media and tests invitation, recovery and TOTP enrollment with a disposable user. Cleans up the test objects and user. |
| `npm run lint` | ESLint. The current ESLint 10 and React plugin combination can fail in `react/display-name` before reporting code findings. |
| `npm run build` and `npm start` | Build and serve the optimized app. Both check the target. Start also checks the build target matches. A local build still uses development data. Stop the dev server before serving on the same port. |
| `npm run db:seed` | Loads [development fixtures](../supabase/README.md) and restores the three test roles. Normal startup skips this. |
| `npm run db:reset` | **Destructive.** Clears shared development content and media after interactive confirmation, then seeds again. Accounts and MFA persist. |

## Deployment checks

For database changes, [compare migration history](../supabase/README.md#checking-migration-history) before release. Check the Supabase workflow on the merge commit separately from the Render application deployment.

The [target check](../scripts/environment.mjs) restricts production to the approved Render service, branch and origins. A preview requires development credentials and its own Render callback origin. Local mail delivery is unavailable on previews.

Keep automatic PR previews off until production variables are excluded from the entire preview build and runtime. [Render service previews](https://render.com/docs/service-previews) can inherit settings before the application's checks run.
