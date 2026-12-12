# TECH-E02 · Remise d'équerre après les audits du 12 décembre 2026

Corriger, dans l'ordre de risque, tout ce qu'ont relevé les audits du 12 décembre : l'audit Opus d'E05 (PR 77, 80 et 82 déjà versées), l'audit indépendant du porteur et l'analyse Sonar (42 hotspots, 979 issues dont 27 bugs). L'epic renvoie aussi aux sujets suivis dans d'autres chantiers, pour qu'il n'en manque aucun.

**Périmètre** : Cœur (technique). Une seule fiche touche aux droits (F05) ; c'est la seule qui change un comportement visible.  
**Ordonnancement** : après le lot budget V5 et la remontée vers `develop-cadre` qui le suit (ordre du porteur, 12 déc.). Gel des nouvelles fonctionnalités jusqu'à la fin de cet epic, sauf F05, à décider.  
**État** : **à faire** (spec posée le 12 décembre 2026).  
**Sources** :
- audit Opus : https://claude.ai/artifact/338eLsunugEk5SYjUZMrjQ (« Reste à faire, par priorité ») ;
- audit indépendant : message du porteur du 12 déc. (7 échecs sur 8 910 tests, dépendances) ;
- Sonar : `/mnt/project-files/audit/sonar-hotspots-12dec.md`, `sonar-issues-12dec.json` (extrait de `analyse-sonar-12dec.docx`).

## Règle de cet epic

Aucun changement de comportement métier, sauf F05. Un refactoring est couvert par les tests existants, et aucun test n'est réécrit pour « faire passer ». Pendant le travail, on ne lance que les tests ciblés (règle du projet). Une fiche n'est fermée que si :
- `pnpm lint && pnpm typecheck && pnpm depcruise` passent ;
- les tests ciblés sont verts ;
- le nombre d'issues Sonar visées baisse au scan suivant.

La suite complète, les tests Python et infrastructure et `pnpm audit` repassent à la fin de l'epic (F11).

| Feature | Titre | Priorité | Dépend de | Parallélisable |
| --- | --- | --- | --- | --- |
| TECH-E02-F01 | Tests reproductibles, isolés des seeds locales | P1 | — | oui |
| TECH-E02-F02 | Bugs Sonar (27) | P1 | — | oui, par fichier |
| TECH-E02-F03 | Hotspots Sonar : regex à retour arrière (42) | P1 entrées externes, P2 le reste | — | oui |
| TECH-E02-F04 | Dépendances : Nuxt 4, css-what, minimatch | P1 | TECH-E01-F04 | non |
| TECH-E02-F05 | Droits : liste explicite des lecteurs, puis cloisonnement par portefeuille | P1 | LLD Opus pour l'étape 2 | non |
| TECH-E02-F06 | Lacunes de tests et vérifications laissées ouvertes par l'audit | P2 | — | oui |
| TECH-E02-F07 | Accessibilité (Sonar Web et infobulles) | P2 | TECH-E01-F03 | non (revue visuelle) |
| TECH-E02-F08 | Fonctionnel incomplet relevé par l'audit | P2 | décisions porteur | oui |
| TECH-E02-F09 | Dette de structure et de lisibilité | P3 | F02, F03 | oui, par fichier |
| TECH-E02-F10 | Composants communs du front (4 composants) | P3 | — | non |
| TECH-E02-F11 | Contrôle final et nouveau scan Sonar | — | F01 à F10 | non |

Ordre conseillé : F01 → F02 → F03 (entrées externes) → F04 → F06 → F07 → F03 (reste) → F08 → F09 et F10 au fil de l'eau → F11. F05 étape 1 peut se glisser n'importe où (petite) ; l'étape 2 attend sa LLD.

## Suivi dans d'autres chantiers (ne pas refaire ici)

| Sujet | Où | État au 12 déc. |
| --- | --- | --- |
| Droits Graph du hub (`AppRoleAssignment.ReadWrite.All`) : connexion par certificat, essai à droits réduits (propriétaire de l'appli) | fil « Concevoir le déploiement multi-client », branche `lot/infrastructure-multi-client` | patch prêt : `/mnt/project-files/audit/hub-certificat-droits-reduits.patch` |
| Isolation réseau entre clients : NetworkPolicies (Helm) et réseau `cadre-proxy` par client (Compose) | même fil | NetworkPolicies à essayer par le porteur sur un kube qui les applique (k3d) ; réseau Compose par client à faire |
| Suppression d'un client : l'appli Entra est supprimée avant l'arrêt et la sauvegarde de la stack | même fil | à faire (réconciliation asynchrone) |
| MCP public en lecture seule | même fil | fait, avec un test qui casse si l'écriture est publiée |
| Installation sur VM sans cloner le code (images GHCR, paquet compose, spawner, Helm) | même fil | piste acceptée, à faire |
| Découpage cœur / pétales | branche isolée, plus tard | non commencé |
