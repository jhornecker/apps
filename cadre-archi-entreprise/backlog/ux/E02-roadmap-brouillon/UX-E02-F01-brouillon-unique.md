# UX-E02-F01 · Brouillon unique : écarts, sauvegarde automatique, journal des gestes

**Epic** : UX-E02 · Roadmap en brouillon  
**Périmètre** : Cœur (domaine, application, adaptateur fichiers, API)  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Maquette** : `docs/maquettes/refonte/18_roadmap_brouillon.png`

## Story

En tant qu'architecte, je veux ouvrir un brouillon de roadmap enregistré automatiquement, pour travailler en séance sans rien modifier dans le référentiel et reprendre là où je me suis arrêté à la séance suivante.

## Critères d'acceptation

- [ ] **Un seul brouillon** existe à la fois ; en créer un second est refusé tant que le premier n'est ni validé ni abandonné
- [ ] Le brouillon a un **nom** (par exemple « codir arbitrage du 12 décembre »), un auteur, une date de création et de dernière modification
- [ ] Il stocke des **écarts** par initiative ou lot (début, fin ou durée, annulation) et non une copie de la roadmap ; supprimer un écart remet la valeur en vigueur
- [ ] **Sauvegarde automatique** à chaque geste (écriture différée, regroupée) ; l'état d'enregistrement est visible (« Enregistré à 10:42 ») et une erreur d'écriture est visible, jamais silencieuse
- [ ] Un **journal des gestes** est conservé dans le brouillon (plafond de 200) pour annuler et rétablir, y compris après rechargement et à la séance suivante
- [ ] Le brouillon est un **document à part** : écriture atomique, historique, jamais indexé comme objet du référentiel
- [ ] **Abandonner le brouillon** (« Revenir à la roadmap en vigueur ») vide les écarts après confirmation ; l'opération est elle-même annulable d'un geste
- [ ] Un indicateur de brouillon en cours est visible sur l'écran Roadmap avec un lien pour l'ouvrir
- [ ] Rôles : création, édition et abandon réservés à l'architecte ; lecture pour les autres rôles ; contrôle dans les use cases

## Règles métier et modèle (sans ADR à ce stade)

- Nouveau document `brouillon-roadmap` (schéma zod dans le domaine) : `nom`, `creePar`, `creeLe`, `modifieLe`, `ecarts[]`, `journal[]`, `postits[]` (F03).
- Écart : `cible` (initiative ou lot), `debut`, `fin` ou `duree`, `annulee` (booléen), `origine` (valeurs en vigueur au moment du premier écart, pour afficher le pointillé).
- Aucune règle de cohérence ne s'applique aux écarts : un brouillon peut contenir des dates incohérentes.

## Critères Étant donné / Quand / Alors

- Étant donné aucun brouillon, quand l'architecte en crée un, alors un brouillon vide existe et la roadmap affiche le bandeau « brouillon ».
- Étant donné un brouillon, quand l'architecte en crée un deuxième, alors la commande est refusée (`brouillon_existant`).
- Étant donné un geste d'édition, quand 2 s s'écoulent, alors le brouillon est écrit et l'indicateur passe à « Enregistré ».
- Étant donné l'écriture qui échoue, alors l'indicateur le dit et le geste reste annulable.
- Étant donné un lecteur, alors l'édition est refusée par le serveur.
