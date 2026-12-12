# TECH-E02-F11 · Contrôle final et nouveau scan Sonar

**Epic** : TECH-E02 · Remise d'équerre  
**Priorité** : clôture de l'epic  
**Chaîne d'agents** : audit  
**Dépend de** : F01 à F10 (ou ce qui en est fait, le reste reporté et dit)

## Story

En tant que porteur, je veux un constat chiffré après la remise d'équerre, afin de décider de la remontée vers `develop-cadre`.

## Contrôles

- [ ] `pnpm verifier` (lint, types, tests, architecture) et construction de la maquette vert **sur le poste du porteur** et en CI.
- [ ] Tests Python (`services/rendu-python`) et infrastructure (hub, spawner : `npm ci`, `tsc`, `vitest`) verts.
- [ ] `pnpm audit` : aucun avis non consigné.
- [ ] Nouveau scan Sonar comparé au 12 déc. : bugs, hotspots, S3776, Web:S6819, note de fiabilité.
- [ ] Compte rendu en français simple : d'abord ce qui n'est pas fait ou pas vérifié, puis les chiffres ; puis la question « on remonte vers develop ? ».
