-- Prénom facultatif, affiché dans l'accueil (« Bonjour Amina »). Chiffré comme l'e-mail.
ALTER TABLE app.users ADD COLUMN IF NOT EXISTS first_name_enc bytea;
