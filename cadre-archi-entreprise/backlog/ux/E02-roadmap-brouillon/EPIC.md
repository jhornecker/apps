# UX-E02 · Roadmap en brouillon (exercice de roadmap en séance)

Travailler la roadmap directement dans l'outil, en séance de codir, comme sur un PowerPoint ou un Excel : un brouillon libre, enregistré automatiquement, où l'on déplace, redimensionne et annule des initiatives et des lots, pose des notes et mesure l'effet sur les adhérences. Le brouillon se transforme ensuite en scénarios « Roadmap X » à retravailler, sur lesquels les équipes adaptent leurs initiatives.

**Périmètre** : Cœur (domaine, application, API, front)  
**Branche** : `epic/UX-E02-roadmap-brouillon`  
**Maquettes** : `docs/maquettes/refonte/18_roadmap_brouillon.png`, `19_adherences_brouillon.png` (validées en principe le 3 décembre 2026)  
**État** : **abandonnée**, non fusionnée (remplacée par UX-E04, voir « Ce que l'epic remplace » dans `backlog/ux/E04-campagne-budgetaire/EPIC.md`). Les fiches et maquettes 18 et 19 sont conservées pour mémoire.  
**Décision de méthode** : pas d'ADR projet à ce stade (décision du porteur, 3 décembre 2026) ; les ajouts de modèle sont décrits dans chaque feature. À régulariser avant la mise en production. Avant de coder un écran, une maquette HTML cliquable est validée.

## Intention

- Les **scénarios** sont le travail en amont, structuré et décidé. Le **brouillon** est un bac à sable de séance : libre, jetable, sans règle de cohérence. Ce n'est pas un scénario.
- Le brouillon peut **casser le plan** (dépendances non tenues, capacité, conflits de priorité) : l'outil le signale, ne bloque rien. Adapter initiatives et lots aux orientations validées en codir est le travail de raffinement des équipes, après la séance.
- **Un seul brouillon** à la fois. Si un brouillon existe, la roadmap l'indique et l'ouvre en un clic.

## Modèle retenu

- Le brouillon ne copie pas la roadmap : il stocke les **écarts** par rapport à la roadmap en vigueur (dates, durée, annulation, notes, post-it) et un **journal de gestes** (annuler / rétablir, conservé entre les séances).
- Un écart n'est jamais écrit dans le référentiel avant la validation : le brouillon est un document à part, avec historique et écriture atomique comme les autres documents.

| Feature | Titre | État |
| --- | --- | --- |
| UX-E02-F01 | Brouillon unique : écarts, sauvegarde automatique, journal des gestes | à faire |
| UX-E02-F02 | Éditer la roadmap : déplacer, redimensionner, annuler une initiative, annulation par item | à faire (maquette 18) |
| UX-E02-F03 | Notes d'initiative et post-it de roadmap, interrupteur d'affichage | à faire (maquette 18) |
| UX-E02-F04 | Roadmap et adhérences calculées sur le brouillon | à faire (maquette 19) |
| UX-E02-F05 | Valider le brouillon : scénarios « Roadmap X » et abandon des initiatives annulées | à cadrer (principes fixés) |

Ordre : F01 → F02 → F03 (parallélisable avec F04) → F05.

## Questions ouvertes

- **Plusieurs utilisateurs** sur le brouillon : proposition = avertissement « modifié par X », dernière écriture gagnante. À confirmer.
- **Trace en décision « shadow »** du brouillon : plus tard ; le modèle garde auteur, date et écarts pour la permettre.
- **Déclencheur et droits de la validation** (F05) : architecte seul ? à confirmer.
- **Roadmap en vigueur modifiée** entre la création du brouillon et sa validation : avertissement, pas de blocage (à confirmer).
