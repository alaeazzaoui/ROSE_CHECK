-- Signalements de problèmes (testeuses et utilisatrices), avec ou sans compte.
CREATE TABLE IF NOT EXISTS app.problem_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        REFERENCES app.users(id) ON DELETE CASCADE,          -- NULL si envoyé sans être connectée
  interaction_id  uuid        REFERENCES app.interactions(id) ON DELETE SET NULL,  -- réponse du chatbot signalée (métadonnées seulement)
  category        text        NOT NULL CHECK (category IN ('wrong_answer', 'bug', 'display', 'account', 'other')),
  description_enc bytea       NOT NULL,                                            -- texte libre, chiffré (AES-GCM)
  page            text        NOT NULL DEFAULT '' CHECK (char_length(page) <= 200),
  language        text        NOT NULL CHECK (language IN ('fr', 'ar', 'en')),
  user_agent      text        NOT NULL DEFAULT '' CHECK (char_length(user_agent) <= 300),
  status          text        NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  resolved_at     timestamptz
);
CREATE INDEX IF NOT EXISTS problem_reports_status_idx ON app.problem_reports (status, created_at);
