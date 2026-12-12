# RoseCheck — frontend

Interface React + TypeScript + Vite. Voir le [README principal](../README.md) pour l'installation complète.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # vérification TypeScript + build de production dans dist/
npm run lint
```

- `src/pages/` : une page par route (voir `src/App.tsx`, qui sépare les routes publiques et celles réservées aux comptes).
- `src/lib/api.ts` : tous les appels à l'API ; traduit les codes d'erreur et gère les sessions expirées.
- `src/i18n/` : traductions `fr.json`, `ar.json`, `en.json`. Toute nouvelle clé doit exister dans les trois fichiers.
- `VITE_API_URL` (dans `.env.local`) : adresse de l'API, `http://localhost:8000` par défaut.
