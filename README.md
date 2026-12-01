# AgarTrack

AgarTrack tracks agarwood plantation trees, measurements, field photos, investor assignments, and public QR records. The project is split into a Next.js web application, a FastAPI API, and Supabase (Postgres, Auth, and private Storage).

## Architecture

```text
Browser ── Supabase Auth (email/password; anon key) ──┐
   │                                                  │
   └── bearer JWT ── FastAPI /api/v1 ── service role ─┴── Supabase Postgres + Storage
                    ├── role and ownership checks
                    ├── admin and investor APIs
                    └── rate-limited, field-allowlisted QR pages
```

The service-role key is for the backend only. The API verifies bearer JWTs and checks the user's profile role; database RLS is an additional authorization boundary. Public QR pages use a non-guessable tree or plot token and return a restricted projection, never investor contact or financial data. Growth record changes are preserved in `growth_record_revisions`.

## Folder structure

```text
backend/                 FastAPI application, tests, requirements, Dockerfile
frontend/                Next.js App Router application and Dockerfile
supabase/migrations/     PostgreSQL schema, RLS, Storage policies
supabase/seed.sql        Demo settings, plot, and trees
docker-compose.yml       Local container stack
docker-compose.prod.yml  Published-image stack
```

## Local setup

Requirements: Python 3.12, Node.js 20, npm, and a Supabase project. Docker users can skip to [Run with Docker](#run-with-docker).

1. Copy the example environment files and fill them with your Supabase project values:

   ```sh
   cp .env.example .env
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

   Keep `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_JWT_SECRET` in `backend/.env` only. Never expose them in browser variables or commit populated environment files.

2. For a local Supabase CLI stack, run `supabase start` and then `supabase db reset`; this recreates the local database, applies migrations, and loads `supabase/seed.sql` plus `supabase/seed_blog.sql`. For a hosted project, link the project and apply migrations with `supabase db push`. Do not run `db reset --remote` against a hosted database. Run either seed file manually in the SQL Editor only when you intentionally want those demo records in the hosted project.

   For larger development datasets with demo Auth users, generated growth histories, photos, and QR scans, follow [the sample data generator guide](./backend/scripts/README_SEED.md). Its `--reset` mode is scoped to explicitly marked demo rows.

3. Configure Supabase Auth:
   - Enable email/password sign-in.
   - For local testing, turn off email confirmation or confirm the test account.
   - Set the frontend site URL and redirect allowlist to your frontend origin.
   - Ensure the project URL, anon key, service-role key, and JWT secret match the environment files.

4. Start the API:

   ```sh
   cd backend
   python3.12 -m venv .venv
   . .venv/bin/activate
   pip install -r requirements-dev.txt
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```

   API docs are available at <http://localhost:8000/docs>, and the health check is <http://localhost:8000/health>.

5. Start the frontend in another terminal:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

   Visit <http://localhost:3000>. Set `NEXT_PUBLIC_API_URL=http://localhost:8000`, `NEXT_PUBLIC_SITE_URL=http://localhost:3000`, and the public Supabase URL/key in `frontend/.env`. `BACKEND_INTERNAL_URL` is used by the marketing page's cached public stats request; use `http://localhost:8000` for a host-based frontend. Set `CORS_ORIGINS` in `backend/.env` to the frontend origin, including its port.

### Supabase setup and first admin

Create the initial account in Supabase Dashboard → Authentication → Users (or use the application's email/password signup policy if one is enabled). Then promote that user from the SQL Editor, replacing the email:

```sql
update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id
  and u.email = 'admin@example.com';
```

The profile row must exist before promotion. Add it if the account setup did not create one:

```sql
insert into public.profiles (id, full_name, role)
select id, coalesce(raw_user_meta_data->>'full_name', email), 'admin'
from auth.users
where email = 'admin@example.com'
on conflict (id) do update set role = 'admin';
```

For investor accounts, create a profile with role `investor`, then an `investors` row referencing that profile. Assign trees to the resulting investor record through the admin tools. The demo seed includes an unassigned plot and sample trees; sample measurements can be entered in the admin UI.

## Admin workflow

1. Sign in as an admin and create a plot, then add a tree with a unique tree code.
2. Create/prepare the investor account and assign that investor to the tree.
3. Open the tree record and add a dated height, diameter, health, and inoculation update. Attach one or more field photos; uploads are validated and stored privately.
4. Open **QR labels** to download a QR image or open the restricted public tree page. Print the label and attach it to the tree/plot.
5. Investors can sign in to view their assigned trees and update history. Anyone scanning a QR code can see only the limited public tree record.

Edits and deletions to growth records retain the previous values and action in the revision audit table. Configure growth benchmarks in Admin → Settings.

## Public marketing pages

The marketing site is available at `/`, `/about`, and `/blog`; `/journey-demo` is an isolated preview of the scroll-driven tree story. The About contact form posts to `POST /api/v1/public/contact`, is rate-limited, and uses a honeypot field. Apply `supabase/migrations/202611300004_contact_messages.sql` before enabling submissions; only the backend service role can insert messages.

The blog uses `supabase/migrations/202611300005_blog_posts.sql`. Local `supabase db reset` loads six original sample articles from `supabase/seed_blog.sql`, with generated SVG covers under `frontend/public/blog/covers/`. Admins manage Markdown, tags, status, SEO, and uploaded covers at `/admin/blog`. `GET /api/v1/public/blog` and `GET /api/v1/public/blog/{slug}` serve published posts; `GET /blog/rss.xml` serves the feed.

For immediate cache refresh after publish/edit/delete, configure the same random `BLOG_REVALIDATE_SECRET` in the root `.env`, `backend/.env`, and `frontend/.env`. In Docker, Compose sends requests to `http://frontend:3000/api/revalidate`. For host-based local development, set `BLOG_REVALIDATE_URL=http://localhost:3000/api/revalidate` in `backend/.env`. Without a shared secret and reachable URL, ISR refreshes within five minutes.

About-page milestones, team details, and home-page testimonials are clearly marked placeholders and must be replaced with verified, approved content. The CITES note is a drafting reminder; verify species-specific listings and legal wording with counsel before publication.

## Docker

Copy and populate `backend/.env` and `frontend/.env`; also set the public build-time values in root `.env` (copy `.env.example`). Set `NEXT_PUBLIC_SITE_URL` to the canonical public frontend origin so the marketing QR demo points to the right host. Compose supplies `BACKEND_INTERNAL_URL=http://backend:8000` for server-side requests between containers. Then run:

```sh
docker compose up --build
```

The frontend is at <http://localhost:3000> and API docs at <http://localhost:8000/docs>. Both services have health checks and run on the `agartrack` network.

Build and publish versioned images to Docker Hub:

```sh
docker build -t <dockerhub-user>/agartrack-backend:1.0.0 ./backend
docker build --build-arg NEXT_PUBLIC_SITE_URL=https://your-domain.example -t <dockerhub-user>/agartrack-frontend:1.0.0 ./frontend
docker push <dockerhub-user>/agartrack-backend:1.0.0
docker push <dockerhub-user>/agartrack-frontend:1.0.0
```

For a deployment host, set `DOCKERHUB_USER`, `IMAGE_TAG`, `FRONTEND_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, and `BACKEND_INTERNAL_URL` in the root environment and configure `backend/.env` and `frontend/.env` with the production Supabase values. Set `CORS_ORIGINS` in `backend/.env` to the browser-facing frontend origin. `NEXT_PUBLIC_SITE_URL` is compiled into the frontend image at build time; `BACKEND_INTERNAL_URL` should resolve to the API service on the Docker network. Start the published images with:

```sh
docker compose -f docker-compose.prod.yml up -d
```

The frontend's `NEXT_PUBLIC_*` values are compiled into its static bundle at image-build time. Set the desired production values when building the frontend image.

## Tests and checks

Backend tests and lint (install development tools from `requirements-dev.txt`):

```sh
cd backend
pytest
ruff check .
black --check .
```

Frontend checks:

```sh
cd frontend
npm run typecheck
npm run lint
npm run build
```
