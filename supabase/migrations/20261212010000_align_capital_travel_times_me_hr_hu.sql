-- =============================================================================
-- IDEMO MULTI-COUNTRY CAPITAL TRAVEL-TIME ALIGNMENT (ME / HR / HU)
-- Migration: 20261212010000_align_capital_travel_times_me_hr_hu.sql
--
-- Aligns all 90 non-Serbia recommendation records so travel_time and
-- travel_time_minutes are consistently calculated from each country capital:
--   - Montenegro (ME): Podgorica (42.4410, 19.2627)
--   - Croatia    (HR): Zagreb    (45.8150, 15.9819)
--   - Hungary    (HU): Budapest  (47.4979, 19.0402)
-- Serbia (RS) is explicitly untouched.
-- Zero media URLs or editorial copy modified (Principle 40 compliant).
-- Idempotent: safe to re-run.
-- =============================================================================

BEGIN;

-- MONTENEGRO (ME) — Capital: Podgorica
UPDATE public.recommendations SET travel_time = '~55 min from Podgorica', travel_time_minutes = 56 WHERE source_id = 'me-boka-01' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~50 min from Podgorica', travel_time_minutes = 48 WHERE source_id = 'me-boka-02' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~50 min from Podgorica', travel_time_minutes = 49 WHERE source_id = 'me-boka-03' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~1h 5m from Podgorica', travel_time_minutes = 66 WHERE source_id = 'me-boka-04' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~55 min from Podgorica', travel_time_minutes = 56 WHERE source_id = 'me-boka-05' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~45 min from Podgorica', travel_time_minutes = 44 WHERE source_id = 'me-budva-01' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~45 min from Podgorica', travel_time_minutes = 47 WHERE source_id = 'me-budva-02' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~45 min from Podgorica', travel_time_minutes = 45 WHERE source_id = 'me-budva-03' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~45 min from Podgorica', travel_time_minutes = 43 WHERE source_id = 'me-budva-04' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~45 min from Podgorica', travel_time_minutes = 45 WHERE source_id = 'me-budva-05' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~40 min from Podgorica', travel_time_minutes = 42 WHERE source_id = 'me-lovcen-01' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~35 min from Podgorica', travel_time_minutes = 34 WHERE source_id = 'me-lovcen-02' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~45 min from Podgorica', travel_time_minutes = 43 WHERE source_id = 'me-lovcen-03' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~50 min from Podgorica', travel_time_minutes = 49 WHERE source_id = 'me-lovcen-04' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~55 min from Podgorica', travel_time_minutes = 56 WHERE source_id = 'me-lovcen-05' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~1h 35m from Podgorica', travel_time_minutes = 95 WHERE source_id = 'me-durmitor-01' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~1h 35m from Podgorica', travel_time_minutes = 95 WHERE source_id = 'me-durmitor-02' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~1h 30m from Podgorica', travel_time_minutes = 90 WHERE source_id = 'me-durmitor-03' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~1h 10m from Podgorica', travel_time_minutes = 69 WHERE source_id = 'me-durmitor-04' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~1h 35m from Podgorica', travel_time_minutes = 93 WHERE source_id = 'me-durmitor-05' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~40 min from Podgorica', travel_time_minutes = 42 WHERE source_id = 'me-skadar-01' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~1h from Podgorica', travel_time_minutes = 58 WHERE source_id = 'me-skadar-02' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~55 min from Podgorica', travel_time_minutes = 55 WHERE source_id = 'me-skadar-03' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~15 min from Podgorica', travel_time_minutes = 15 WHERE source_id = 'me-skadar-04' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~40 min from Podgorica', travel_time_minutes = 39 WHERE source_id = 'me-skadar-05' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~50 min from Podgorica', travel_time_minutes = 48 WHERE source_id = 'me-ulcinj-01' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~1h 10m from Podgorica', travel_time_minutes = 69 WHERE source_id = 'me-ulcinj-02' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~1h 15m from Podgorica', travel_time_minutes = 77 WHERE source_id = 'me-ulcinj-03' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~1h 10m from Podgorica', travel_time_minutes = 70 WHERE source_id = 'me-ulcinj-04' AND country_code = 'ME';
UPDATE public.recommendations SET travel_time = '~1h 5m from Podgorica', travel_time_minutes = 66 WHERE source_id = 'me-ulcinj-05' AND country_code = 'ME';

-- CROATIA (HR) — Capital: Zagreb
UPDATE public.recommendations SET travel_time = '~7h 50m from Zagreb', travel_time_minutes = 470 WHERE source_id = 'hr-dubrovnik-01' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~7h 50m from Zagreb', travel_time_minutes = 472 WHERE source_id = 'hr-dubrovnik-02' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~7h 10m from Zagreb', travel_time_minutes = 429 WHERE source_id = 'hr-dubrovnik-03' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~6h 45m from Zagreb', travel_time_minutes = 407 WHERE source_id = 'hr-dubrovnik-04' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~6h 35m from Zagreb', travel_time_minutes = 396 WHERE source_id = 'hr-dubrovnik-05' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~5h 10m from Zagreb', travel_time_minutes = 311 WHERE source_id = 'hr-split-01' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~5h 10m from Zagreb', travel_time_minutes = 308 WHERE source_id = 'hr-split-02' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~5h 55m from Zagreb', travel_time_minutes = 355 WHERE source_id = 'hr-split-03' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~5h 35m from Zagreb', travel_time_minutes = 337 WHERE source_id = 'hr-split-04' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~6h 15m from Zagreb', travel_time_minutes = 373 WHERE source_id = 'hr-split-05' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~4h from Zagreb', travel_time_minutes = 241 WHERE source_id = 'hr-istria-01' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~3h 55m from Zagreb', travel_time_minutes = 236 WHERE source_id = 'hr-istria-02' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~3h 30m from Zagreb', travel_time_minutes = 211 WHERE source_id = 'hr-istria-03' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~3h 40m from Zagreb', travel_time_minutes = 219 WHERE source_id = 'hr-istria-04' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~4h from Zagreb', travel_time_minutes = 240 WHERE source_id = 'hr-istria-05' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~10 min walk from Zagreb', travel_time_minutes = 10 WHERE source_id = 'hr-zagreb-01' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~10 min walk from Zagreb', travel_time_minutes = 10 WHERE source_id = 'hr-zagreb-02' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~1h from Zagreb', travel_time_minutes = 59 WHERE source_id = 'hr-zagreb-03' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~45 min from Zagreb', travel_time_minutes = 43 WHERE source_id = 'hr-zagreb-04' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~1h 15m from Zagreb', travel_time_minutes = 73 WHERE source_id = 'hr-zagreb-05' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~2h 50m from Zagreb', travel_time_minutes = 169 WHERE source_id = 'hr-kvarner-01' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~2h 45m from Zagreb', travel_time_minutes = 167 WHERE source_id = 'hr-kvarner-02' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~2h 35m from Zagreb', travel_time_minutes = 157 WHERE source_id = 'hr-kvarner-03' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~3h 45m from Zagreb', travel_time_minutes = 223 WHERE source_id = 'hr-kvarner-04' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~3h from Zagreb', travel_time_minutes = 181 WHERE source_id = 'hr-kvarner-05' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~2h 10m from Zagreb', travel_time_minutes = 132 WHERE source_id = 'hr-zadar-01' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~4h from Zagreb', travel_time_minutes = 238 WHERE source_id = 'hr-zadar-02' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~4h 35m from Zagreb', travel_time_minutes = 273 WHERE source_id = 'hr-zadar-03' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~4h 40m from Zagreb', travel_time_minutes = 278 WHERE source_id = 'hr-zadar-04' AND country_code = 'HR';
UPDATE public.recommendations SET travel_time = '~3h 20m from Zagreb', travel_time_minutes = 201 WHERE source_id = 'hr-zadar-05' AND country_code = 'HR';

-- HUNGARY (HU) — Capital: Budapest
UPDATE public.recommendations SET travel_time = '~9 min walk from Budapest', travel_time_minutes = 9 WHERE source_id = 'hu-budapest-01' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~8 min from Budapest', travel_time_minutes = 8 WHERE source_id = 'hu-budapest-02' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~17 min walk from Budapest', travel_time_minutes = 17 WHERE source_id = 'hu-budapest-03' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~5 min from Budapest', travel_time_minutes = 5 WHERE source_id = 'hu-budapest-04' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~35 min from Budapest', travel_time_minutes = 37 WHERE source_id = 'hu-budapest-05' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~1h 45m from Budapest', travel_time_minutes = 107 WHERE source_id = 'hu-balaton-01' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~2h 20m from Budapest', travel_time_minutes = 138 WHERE source_id = 'hu-balaton-02' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~2h 40m from Budapest', travel_time_minutes = 158 WHERE source_id = 'hu-balaton-03' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~2h 5m from Budapest', travel_time_minutes = 125 WHERE source_id = 'hu-balaton-04' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~2h 35m from Budapest', travel_time_minutes = 156 WHERE source_id = 'hu-balaton-05' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~3h 5m from Budapest', travel_time_minutes = 187 WHERE source_id = 'hu-tokaj-01' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~3h 5m from Budapest', travel_time_minutes = 186 WHERE source_id = 'hu-tokaj-02' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~3h 25m from Budapest', travel_time_minutes = 206 WHERE source_id = 'hu-tokaj-03' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~3h 25m from Budapest', travel_time_minutes = 204 WHERE source_id = 'hu-tokaj-04' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~3h from Budapest', travel_time_minutes = 181 WHERE source_id = 'hu-tokaj-05' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~1h 50m from Budapest', travel_time_minutes = 108 WHERE source_id = 'hu-eger-01' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~1h 45m from Budapest', travel_time_minutes = 106 WHERE source_id = 'hu-eger-02' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~2h 15m from Budapest', travel_time_minutes = 134 WHERE source_id = 'hu-eger-03' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~2h 35m from Budapest', travel_time_minutes = 156 WHERE source_id = 'hu-eger-04' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~1h 10m from Budapest', travel_time_minutes = 68 WHERE source_id = 'hu-eger-05' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~2h 45m from Budapest', travel_time_minutes = 167 WHERE source_id = 'hu-pecs-01' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~2h 45m from Budapest', travel_time_minutes = 166 WHERE source_id = 'hu-pecs-02' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~3h 5m from Budapest', travel_time_minutes = 184 WHERE source_id = 'hu-pecs-03' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~2h 45m from Budapest', travel_time_minutes = 163 WHERE source_id = 'hu-pecs-04' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~3h 10m from Budapest', travel_time_minutes = 190 WHERE source_id = 'hu-pecs-05' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~1h 35m from Budapest', travel_time_minutes = 95 WHERE source_id = 'hu-gyor-01' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~1h 45m from Budapest', travel_time_minutes = 106 WHERE source_id = 'hu-gyor-02' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~1h 35m from Budapest', travel_time_minutes = 94 WHERE source_id = 'hu-gyor-03' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~3h from Budapest', travel_time_minutes = 182 WHERE source_id = 'hu-gyor-04' AND country_code = 'HU';
UPDATE public.recommendations SET travel_time = '~2h 40m from Budapest', travel_time_minutes = 161 WHERE source_id = 'hu-gyor-05' AND country_code = 'HU';

COMMIT;
