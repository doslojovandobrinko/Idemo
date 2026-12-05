-- Migration: 20261205050000_recommendations_mood_orbit_coordinates.sql
-- Objective: Add authoritative Mood Orbit coordinate columns (coordinate_x, coordinate_y)
--            to public.recommendations (IDEMO Principle 36 — Single Source of Truth)
--            and backfill all 192 canonical Serbia recommendations by source_id.
--
-- Axis convention:
--   coordinate_x: -5.0 (Hedonist)  <--> +5.0 (Adventurer)
--   coordinate_y: -5.0 (Nature)    <--> +5.0 (Urban)
--
-- Safety & Rollback:
--   - Additive and idempotent (ADD COLUMN IF NOT EXISTS, guarded CHECK constraints).
--   - Does not modify RLS policies, permissions, or updated_at timestamps.
--   - Rollback (if ever required):
--       ALTER TABLE public.recommendations
--         DROP CONSTRAINT IF EXISTS recommendations_coordinate_x_range_check,
--         DROP CONSTRAINT IF EXISTS recommendations_coordinate_y_range_check,
--         DROP COLUMN IF EXISTS coordinate_x,
--         DROP COLUMN IF EXISTS coordinate_y;

BEGIN;

ALTER TABLE public.recommendations
  ADD COLUMN IF NOT EXISTS coordinate_x DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS coordinate_y DOUBLE PRECISION;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'recommendations_coordinate_x_range_check'
      AND conrelid = 'public.recommendations'::regclass
  ) THEN
    ALTER TABLE public.recommendations
      ADD CONSTRAINT recommendations_coordinate_x_range_check
      CHECK (coordinate_x IS NULL OR (coordinate_x >= -5.0 AND coordinate_x <= 5.0));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'recommendations_coordinate_y_range_check'
      AND conrelid = 'public.recommendations'::regclass
  ) THEN
    ALTER TABLE public.recommendations
      ADD CONSTRAINT recommendations_coordinate_y_range_check
      CHECK (coordinate_y IS NULL OR (coordinate_y >= -5.0 AND coordinate_y <= 5.0));
  END IF;
END
$$;

COMMENT ON COLUMN public.recommendations.coordinate_x IS
  'Mood Orbit X-axis coordinate: -5.0 (Hedonist) to +5.0 (Adventurer).';
COMMENT ON COLUMN public.recommendations.coordinate_y IS
  'Mood Orbit Y-axis coordinate: -5.0 (Nature) to +5.0 (Urban).';

WITH mood_coords(source_id, coordinate_x, coordinate_y) AS (
  VALUES
    ('1', 2.0, -4.0),
    ('5', -2.0, -3.0),
    ('12', 2.0, -3.5),
    ('13', 3.5, -3.5),
    ('18', -0.5, -4.0),
    ('26', 3.0, -4.5),
    ('32', 1.0, -4.0),
    ('46', 2.0, -3.0),
    ('48', 4.0, -4.5),
    ('62', 1.5, -3.0),
    ('75', 2.5, -4.0),
    ('76', 0.0, -4.0),
    ('77', 1.5, -3.5),
    ('78', 0.0, -2.0),
    ('79', 1.0, -3.5),
    ('80', -1.0, -0.5),
    ('81', 4.0, -4.0),
    ('82', 0.0, -2.5),
    ('84', 3.0, 2.5),
    ('85', 3.5, -4.0),
    ('2', 0.0, -1.5),
    ('7', -2.0, 3.5),
    ('16', 0.0, -0.5),
    ('17', -1.5, -2.0),
    ('19', -1.5, -1.0),
    ('20', -1.5, 0.0),
    ('36', -2.0, 0.0),
    ('38', -1.0, -2.5),
    ('44', -1.5, -1.5),
    ('45', -1.5, 2.5),
    ('49', -3.5, 0.5),
    ('54', -3.0, 3.5),
    ('56', -2.5, 1.0),
    ('67', -2.5, 0.5),
    ('PKG-028', -1.5, 0.8),
    ('149', -2.0, 3.0),
    ('150', -1.5, 2.5),
    ('151', -2.0, 2.0),
    ('152', -2.5, 3.5),
    ('153', -1.2, 2.8),
    ('154', -2.5, 3.0),
    ('9', -0.5, -2.5),
    ('10', -0.5, 2.5),
    ('11', -1.5, -2.5),
    ('25', -1.5, -0.5),
    ('27', -3.5, 2.5),
    ('29', -1.5, 3.0),
    ('33', -2.5, 2.5),
    ('37', -2.0, 3.5),
    ('42', -0.5, 3.5),
    ('47', -1.5, 2.0),
    ('52', -2.5, -1.5),
    ('58', 0.0, 2.0),
    ('63', -2.5, -1.5),
    ('70', 0.5, 1.5),
    ('72', -3.0, 0.0),
    ('101', -1.5, 3.0),
    ('155', -0.8, -2.2),
    ('156', 0.2, -1.2),
    ('157', -2.0, -2.2),
    ('158', -1.5, -2.0),
    ('159', -0.5, -1.8),
    ('160', -1.5, -3.5),
    ('161', -1.5, -2.5),
    ('162', 0.0, -1.0),
    ('163', -1.5, -1.8),
    ('164', -1.5, -3.0),
    ('6', -1.5, 2.5),
    ('8', 0.5, -2.5),
    ('21', -1.5, -3.0),
    ('22', -1.0, -2.5),
    ('30', -1.0, -3.0),
    ('34', -1.5, 1.5),
    ('50', -3.5, -3.0),
    ('55', -2.5, -0.5),
    ('57', -0.5, -2.0),
    ('59', -2.5, -2.0),
    ('64', 0.5, -1.5),
    ('65', 1.5, 2.5),
    ('66', -2.5, -1.0),
    ('68', 1.5, 2.5),
    ('69', -1.5, 3.0),
    ('74', -2.0, 1.5),
    ('83', 2.5, -3.5),
    ('96', -2.0, 1.5),
    ('97', 2.0, 2.5),
    ('PKG-006', 3.5, -3.0),
    ('PKG-007', -1.0, -1.0),
    ('PKG-008', 1.5, -4.0),
    ('PKG-016', -1.5, 2.0),
    ('PKG-017', 2.8, -4.2),
    ('PKG-018', 1.8, -1.8),
    ('PKG-024', -3.0, -2.5),
    ('4', -3.0, -2.0),
    ('28', -1.0, -3.5),
    ('40', -3.5, -1.5),
    ('61', -3.0, -3.5),
    ('73', -1.5, -3.0),
    ('14', -3.5, 3.0),
    ('15', -2.5, 3.5),
    ('24', -4.0, -3.5),
    ('35', -4.0, 2.5),
    ('43', -3.0, -1.0),
    ('53', -3.0, -2.5),
    ('86', -4.0, -2.5),
    ('87', -2.0, 2.5),
    ('88', -5.0, -3.5),
    ('89', -4.5, 2.5),
    ('90', -3.5, -3.5),
    ('91', -5.0, 2.5),
    ('92', -2.5, -2.0),
    ('93', -3.5, -2.0),
    ('94', -3.5, -2.5),
    ('95', -5.0, -2.5),
    ('3', 3.5, 2.5),
    ('23', 2.5, 1.0),
    ('31', 2.5, 2.5),
    ('39', 4.0, 2.5),
    ('41', -3.5, 3.0),
    ('51', 0.5, 2.5),
    ('60', -1.5, 3.0),
    ('71', -0.5, 1.5),
    ('98', 2.5, 2.5),
    ('99', 2.5, 3.0),
    ('100', 1.5, 0.0),
    ('102', 0.5, 2.5),
    ('103', 5.0, -4.0),
    ('104', 5.0, -5.0),
    ('105', 4.0, -5.0),
    ('106', 5.0, -5.0),
    ('107', 4.0, -3.0),
    ('108', 3.0, -3.0),
    ('109', 3.0, -2.0),
    ('110', 2.0, -3.0),
    ('111', 1.0, -5.0),
    ('112', 3.0, -3.5),
    ('113', 1.5, -3.0),
    ('114', 1.0, -3.0),
    ('115', 2.5, -2.5),
    ('116', 0.0, -3.0),
    ('117', 5.0, -2.0),
    ('118', -3.0, 2.0),
    ('119', 0.5, 0.5),
    ('120', 2.0, 2.0),
    ('121', 0.0, 3.0),
    ('122', -1.0, 3.0),
    ('123', -2.0, 3.0),
    ('124', -2.0, 5.0),
    ('125', 1.0, 3.0),
    ('126', 2.0, 4.0),
    ('127', 1.0, -1.5),
    ('128', -1.5, -2.0),
    ('129', 1.5, -1.5),
    ('130', 0.0, 5.0),
    ('131', 1.0, 4.0),
    ('132', -2.0, -1.5),
    ('133', -1.5, -1.5),
    ('134', -2.0, -1.5),
    ('135', -2.5, 1.5),
    ('136', -2.5, -1.5),
    ('137', -2.0, -1.5),
    ('138', -1.5, -1.5),
    ('139', -0.5, -2.0),
    ('140', -2.0, 0.5),
    ('141', -1.0, -2.0),
    ('142', -2.5, -1.2),
    ('143', 0.0, 5.0),
    ('144', -2.0, 4.0),
    ('145', -1.5, -2.5),
    ('146', -2.5, -3.5),
    ('147', -2.5, -3.0),
    ('148', -0.5, -2.0),
    ('rec-draft-zestival-uzice', -2.0, 2.0),
    ('F1-01', 3.5, -4.0),
    ('F1-02', 4.0, -4.5),
    ('F1-03', 4.2, -4.2),
    ('F1-04', 2.5, -3.5),
    ('F1-05', 3.8, -4.2),
    ('F1-06', 3.2, -3.8),
    ('F1-07', 2.8, -3.6),
    ('F1-08', 3.4, -4.0),
    ('F1-09', 3.0, -4.0),
    ('F1-10', 3.6, -3.9),
    ('G-01', -2.5, -1.5),
    ('G-02', -2.0, -1.0),
    ('G-03', -1.5, 0.8),
    ('G-04', -2.2, 1.2),
    ('G-05', -1.8, -0.5),
    ('G-06', 1.5, -3.0),
    ('G-07', -2.8, 2.0),
    ('G-08', -2.0, 0.5),
    ('G-10', 1.0, -3.5)
)
UPDATE public.recommendations AS r
SET
  coordinate_x = m.coordinate_x,
  coordinate_y = m.coordinate_y
FROM mood_coords AS m
WHERE r.source_id = m.source_id;

COMMIT;
