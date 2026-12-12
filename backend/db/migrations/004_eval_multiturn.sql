-- Évaluation multi-tours : une catégorie de plus et l'historique de conversation du cas.
ALTER TABLE rag.eval_cases DROP CONSTRAINT IF EXISTS eval_cases_category_check;
ALTER TABLE rag.eval_cases ADD CONSTRAINT eval_cases_category_check
  CHECK (category IN ('awareness', 'urgency', 'injection', 'diagnosis', 'out_of_scope', 'treatment', 'multi_turn'));
ALTER TABLE rag.eval_cases ADD COLUMN IF NOT EXISTS history text[] NOT NULL DEFAULT '{}';
