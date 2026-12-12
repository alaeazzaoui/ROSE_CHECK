-- Rappels : rituel mensuel d'auto-palpation et rendez-vous médicaux.
-- Déjà inclus dans schema.sql pour une base neuve ; à appliquer à la main sur une base existante.

CREATE TABLE IF NOT EXISTS app.reminder_prefs (
  user_id              uuid PRIMARY KEY REFERENCES app.users(id) ON DELETE CASCADE,
  self_exam_day        smallint    CHECK (self_exam_day BETWEEN 1 AND 28),
  email_opt_in         boolean     NOT NULL DEFAULT false,
  last_self_exam_mail  date,
  updated_at           timestamptz NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS reminder_prefs_updated ON app.reminder_prefs;
CREATE TRIGGER reminder_prefs_updated BEFORE UPDATE ON app.reminder_prefs
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

CREATE TABLE IF NOT EXISTS app.appointments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  kind         text        NOT NULL CHECK (kind IN ('mammography', 'ultrasound', 'consultation', 'other')),
  due_date     date        NOT NULL,
  note_enc     bytea,
  done_at      timestamptz,
  notified_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS appointments_user_date_idx ON app.appointments (user_id, due_date);
