# UX-E02-F04 · Roadmap et adhérences calculées sur le brouillon

**Epic** : UX-E02 · Roadmap en brouillon  
**Périmètre** : Cœur (domaine, application, API, front)  
**Dépend de** : UX-E02-F01 (parallélisable avec F02 et F03)  
**Maquette** : `docs/maquettes/refonte/19_adherences_brouillon.png`

## Copie d'écran

![Adhérences sur le brouillon](img/19_adherences_brouillon.png)

## Story

En tant qu'architecte en séance, je veux voir l'effet du brouillon sur les dépendances et les adhérences, pour mesurer ce que mes déplacements cassent ou résolvent avant de valider.

## Critères d'acceptation

- [ ] Les calculs de roadmap, de dépendances non tenues, de conflits de priorité et de chevauchements acceptent les **écarts du brouillon** comme dates alternatives ; le calcul reste dans le domaine
- [ ] Sur l'écran des adhérences, un bouton **« Voir les adhérences du brouillon »** (visible seulement si un brouillon existe) ouvre la vue brouillon ; un sélecteur **Roadmap en vigueur / Brouillon** bascule
- [ ] La vue brouillon marque les **différences** avec la vigueur : nouveau (point jaune), résolu (coche verte), caduc (initiative annulée dans le brouillon, ∅)
- [ ] Une adhérence peut **apparaître** parce que deux initiatives deviennent simultanées : marquée comme telle
- [ ] Le panneau **« Ce que le brouillon change »** liste ces différences ; « Proposer un arbitrage » reste disponible sur les dépendances non tenues
- [ ] Les compteurs affichent l'écart avec la roadmap en vigueur (« 4 dépendances non tenues (+3) »)
- [ ] **Rien n'est écrit** dans le référentiel depuis la vue brouillon, hors actions explicitement lancées (arbitrage)
- [ ] Les initiatives annulées dans le brouillon sont grisées et leurs dépendances marquées caduques

## Critères Étant donné / Quand / Alors

- Étant donné `INI-005` dépendant de `INI-003` et le brouillon qui fait démarrer `INI-005` avant la fin de `INI-003`, alors la dépendance est « non tenue » dans la vue brouillon, « nouveau » par rapport à la vigueur.
- Étant donné `INI-007` décalée après `INI-004`, alors la dépendance non tenue en vigueur est « résolue » dans le brouillon.
- Étant donné aucun brouillon, alors le bouton « Voir les adhérences du brouillon » n'est pas proposé.
