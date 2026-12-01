# TECH-E01-F05 · Recette sur la stack complète

**Epic** : TECH-E01 · Qualité, dette technique et mise au point  
**Périmètre** : Cœur  
**Chaîne d'agents** : audit (vérifications) → dev-back / dev-front (corrections, via F06)  
**Parallélisable** : non  
**Dépend de** : accès à l'IHM (Nuxt, BFF, IdP, Docker) ; F04 conseillée avant  
**Référence** : `docs/bilan-global-lots-4-6.md` § 2 « Jamais vérifié »

## Story

En tant que responsable de la solution, je veux que les parcours livrés aux lots 4 à 6 soient exécutés une fois sur la stack réelle, afin de transformer les « non vérifié » des bilans en résultats constatés.

## Contexte

Tous les écrans des lots 4 à 6 ont été vus dans Chrome headless sur une page isolée branchée sur l'API réelle en mémoire. Aucun n'a été exercé via le BFF, l'IdP et Docker. La liste ci-dessous est la recette ; chaque ligne devient « OK », « anomalie (voir F06) » ou « non applicable » avec la date et le jeu de données.

## Critères d'acceptation (chaque point : résultat consigné)

- [ ] **Stack** : `docker compose up` démarre api, front et rendu-python ; connexion OIDC (PKCE), cookie de session `HttpOnly`/`Secure`/`SameSite=Lax`, déconnexion, jeton anti-CSRF sur une écriture
- [ ] **Rôles** : architecte, décideur, porteur, lecteur ; masquage des rubriques (Santé, Licence, Capacité) selon le rôle et selon `CADRE_EXTENSIONS` ; extension Capacité inactive : aucune trace à l'écran, dans le MCP, le chat et l'export
- [ ] **Parcours lots 4** : portefeuilles et lots, dépendances, adhérences, planification (vues temps), priorisation, décisions et instances, scénarios (composition, cliché), roadmap simplifiée et export pptx, validation portes A et B (dont l'alerte `chiffrage_non_ferme`), réversibilité (export zip)
- [ ] **Parcours lot 5** : capacité (gabarits, verdict, bac à sable, lissage, import/export xlsx avec un vrai classeur Excel puis LibreOffice, équipes transverses), vues capacitaires dans planification et roadmap, page de santé et seuils d'alerte
- [ ] **Parcours lot 6** : carte Licence (comptage, palier, historique 12 mois) sur un référentiel réel
- [ ] **Exports** : pptx de la roadmap ouvert dans PowerPoint (pas seulement LibreOffice) ; docx ; pièces jointes (liste blanche, `Content-Disposition: attachment`)
- [ ] **Affichage** : thèmes clair, ardoise, sombre, chaud ; 1 440 et 390 px ; fidélité aux maquettes `docs/maquettes/` (comparaison Playwright)
- [ ] **Accessibilité** : audit `axe` des écrans principaux ; navigation clavier ; un lecteur d'écran sur trois parcours
- [ ] **IA** : un vrai fournisseur LLM (clé du client) pour la qualification, `rediger_lissage` et le chat ; mode dégradé sans clé ; sorties en brouillon
- [ ] **Migration** : `pnpm migrer --a-blanc` puis réel sur une copie d'un vrai référentiel
- [ ] **Performance** : un référentiel volumineux (au moins plusieurs milliers d'objets) : temps de `GET /licence`, `/capacite/:scenario`, vue par squad, index, page de santé
- [ ] **Playwright** installé et un premier parcours de bout en bout automatisé (connexion → ouvrir une initiative → rédiger une décision → l'inscrire en instance → saisir l'issue)

## Livrables

- Un rapport de recette (`docs/recette-lots-4-6.md`) : tableau « point, date, jeu de données, résultat, lien F06 »
- Les anomalies sont saisies dans le journal de F06, pas corrigées à la volée
