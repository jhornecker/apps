# UX-E42-F04 · Conversion des données

**Epic** : UX-E42 · Déprécier, jamais supprimer
**LLD** : `docs/lld/depreciation.md` (§ 5, étape D4)

## Story

En tant qu'exploitant, je veux que les référentiels existants passent au nouveau modèle sans perte, pour que les anciens « abandonnés » et « retirés » se lisent comme dépréciés.

## Règles

- Étape `depreciation`, idempotente, à blanc possible, journal par codes et ID.
- Enjeu `abandonne` → `valide` + dépréciation datée de sa dernière modification, motif « Abandonné avant le 18 décembre 2026 » ; résultats clés dépréciés par cascade ; opérationnels actifs sous un stratégique abandonné : alerte, `a_saisir`.
- `retiree` et gap `abandonne` : selon Q2.
- Lecture tolérante des versions archivées ; seeds, `jeu.json` et fixtures régénérés.

## Tests

Migration à blanc puis réelle, rejeu sans effet, lecture tolérante d'un ancien fichier.
