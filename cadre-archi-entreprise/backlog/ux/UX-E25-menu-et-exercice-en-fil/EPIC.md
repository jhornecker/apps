# UX-E25 · Menu réordonné et exercice budgétaire en un seul fil

> **Demandé par le porteur le 14 décembre 2026.** PNG figé : dossier projet `exercice-budgetaire/fil-4-etapes/proposition.png`. Maquette Vue d'abord ; le serveur garde sa logique, toute règle manquante est simulée et signalée. Hors périmètre : la réduction du jargon d'architecte (plus tard).

## Décisions du porteur (14 décembre 2026)

| N° | Sujet | Décision |
| --- | --- | --- |
| D1 | Menu | Seuls l'ordre et les titres changent ; aucune entrée n'est retirée. Flash seul en tête, sans titre ; **Pilotage** (Initiatives, Roadmap, Exercice budgétaire, Applications) ; **Décisions & enjeux** (Décisions, Instances, Enjeux, Matrice des gaps, Adhérences, Idées) ; **Architecture** (Capacités métier, Non-conformités, Règles, Technologies) ; **Administration** (Portefeuilles, Import et revue, Paramétrage, Santé, Lots d'écriture). |
| D2 | Exercice | Un seul fil de 4 étapes : Campagnes, Enveloppes, Arbitrage, Clôture et suivi. Chaque étape affiche son état en sous-titre. |
| D3 | Sous-onglets | Arbitrer / Planifier / Clôturer disparaissent. |
| D4 | Arbitrage | Un bouton à deux positions « Tableau / Planning » remplace Planifier : même campagne, mêmes trois chiffres de tête. Simplifié / Capacitaire / Budget restent des options du Planning. |
| D5 | Clôture | Dans l'étape 4 : avant la clôture, explication et bouton ; après, le suivi. Le suivi par portefeuille est aussi visible avant la clôture, sous le bloc de clôture. |
| D6 | Forme | Un seul titre, une seule adresse, tout en k€. |
| D7 | Consommé | Le montant « Consommé » du dessin n'existe pas dans Cadre : non inventé, signalé. |

## Écart signalé

- **Données maîtres** : absente de la liste du porteur du 14 décembre, conservée dans Architecture après Capacités métier (à confirmer).

## Lotissement

| Lot | Features | Contenu | État |
| --- | --- | --- | --- |
| L1 | F01 | Menu : ordre et titres | fait |
| L2 | F02, F03 | Exercice en fil de 4 étapes, Arbitrage Tableau / Planning, clôture dans l'étape 4 | fait (maquette) |

## Simulé ou signalé dans la maquette (14 décembre 2026)

- Le montant « Consommé » du dessin n'existe pas dans Cadre : non affiché.
- Le sous-titre de l'étape Arbitrage dit « 687 k€ retenus · reste 1 689 k€ » (montants du serveur) et non « 14 retenues » : le serveur ne sert pas le nombre d'initiatives retenues.
- L'étape 4 propose la clôture de l'annuelle par défaut ; une campagne de période se choisit dans le sélecteur ou par « Consulter ».
- L'ancienne adresse `/arbitrage` redirige vers `/budget?etape=arbitrage` (ou `etape=cloture` pour `vue=cloture`).
- Les unités du module Budget restent en « K€ » (majuscule) à l'écran, comme avant ; à trancher.
