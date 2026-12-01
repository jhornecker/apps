# TECH-E01-F08 · Dette identifiée par l'audit et alignements documentaires

**Epic** : TECH-E01 · Qualité, dette technique et mise au point  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : oui, point par point  
**Dépend de** : arbitrages métier pour les points marqués ⚖  
**Référence** : `docs/audit-independant-lots-4-6.md` ; `docs/bilan-global-lots-4-6.md` § 4

## Story

En tant que responsable de la solution, je veux solder les constats de l'audit indépendant qui n'ont pas été corrigés, afin de ne laisser aucun écart entre la spec, les ADR et le code.

## Points à traiter

| # | Point | Nature | Décision attendue |
| --- | --- | --- | --- |
| 1 | ⚖ RG-DEC-01 : la spec et l'ADR du registre disent « une décision acceptée ne se modifie plus » ; le code et l'ADR id-decisions la laissent modifiable. **Décision prise : elle reste modifiable (on peut avoir à la rouvrir).** | alignement documentaire | Corriger la ligne RG-DEC-01 de `docs/spec-roadmap.md` et l'ADR du registre ; tracer la modification dans l'historique. Les ADR sont reportés à une date ultérieure |
| 2 | Porteur sans périmètre de portefeuille sur les scénarios, squads et lots (audit m2/m3) | sécurité | ⚖ Définir le périmètre d'un porteur (par portefeuille), puis le contrôler dans les use cases |
| 3 | `GET /licence` sans cache ni limite stricte ; historique mensuel rejoué à chaque lecture | performance | Mesurer en F05, puis cache invalidé à l'écriture ou limite de débit stricte |
| 4 | Vue capacitaire par squad : rejoue `lirePlanification` à chaque lecture | performance | Mesurer en F05 ; mémoïsation par version du référentiel |
| 5 | Journaux restés hors format structuré : `commande_refusee`, `sortie_invalide` (`routes-aide.ts`), `assistant_echec`, `diagnostic_jeton` | observabilité | Un journal unique injecté partout, tous les champs assainis |
| 6 | MCP et chat : filtre `masquerCapacite` appliqué au registre d'outils (audit M1, corrigé) | sécurité | Ajouter un test de contrat « aucune fuite d'extension inactive » sur toutes les sorties (API, MCP, chat, export) |
| 7 | Mesures d'observabilité en mémoire, non partagées entre instances | observabilité | ⚖ Besoin d'export Prometheus/OpenTelemetry ? Décision si déploiement à plusieurs instances |
| 8 | Alerte `chiffrage_non_ferme` : hors de la fenêtre de deux trimestres, un budget toujours manquant ne lève plus d'alerte | règle de gestion | ⚖ Faut-il que l'alerte persiste après la fenêtre ? |
| 9 | Export pptx du scénario retenu (lot 5) et vue par projet de la roadmap (maquette 09) non livrés | fonctionnel | ⚖ À planifier ou à retirer de la spec |
| 10 | Bornes des paliers de licence 25/50/100/250/500 « à fournir » ; « administrateur » = architecte | paramétrage | Valider les bornes ; décider d'un rôle administrateur distinct |
| 11 | Signal d'adhérence « même squad » non fait (hors des six fiches du lot 5) | fonctionnel | ⚖ À spécifier ou à écarter |
| 12 | Dossier `docs/qualite/` et `docs/recette-lots-4-6.md` à créer (voir F05 et F07) | documentation | Créés par F05 et F07 |

## Critères d'acceptation

- [ ] Pour chaque point : décision écrite (faire, ne pas faire, reporter avec échéance), puis implémentation avec test pour les points techniques
- [ ] Les corrections de spec et d'ADR se font par ADR projet daté (`docs/adr/`), jamais par modification silencieuse
- [ ] `docs/audit-independant-lots-4-6.md` : chaque constat renvoie à son issue d'origine et à son état final
