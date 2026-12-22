# Database setup and migrations

The app uses a hosted development project. Normal startup only needs [local configuration](../docs/LOCAL_DEVELOPMENT.md). An existing project with its schema and fixtures already loaded needs no setup SQL or reseeding.

## Start from an empty project

1. Check the target and migration history. On an empty Supabase project, apply all [migrations](migrations/) in timestamp order, starting with the [baseline](migrations/20261221042239_portfolio_baseline.sql). The resulting schema includes eleven application tables, grants, row-level policies, a guest role trigger, a photo ordering function and five buckets. The individual SQL folders and [old checklist](schema.sql) are historical references.
2. Configure hosted Auth separately. Enable email/password login and TOTP, disable public and anonymous signup, and use the localhost site and callback URLs in [config.toml](config.toml). The CLI settings do not change hosted Auth. Invitations provision guests by default.
3. Configure the development keys in the ignored `.env.local`. A replacement project needs a reviewed update to the approved development origin fingerprint in [environment.mjs](../scripts/environment.mjs). It is a SHA-256 digest of the exact project URL without a trailing slash. Keep keys out of the fingerprint and repository.
4. Run `npm run dev:check`, restore the private media snapshot and run `npm run db:seed`. Verify with `npm run test:dev`. The seed and test scripts accept only the approved development backend and localhost.

## Updating an existing database

**Never replay the baseline on an existing deployment.** The timestamp at the start of each [migration filename](migrations/) is its version. Create each change once with `supabase migration new <name>` and commit the generated file. Use that same file and version in every environment. Creating the same SQL independently in two projects can give it different versions.

1. Start from current `main`. Check the target project and compare its applied versions with Git before making changes.
2. Review the pending SQL and test it on the isolated development project. Keep applied migration files intact. Make corrections in a later migration.
3. Review the Supabase Preview check on the PR and the deployment check on the merge commit. The Supabase GitHub integration can apply pending migrations on `main` independently of the Render build. Keep the schema compatible with the running app during rollout.

### Checking migration history

With an authenticated Supabase CLI v3, replace `PROJECT_REF` with the intended project reference. The dry run lists pending files without applying SQL or updating Vault.

```sh
supabase migration list --remote=PROJECT_REF
supabase db push --remote=PROJECT_REF --dry-run --skip-vault
```

Alternatively, run this read-only query in the project's SQL editor and compare the output with the filenames in the Git commit being deployed.

```sql
select version, name
from supabase_migrations.schema_migrations
order by version;
```

If **Remote migration versions not found in local migrations directory** appears, stop before pushing. Check the project, branch and migrations directory. Recover missing files from Git or the original migration SQL. Compare the actual schema, grants, policies, functions and any data changes before treating two versions as equivalent.

If only the tracking records are wrong, preserve a private copy of the history and review the specific versions for [migration repair](https://supabase.com/docs/reference/cli/supabase-migration-repair). Repair changes the ledger only. Matching versions alone cannot prove that permissions or database contents match. Repeat both checks and verify the [Supabase workflow](https://supabase.com/docs/guides/deployment/branching/github-integration) on the intended commit. A fully deployed project should have no pending or remote-only versions.

## Fixtures and private files

- `.local-dev/public/` contains the manifest and numbered copies of the gallery, project images, portrait and project PDF. Restore the complete folder from a trusted private copy. A clone does not contain it. The seed generates a sample résumé and private practice PDF and reads [reference tunings](seed/tunings.json).
- [snapshot.mjs](../scripts/snapshot.mjs) is a separate, explicit one-time read of published material. It reads the original project URL and publishable key from the ignored `.env.local.pre-dev-backup`, validates the source and fetches only public gallery and project metadata and files. It replaces the local snapshot. Startup, seed and reset never run this import. Keep live secrets out of new checkouts.
- The first seed generates passwords for three synthetic users in `.local-dev/accounts.json`. Save the logins privately. Restore the same file for subsequent checkouts using that backend. Seeding fills empty content tables, adds missing practice records and files, and restores the three test roles. It leaves existing passwords and MFA intact.
- Local test messages live in `.local-dev/inbox/`. See [test accounts and mail](../docs/LOCAL_DEVELOPMENT.md#test-accounts-and-mail). Treat these files like credentials. Keep the whole `.local-dev/` tree private.

## Reset development content

**This affects every checkout using the shared development project.** Back up any development work you intend to keep. Run `npm run db:reset` in an interactive terminal and verify the project in the prompt. The command validates the environment and local fixtures before asking for confirmation.

It removes gallery, résumé, project, guitar and tuning data, clears recent tabs and removes all files in the five app buckets. It then seeds the fixtures again. The schema, Auth users, onboarding history and MFA survive. Storage and Postgres changes are separate operations. After an interruption inspect both before retrying.
