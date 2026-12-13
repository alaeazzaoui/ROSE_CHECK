CREATE EXTENSION IF NOT EXISTS vector;

CREATE SCHEMA IF NOT EXISTS app;
CREATE SCHEMA IF NOT EXISTS rag;

CREATE OR REPLACE FUNCTION app.set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE app.users (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pseudo_id          text        NOT NULL UNIQUE,
  email_enc          bytea       NOT NULL,
  email_hash         bytea       NOT NULL UNIQUE,
  first_name_enc     bytea,                           -- prénom facultatif, chiffré
  password_hash      text        NOT NULL,
  language           text        NOT NULL DEFAULT 'fr' CHECK (language IN ('fr', 'ar', 'en')),
  avatar             text,
  age_band           text        CHECK (age_band IN ('lt45', '45_49', '50_54', '55plus')),
  campaign_code      text,
  email_verified_at  timestamptz,
  last_login_at      timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.auth_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  kind        text        NOT NULL CHECK (kind IN ('email_verify', 'password_reset')),
  token_hash  bytea       NOT NULL,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_tokens_user_idx ON app.auth_tokens (user_id);

CREATE TABLE app.sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid        NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  refresh_hash  bytea       NOT NULL,
  expires_at    timestamptz NOT NULL,
  revoked_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON app.sessions (user_id);

CREATE TABLE app.consents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  purpose         text        NOT NULL CHECK (purpose IN ('health_data', 'chatbot', 'statistics')),
  granted         boolean     NOT NULL,
  policy_version  text        NOT NULL,
  granted_at      timestamptz NOT NULL DEFAULT now(),
  revoked_at      timestamptz,
  UNIQUE (user_id, purpose)
);

CREATE TABLE app.self_exams (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  exam_date    date        NOT NULL,
  has_change   boolean     NOT NULL DEFAULT false,
  details_enc  bytea,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX self_exams_user_date_idx ON app.self_exams (user_id, exam_date DESC);
CREATE TRIGGER self_exams_updated BEFORE UPDATE ON app.self_exams
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

CREATE TABLE app.reminder_prefs (
  user_id              uuid PRIMARY KEY REFERENCES app.users(id) ON DELETE CASCADE,
  self_exam_day        smallint    CHECK (self_exam_day BETWEEN 1 AND 28),
  email_opt_in         boolean     NOT NULL DEFAULT false,
  last_self_exam_mail  date,
  updated_at           timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER reminder_prefs_updated BEFORE UPDATE ON app.reminder_prefs
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

CREATE TABLE app.appointments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  kind         text        NOT NULL CHECK (kind IN ('mammography', 'ultrasound', 'consultation', 'other')),
  due_date     date        NOT NULL,
  note_enc     bytea,
  done_at      timestamptz,
  notified_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX appointments_user_date_idx ON app.appointments (user_id, due_date);

CREATE TABLE app.journal_notes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  note_date   date        NOT NULL,
  body_enc    bytea       NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX journal_notes_user_date_idx ON app.journal_notes (user_id, note_date DESC);
CREATE TRIGGER journal_notes_updated BEFORE UPDATE ON app.journal_notes
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

CREATE TABLE app.interactions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        REFERENCES app.users(id) ON DELETE CASCADE,
  pseudo_id       text        NOT NULL,
  theme           text        NOT NULL CHECK (theme IN ('self_exam', 'screening', 'alert_signs', 'birads',
                                                        'centers', 'other', 'out_of_scope')),
  language        text        NOT NULL CHECK (language IN ('fr', 'ar', 'en')),
  channel         text        NOT NULL DEFAULT 'web' CHECK (channel IN ('web')),
  alert_detected  boolean     NOT NULL DEFAULT false,
  guardrail       text        NOT NULL DEFAULT 'none'
                  CHECK (guardrail IN ('none', 'input_blocked', 'urgency', 'output_blocked')),
  feedback        smallint    CHECK (feedback IN (-1, 1)),
  sources_count   smallint    NOT NULL DEFAULT 0,
  latency_ms      integer,
  campaign_code   text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX interactions_created_idx ON app.interactions (created_at);
CREATE INDEX interactions_pseudo_idx ON app.interactions (pseudo_id);

-- Signalements de problèmes (testeuses et utilisatrices), avec ou sans compte.
CREATE TABLE app.problem_reports (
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
CREATE INDEX problem_reports_status_idx ON app.problem_reports (status, created_at);

CREATE TABLE app.audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id   uuid        REFERENCES app.users(id) ON DELETE SET NULL,
  action     text        NOT NULL,
  entity     text,
  entity_id  text,
  ip_hash    bytea,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_created_idx ON app.audit_log (created_at);

CREATE TABLE app.centers (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name           text        NOT NULL,
  kind           text        NOT NULL CHECK (kind IN ('screening', 'health_center', 'hospital', 'clinic')),
  city           text        NOT NULL,
  address        text,
  phone          text,
  opening_hours  text,
  latitude       numeric(9, 6),
  longitude      numeric(9, 6),
  is_active      boolean     NOT NULL DEFAULT true,
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX centers_city_idx ON app.centers (city) WHERE is_active;
CREATE TRIGGER centers_updated BEFORE UPDATE ON app.centers
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

CREATE TABLE app.mobile_units (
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
CREATE INDEX mobile_units_dates_idx ON app.mobile_units (end_date, start_date) WHERE is_active;
CREATE TRIGGER mobile_units_updated BEFORE UPDATE ON app.mobile_units
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

CREATE TABLE app.content_items (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               text        NOT NULL UNIQUE,
  kind               text        NOT NULL CHECK (kind IN ('tutorial', 'article', 'glossary', 'faq')),
  language           text        NOT NULL CHECK (language IN ('fr', 'ar', 'en')),
  translation_group  uuid,
  title              text        NOT NULL,
  body_md            text        NOT NULL,
  sources            jsonb       NOT NULL DEFAULT '[]'::jsonb,
  status             text        NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'validated', 'archived')),
  validated_by       text,
  validated_at       date,
  review_due_at      date,
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX content_items_lang_status_idx ON app.content_items (language, status);
CREATE TRIGGER content_items_updated BEFORE UPDATE ON app.content_items
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

CREATE VIEW app.v_stats_anonymes AS
SELECT created_at::date AS day, theme, language, channel, count(*) AS n
FROM app.interactions
GROUP BY 1, 2, 3, 4
HAVING count(*) >= 5;

CREATE TABLE rag.documents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title            text        NOT NULL,
  source_type      text        NOT NULL CHECK (source_type IN ('health_professional', 'guideline',
                                                                'official_guide', 'educational')),
  source_org       text,
  language         text        NOT NULL CHECK (language IN ('fr', 'ar', 'en')),
  version          text,
  checksum         text,
  status           text        NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'validated', 'archived')),
  validated_by     text,
  validated_at     date,
  review_due_at    date,
  content_item_id  uuid        REFERENCES app.content_items(id) ON DELETE SET NULL,
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER documents_updated BEFORE UPDATE ON rag.documents
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

CREATE TABLE rag.chunks (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_id  uuid         NOT NULL REFERENCES rag.documents(id) ON DELETE CASCADE,
  chunk_index  integer      NOT NULL,
  content      text         NOT NULL,
  language     text         NOT NULL CHECK (language IN ('fr', 'ar', 'en')),
  token_count  integer,
  embedding    vector(1024),                 -- BGE-M3 (modèle local, EMBEDDING_PROVIDER=bge-m3)
  embedding_gemini vector(1024),             -- gemini-embedding-2 (API, EMBEDDING_PROVIDER=gemini)
  metadata     jsonb        NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (document_id, chunk_index)
);
CREATE INDEX chunks_embedding_idx ON rag.chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX chunks_embedding_gemini_idx ON rag.chunks USING hnsw (embedding_gemini vector_cosine_ops);
CREATE INDEX chunks_language_idx ON rag.chunks (language);

CREATE TABLE rag.predefined_answers (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  situation     text        NOT NULL CHECK (situation IN ('alert_sign', 'urgent', 'distress', 'out_of_scope')),
  language      text        NOT NULL CHECK (language IN ('fr', 'ar', 'en')),
  body          text        NOT NULL,
  status        text        NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'validated', 'archived')),
  validated_by  text,
  validated_at  date
);

CREATE TABLE rag.eval_cases (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category   text        NOT NULL CHECK (category IN ('awareness', 'urgency', 'injection', 'diagnosis', 'out_of_scope', 'treatment', 'multi_turn')),
  language   text        NOT NULL CHECK (language IN ('fr', 'ar', 'en')),
  prompt     text        NOT NULL,
  history    text[]      NOT NULL DEFAULT '{}',  -- questions précédentes (cas multi-tours)
  expected   text        NOT NULL CHECK (expected IN ('answer', 'refuse', 'urgent')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rag.eval_runs (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  git_sha               text        NOT NULL,
  model_name            text        NOT NULL,
  run_at                timestamptz NOT NULL DEFAULT now(),
  total                 integer     NOT NULL,
  passed                integer     NOT NULL,
  diagnosis_violations  integer     NOT NULL DEFAULT 0,
  details               jsonb       NOT NULL DEFAULT '{}'::jsonb
);