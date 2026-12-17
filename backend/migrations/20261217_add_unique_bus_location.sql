-- Bus Buddy: enforce one live-location row per bus.
-- Pre-migration checks performed against busbuddy_2_0_db:
--   duplicate non-NULL bus_id values: 0
--   NULL bus_id values: 0
--   bus_id foreign key to buses(id): confirmed
--
-- Review and back up the database before applying this migration.
-- This file is prepared for deployment; it has NOT been executed.

ALTER TABLE live_locations
  ADD CONSTRAINT uq_live_locations_bus_id UNIQUE (bus_id);
