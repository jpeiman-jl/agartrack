insert into public.settings (key, value)
values
  (
    'growth_benchmarks',
    '{
      "minimum_diameter_cm": 10,
      "minimum_inoculation_age_years": 5,
      "expected_height_cm_per_year": 80,
      "expected_diameter_cm_per_year": 1.2,
      "stale_update_days": 60,
      "poor_health_streak": 2,
      "species_expected_growth": {
        "Aquilaria crassna": {
          "height_cm_by_age_months": [[0, 40], [12, 150], [60, 560]],
          "diameter_cm_by_age_months": [[0, 0.5], [12, 1.5], [60, 12]]
        },
        "Aquilaria malaccensis": {
          "height_cm_by_age_months": [[0, 40], [12, 145], [60, 540]],
          "diameter_cm_by_age_months": [[0, 0.5], [12, 1.4], [60, 11]]
        },
        "Aquilaria subintegra": {
          "height_cm_by_age_months": [[0, 40], [12, 155], [60, 580]],
          "diameter_cm_by_age_months": [[0, 0.5], [12, 1.6], [60, 13]]
        }
      }
    }'::jsonb
  ),
  ('harvest_benchmark', '{"minimum_diameter_cm": 20, "minimum_age_years": 10}'::jsonb)
on conflict (key) do nothing;

insert into public.plots (
  id, name, location_name, lat, lng, area_sqm, planting_date, notes
)
values
  (
    'a1000000-0000-4000-8000-000000000001',
    'DEMO | Cebu Highlands Plot A',
    'Balamban, Cebu',
    10.5057,
    123.7154,
    12500,
    current_date - interval '6 years',
    'Demo plot; volcanic loam soil, approximately 430 m elevation.'
  ),
  (
    'a1000000-0000-4000-8000-000000000002',
    'DEMO | Bohol Hillside Plot B',
    'Batuan, Bohol',
    9.7652,
    124.1358,
    9800,
    current_date - interval '5 years',
    'Demo plot; clay-loam hillside soil, approximately 260 m elevation.'
  ),
  (
    'a1000000-0000-4000-8000-000000000003',
    'DEMO | Davao Agarwood Farm C',
    'Calinan, Davao City',
    7.1907,
    125.4553,
    18300,
    current_date - interval '4 years',
    'Demo plot; well-drained loam, approximately 180 m elevation.'
  ),
  (
    'a1000000-0000-4000-8000-000000000004',
    'DEMO | Palawan Coastal Plot D',
    'Puerto Princesa, Palawan',
    9.7392,
    118.7353,
    15400,
    current_date - interval '3 years',
    'Demo plot; sandy loam with inland drainage, approximately 35 m elevation.'
  )
on conflict (name) do nothing;

insert into public.trees (
  id, code, plot_id, species, planting_date, status
)
values
  (
    'b1000000-0000-4000-8000-000000000001',
    'DEMO-CEBU-A-0001',
    'a1000000-0000-4000-8000-000000000001',
    'Aquilaria malaccensis',
    current_date - interval '6 years',
    'growing'
  ),
  (
    'b1000000-0000-4000-8000-000000000002',
    'DEMO-CEBU-A-0002',
    'a1000000-0000-4000-8000-000000000001',
    'Aquilaria crassna',
    current_date - interval '4 years',
    'growing'
  ),
  (
    'b1000000-0000-4000-8000-000000000003',
    'DEMO-BOHOL-B-0001',
    'a1000000-0000-4000-8000-000000000002',
    'Aquilaria subintegra',
    current_date - interval '2 years',
    'growing'
  ),
  (
    'b1000000-0000-4000-8000-000000000004',
    'DEMO-DAVAO-C-0001',
    'a1000000-0000-4000-8000-000000000003',
    'Aquilaria malaccensis',
    current_date - interval '1 year',
    'growing'
  ),
  (
    'b1000000-0000-4000-8000-000000000005',
    'DEMO-PALAWAN-D-0001',
    'a1000000-0000-4000-8000-000000000004',
    'Aquilaria crassna',
    current_date - interval '3 months',
    'seedling'
  )
on conflict (code) do nothing;
