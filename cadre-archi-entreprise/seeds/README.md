# Seeds : jeu de données fictif de démonstration

Entreprise imaginaire **Distrinova** (distributeur d'équipements). **Aucune donnée réelle** : noms, montants, applications et décisions sont inventés.

## Contenu

Dix objets de chaque type, sauf les capacités (151 objets au total, plus le fichier de paramétrage `parametrage/portefeuilles.yaml`), cohérents entre eux : liens valides, cycles de vie respectés, règles de cohérence du domaine vérifiées à la génération.

| Type | IDs | Ce qu'on y trouve |
| --- | --- | --- |
| Enjeux | `ENJ-01` à `ENJ-10` | enjeux du schéma directeur (validés et proposés) |
| Applications | `APP-001` à `APP-010` | ERP, portail, CRM, bus, entrepôt… avec classement TIME, criticité, fin de support |
| Règles | `REG-…` | familles données, intégration, SaaS, sécurité, code, build (une en brouillon) |
| Capacités | `CAP-01` à `CAP-49` | carte POS fictive (thème assurance) : 3 zones, 6 quartiers, 12 îlots, 25 capacités métier, plus 3 orphelines (`CAP-47` à `CAP-49`, sans parent : bloc « Capacités orphelines ») ; servies par des applications (couverture), visées par des enjeux, ciblées par des gaps ; chaque couleur et chaque alerte de la carte y est représentée |
| Gaps | `G-01` à `G-10` | ouverts, couvert, résorbé ; liés à un enjeu et à des applications |
| Initiatives | `INI-001` à `INI-010` | de brouillon à clôturée, complétude de 0 à 10, évaluations de règles (conforme, écart, à confirmer) ; trois portefeuilles (`digital`, `finance`, `socle`) et cinq origines ; `INI-008` à rattacher, `INI-010` sans portefeuille ; des lots (`INI-001-L1`, `INI-004-L1`…) avec dépendances, un compteur qui garde l'ID d'un lot supprimé (`INI-004`) ; **revues d'engagement** (`INI-001-E1`…) : porte A franchie (`INI-001`), porte B en préparation, porte B franchie sans décision et **porte A non passée** avec une revue intermédiaire en cours (arbitrage) (`INI-003`), porte A avec budget d'études, porte B « validée en partie » sur les lots L1 et L2 (80 + 210 = 290 k€) puis revue intermédiaire confirmée qui ajoute le lot L4 (290 + 540 = 830 k€) (`INI-004`) |
| Décisions | `ADR-001` à `ADR-010` (type `adr`, ID d'avant le registre), `DEC-012` (arbitrage soumis, inscrit au comité Digital, avec ses options calculées) | brouillons, soumises, acceptées, une remplacée par une autre, un ADR qui accepte une NC, un ADR qui prépare l'acceptation d'une NC |
| Non-conformités | `NC-001` à `NC-010` | ouvertes, acceptée par un ADR, en remédiation, levées |
| Instances | `INS-01` à `INS-03` (comités de portefeuille), `INS-04` à `INS-09` (séances globales du Comité d'investissement, aux dates des revues) ; revues d'architecture `REV-2026-01` à `REV-2026-09`, `REV-2027-01` | huit closes avec actions, une dans quelques jours (**3 décembre 2026**), une planifiée |

Il n'y a pas de `DEC-011` (l'ancienne décision de priorisation, retirée par UX-E12-L4 avec le rang des P1 : le numéro n'est pas réutilisé) ni de `DEC-013` : c'est un trou volontaire de la numérotation, l'ancienne décision de planification (lien `elit`) ayant disparu avec les scénarios (UX-E12-L3) ; les décisions passent de 17 à 15 et ces numéros ne sont pas réutilisés.

Scénarios utiles à essayer :
- **Arbitrage de l'ERP** (`INI-002`, `ADR-002`, `ADR-003`, `NC-001`) : un ADR proposé et un brouillon requis avant la revue du 3 décembre, une non-conformité majeure ouverte.
- **Écart accepté** (`ADR-009` → `NC-004`) : écart accepté par ADR avec date de revue ; `ADR-003` → `NC-001` prépare l'acceptation d'un écart (brouillon).
- **ADR remplacé** (`ADR-007` → `ADR-008`).
- **Alertes e-mail (E11)** : à la date de référence du 29 novembre 2026, `ADR-002` et `ADR-003` sont « attendus avant la revue ».

Les personnes (`a.durand`, `c.bernard`, `m.martin`…) sont fictives : elles ne correspondent pas à votre identité de connexion. Vos rôles viennent de l'IdP, pas de ces données.

## Utilisation

- **Docker** : le service `seeds` de `docker-compose.yml` copie `seeds/referentiel/` dans le volume du référentiel **au premier démarrage seulement**, puis l'API démarre. Un référentiel déjà peuplé n'est jamais écrasé.
- **Développement local (`pnpm dev`)** : `pnpm seeds` copie le jeu dans `CADRE_REFERENTIEL` (par défaut `packages/api/referentiel-local`), si ce dossier est vide.
- **Repartir de zéro** : `docker compose down -v` supprime les volumes (le référentiel aussi), le prochain `up` re-copie les seeds ; en local, videz le dossier du référentiel.
- **Production** : mettez `CADRE_SEEDS=0`. Le référentiel réel ne doit jamais recevoir de données fictives.

## Régénérer

Les fichiers de `referentiel/` sont **produits** par `packages/api/scripts/generer-seeds.ts`, qui valide chaque objet avec les schémas du domaine. Pour modifier le jeu, éditez ce script puis lancez `pnpm seeds:generer`. Un test échoue si les fichiers versionnés s'écartent du générateur.

## Tests et fichiers locaux

Les tests ne lisent pas `seeds/referentiel/` du poste. Ils régénèrent le jeu dans un dossier temporaire (`packages/api/tests/seeds-generes.ts`). Le test de non-dérive ne compare que les fichiers suivis par Git. Un fichier ajouté en local ne fait donc échouer aucun test. Un fichier suivi et modifié en local reste une dérive, et le test le nomme.

Ne décompressez pas un autre jeu (Lumenor, Hélianthe…) dans `seeds/referentiel/`. Pour l'essayer, pointez `CADRE_REFERENTIEL` vers son dossier.
