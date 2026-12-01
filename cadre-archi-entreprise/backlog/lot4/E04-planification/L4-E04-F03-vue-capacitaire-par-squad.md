# L4-E04-F03 · Vue capacitaire par squad

> **Reportée au lot 5, après L5-E01-F02** (moteur de besoin) et l'extension Capacité : non implémentée par l'epic L4-E04. Garantie livrée par L4-E04 : une extension Capacité inactive ne laisse aucune trace à l'écran (la vue n'est pas offerte, test automatisé). Quand elle sera réalisée, elle s'ajoutera comme troisième vue du sélecteur de la page `/planification`, derrière `useExtensions().active('capacite')`.

**Epic** : L4-E04 · Planification  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E04-F01, L5-E01-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : planification › Vue Capacitaire  
**Maquette** : `docs/maquettes/roadmap/04_planification_capacitaire.png`

## Story

En tant que propriétaire de portefeuille, je veux voir ce que porte chaque squad et son occupation.

## Critères d'acceptation

- [ ] Une ligne par squad, occupation dans l'étiquette ; étiquettes de relais entre squads ; ligne « hors capacité » ; bascule compacte / détaillée
- [ ] Vue absente si l'extension Capacité est inactive
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit

## Règles métier

Règles citées : RG-CAP-05. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement` quand la feature sera reprise au lot 5 (dépend du modèle d'engagement de squads de L5-E01)._

## Questions ouvertes

- Hypothèse de passe L4-E04 : ne pas inventer de modèle de capacité avant L5-E01-F02 ; rien n'est affiché sans l'extension.

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
