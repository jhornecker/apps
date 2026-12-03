# UX-E02-F03 · Notes d'initiative et post-it de roadmap

**Epic** : UX-E02 · Roadmap en brouillon  
**Périmètre** : Cœur (domaine, application, API, front)  
**Dépend de** : UX-E02-F01  
**Maquette** : `docs/maquettes/refonte/18_roadmap_brouillon.png`

## Story

En tant qu'architecte en séance, je veux annoter la roadmap et chaque initiative avec des post-it jaune fluo, pour garder les arbitrages et les questions du codir là où on les a posées.

## Critères d'acceptation

- [ ] **Deux niveaux de post-it**, tous deux rattachés au brouillon : au niveau **roadmap** (posé librement, déplaçable) et au niveau **initiative** (icône note sur la barre, post-it ouvert au clic)
- [ ] Un post-it porte un texte (limité), un auteur et une date ; il est modifiable et supprimable (annulable, comme tout geste)
- [ ] Interrupteur **« Afficher les notes »** : sans lui, les post-it sont masqués ; l'icône note des initiatives reste indiquée
- [ ] Les post-it **suivent le brouillon** : ils sont repris dans la version issue de la validation (F05) sans être recopiés dans le référentiel avant
- [ ] Texte assaini à l'affichage (jamais de HTML), rendu en texte brut
- [ ] Les post-it ne masquent pas les barres ni les libellés à l'ouverture : ouverture à côté de la barre, fermeture à la touche Échap
- [ ] Rôles : création et modification pour l'architecte ; lecture pour les autres

## Critères Étant donné / Quand / Alors

- Étant donné un post-it sur `INI-006`, quand on désactive « Afficher les notes », alors seul l'indicateur de note reste sur la barre.
- Étant donné un post-it de roadmap, quand on le déplace, alors sa position est enregistrée dans le brouillon.
- Étant donné un texte contenant du balisage, alors il s'affiche en texte brut.
