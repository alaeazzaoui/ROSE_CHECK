-- Passages des unités mobiles de mammographie (campagnes de dépistage).
-- Déjà inclus dans schema.sql pour une base neuve ; à appliquer à la main sur une base existante.
-- is_demo = true : donnée d'exemple, affichée avec la mention « Démo » dans l'application.

CREATE TABLE IF NOT EXISTS app.mobile_units (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city           text        NOT NULL,
  place          text        NOT NULL,
  start_date     date        NOT NULL,
  end_date       date        NOT NULL,
  opening_hours  text,
  campaign       text,
  walk_in        boolean     NOT NULL DEFAULT true,
  latitude       numeric(9, 6),
  longitude      numeric(9, 6),
  is_demo        boolean     NOT NULL DEFAULT false,
  is_active      boolean     NOT NULL DEFAULT true,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS mobile_units_dates_idx ON app.mobile_units (end_date, start_date) WHERE is_active;
DROP TRIGGER IF EXISTS mobile_units_updated ON app.mobile_units;
CREATE TRIGGER mobile_units_updated BEFORE UPDATE ON app.mobile_units
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
