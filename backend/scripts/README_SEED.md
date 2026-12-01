# AgarTrack sample data generator

`scripts/seed.py` creates demo Auth users and realistic, schema-valid plot, tree,
growth, photo, QR-scan, and benchmark rows. It uses only the existing schema;
it does not add tables or columns.

## Requirements and credentials

From `backend/`, install the development dependencies and configure a Supabase
project with the migrations applied:

```sh
python3.12 -m venv .venv
. .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
```

For the lightweight SQL fixture set, use the local Supabase CLI stack from the
repository root: `supabase start` followed by `supabase db reset`. The reset
recreates the local database, applies migrations, and runs `supabase/seed.sql`.
Do not use `db reset --remote` for a hosted project.

Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`FRONTEND_URL`, and `SEED_DEFAULT_PASSWORD` in `backend/.env`. The seed password
must be at least 12 characters. The service-role key and seed password are
server-only secrets; never put them in the frontend or commit `.env`.

The script refuses writes when `APP_ENV=production` or `ENVIRONMENT=production`.
It also protects the known AgarTrack production project ref. Only use
`--force` after explicitly verifying the target and accepting that it is
production.

## Run

```sh
python -m scripts.seed --size small --seed 42 --dry-run
python -m scripts.seed --size medium --seed 42
python -m scripts.seed --size large --seed 42 --with-photos
python -m scripts.seed --size medium --seed 42 --with-photos --photo-cap 300
python -m scripts.seed --size small --seed 42 --export-json
```

Sizes create respectively 1/3/8 plots, 3/8/25 investors, and 20/120/600 trees.
The generator batches PostgREST upserts by 500 rows. It uses natural-key
upserts for accounts, profiles, plots, trees, growth measurements, photos, and
scans, so repeating the same seed does not duplicate rows. User passwords are
updated to `SEED_DEFAULT_PASSWORD` on a repeat run.

The measurements use per-tree logistic curves, rainy-season multipliers,
per-tree grower variation, small noise, and a monotonic clamp. Cadence varies
between monthly, quarterly, yearly, and irregular. Scenario trees are listed
in the final output; the small dataset intentionally reuses three fast trees
for both the inoculation-candidate and harvest-projection scenarios, and three
slow trees for the stale-update scenario so that all eight scenarios fit in
the requested 20-tree size. Three guaranteed dead-tree examples mean the small
dataset has a higher dead-tree percentage; medium and large sizes add examples
to stay near the requested 3% rate.

Public tokens are random UUIDs because the existing schema stores `public_token`
as `uuid`; the schema cannot accept a 21-character NanoID. Existing tokens are
preserved when upserting. Tree codes use the `DEMO-` prefix, plots start with
`DEMO | `, and Auth emails end in `@agartrack.demo`. These exact markers are
used by reset; no unmarked account or record is selected.

## Photos and storage

`--with-photos` renders local WebP placeholders with Pillow, selecting about
60% of growth records and generating one to three photos per selected record
until `--photo-cap` (default 300). Originals are saved under
`scripts/sample_images/`; thumbnails are resized to 480 px and uploaded as
`<storage_path>.thumb.webp`, matching the API's private `growth-photos` bucket
path convention. Ensure the private bucket created by the migration exists.
Photos are small, generated offline, and are not real plantation photographs.

## Reset and recovery

```sh
python -m scripts.seed --size medium --seed 42 --reset
```

`--reset` deletes only `DEMO-%` trees, `DEMO | %` plots, their dependent photo
objects, and the exact `admin@agartrack.demo` / `investorN@agartrack.demo`
Auth accounts. Cascading foreign keys remove their dependent rows. It does not
delete settings because benchmark settings are shared application
configuration; defaults are inserted only if absent, never overwriting
customized values.

Supabase Auth, Postgres, and Storage are separate APIs rather than one
transaction. If a network/API error interrupts a run, the script reports the
failure and the safe cleanup command is to rerun with `--reset` against the
same project, followed by the desired seed command.

## Export and tests

`--export-json` writes generated rows to `seed_output.json` in the current
working directory. It excludes passwords and service credentials. This is
useful for front-end fixtures; treat exported sample profile and tree data as
local development artifacts.

Run the generator and insight tests with:

```sh
pytest tests/test_seed.py app/tests/test_insights.py
ruff check scripts tests app/services/insights.py
black --check scripts tests app/services/insights.py
```

`--dry-run` validates rows and prints counts, credentials (only if configured),
QR URLs, and scenario codes without making network writes or local image files.
