-- Journal : notes personnelles chiffrées (ressenti, symptôme, question pour le médecin).
-- Déjà inclus dans schema.sql pour une base neuve ; à appliquer à la main sur une base existante.

CREATE TABLE IF NOT EXISTS app.journal_notes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  note_date   date        NOT NULL,
  body_enc    bytea       NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS journal_notes_user_date_idx ON app.journal_notes (user_id, note_date DESC);
DROP TRIGGER IF EXISTS journal_notes_updated ON app.journal_notes;
CREATE TRIGGER journal_notes_updated BEFORE UPDATE ON app.journal_notes
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
