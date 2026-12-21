# Kai Webber — Personal Portfolio Website

Welcome to the source code for my personal portfolio. A dark-first, scroll-snap single-page site with a photography gallery and a hidden admin panel for content management.

**Live:** [www.kaiwebber.com](https://www.kaiwebber.com)

---

## Project Structure

```
app/
├──page.tsx
├──photography/        # Photography gallery (region overview, grid, accordion viewer)
├──admin/              # Hidden admin panel (login, dashboard, photos, resume)
└──api/                # Server-side API routes (photos, resume)
components/
├──admin/
├──experience/
├──photography/
├──projects/
├──sections/
└──skills/
hooks/                # Custom React hooks (admin state, photo upload, auth)
lib/                  # Supabase clients, data helpers, storage utils
scripts/              # Environment checks, development fixtures and tests
supabase/             # Database schema and migrations
```

---

## Stack

- **Framework** — Next.js 16 (App Router)
- **Language** — TypeScript
- **Styling** — Tailwind CSS
- **Animations** — Framer Motion
- **Database & Storage** — Supabase (PostgreSQL + object storage)
- **Auth** — Supabase Auth with MFA (TOTP)
- **Design** — Figma

---

## Local Development

Use Node.js 22 and npm. Run `npm ci` in a fresh checkout. Copy [`.env.example`](.env.example) to `.env.local` and fill in the approved development project's URL and keys privately. The app uses a separate hosted Supabase project for development. See [first-time setup](docs/LOCAL_DEVELOPMENT.md) for access and [database setup](supabase/README.md) for fixtures.

```bash
npm run dev
```

The startup check verifies the development backend. Open the [local site](http://localhost:3000) or [admin login](http://localhost:3000/admin/login). Check for the **Development** badge and sign in with a [test account](docs/LOCAL_DEVELOPMENT.md#test-accounts-and-mail). Keep live credentials out of local development.

---

## License

Code is MIT licensed.
All content, writing, and photography ©Kai Webber. All rights reserved.
