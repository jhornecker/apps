# UX-E29 · Le geste de décision

> **Demandé par le porteur le 14 décembre 2026.** PNG validés : dossier projet `usabilite/geste-decision/` (`formulaire-decision`, `fiche-decision`, `seance`, `proposition`). Étape actuelle : **maquette Vue** (simulée côté front). Le serveur se fera après validation de la maquette et une LLD Opus.

**Principe** : trois champs imposés au maximum, simple et boosté à l'IA. Cadre calcule les effets des options ; le décideur tranche en un geste ; le code applique. Teintes communes sur tous les écrans : ambre = décision à rendre, violet = proposé par l'assistant, gris = calculé par Cadre, rouge = alerte, vert léger = recommandée.

## Features

| Feature | Objet | PNG |
| --- | --- | --- |
| F01 | Créer une décision à rendre : la décision, qui décide, une phrase par option (ligne grise « Cadre a compris »), « Proposer avec l'assistant » | formulaire-decision |
| F02 | Fiche d'un arbitrage : bandeau ambre (question, qui, quand, ce que ça touche), options côte à côte, calendrier avec l'option choisie | fiche-decision |
| F03 | Rendre la décision : « Suites de la décision » (appliqué par Cadre, à faire à la main proposé par l'assistant) | fiche-decision |
| F04 | Décisions à rendre dans la séance (point par point) et dans le Flash (« Mes décisions à rendre », « À faire trancher ») | seance, proposition |

## Simulé dans la maquette (à remonter côté serveur, LLD Opus)

- La **lecture de la phrase d'option** (« Cadre a compris… ») : mots-clés, pas de lecture réelle.
- Le **calcul des effets** des options (calendrier, budget, charge d'équipe, dépendance, « ce qu'on accepte ») : valeurs d'exemple dérivées du code de l'option, sauf le décideur, la séance et les initiatives qui viennent de la fiche.
- L'**application automatique** de l'option retenue (déplacer le démarrage, reporter le budget, marquer la dépendance) : affichée, pas appliquée. La décision, elle, est vraiment rendue (`deciderAdr`) et les actions « à la main » gardées sont vraiment créées comme tâches.
- Les **actions proposées par l'assistant** : liste fixe par option.
- Dans la séance : durée par point, « Démarrer la séance », dossier complet ou incomplet (non montrés ici).

## Serveur (LLD)

Conception détaillée : `docs/lld/geste-decision-serveur.md` (14 décembre 2026). Options structurées (effet par option), effets calculés par le serveur, commande `rendreDecision` (décision, effets appliqués et suites en une écriture), `reglerPointSeance`, `demarrerSeance`, dossier complet calculé, décision comparable. Étapes D1 à D6. Le filtre par profil du Flash est hors de ce lot.
