# Chemins des commandes : ancien → nouveau

Généré du catalogue (`pnpm catalogue:api`). Les anciens chemins restent en alias déprécié pendant la migration.

| Ancien chemin | Nouveau chemin | Opération |
| --- | --- | --- |
| `POST /commandes/ajouterLot` | POST `/initiatives/{initiative}/lots` | ajouterLot |
| `POST /commandes/changerStatutLot` | POST `/lots/{lot}:changer-statut` | changerStatutLot |
| `POST /commandes/modifierLot` | PATCH `/lots/{lot}` | modifierLot |
| `POST /commandes/supprimerLot` | DELETE `/lots/{lot}` | supprimerLot |
