-- A company can flag a catalog source for review. The row records who flagged it.
-- The app role still cannot update or delete catalog rows.

GRANT INSERT ON regulatory_changes TO calsite_app;
