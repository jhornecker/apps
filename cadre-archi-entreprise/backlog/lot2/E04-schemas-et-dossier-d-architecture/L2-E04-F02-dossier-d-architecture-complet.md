# L2-E04-F02 · Dossier d'architecture complet

**Epic** : L2-E04 · Schémas et dossier d'architecture  
**Lot** : Lot 2  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : L2-E04-F01  
**Référence spec** : Écrans › 3. Initiatives

## Story

En tant qu'architecte, je veux générer le dossier complet d'une initiative en pptx ou Word.

## Critères d'acceptation

- [ ] Faits injectés, narration par l'IA
- [ ] Photographie datée avec version

## Règles métier

_Raffinement (L2-E04, spec : Écrans › 3. Initiatives : assistant « générer le dossier pptx ou Word », Valeur « figurent dans le dossier présenté en revue »)._

1. Le dossier est généré à la demande, en pptx ou Word, pour une initiative.
2. **Faits injectés par le code** : bandeau, qualification validée, valeur et coût, enjeux (servis par les gaps visés), gaps, applications touchées, règles évaluées, non-conformités, ADR liés, schémas C1 et C2 conservés (F01).
3. **Narration par l'assistant** : cinq textes (synthèse, contexte, solution, risques, recommandation), sortie validée par zod, jamais réparée, appel tracé ; brouillon à relire.
4. **Photographie datée avec version** : `dossier-<INI>-v<N>.<format>`, date et version sur la page de garde ; une génération ajoute une version, ne remplace jamais.
5. Sans assistant : narration faite des faits, signalée ; la photographie est produite quand même.
6. Seules les réponses de qualification validées par un humain sont reprises.

## Critères d'acceptation (Étant donné / Quand / Alors)

- Étant donné une initiative liée à des gaps, applications, règles, NC et ADR, quand l'architecte génère le dossier pptx, alors la pièce `dossier-INI-xxx-v1.pptx` est jointe avec page de garde datée, faits en tableaux, schémas redessinés, narration.
- Étant donné un dossier déjà généré, quand l'architecte régénère, alors la v2 s'ajoute et la v1 reste téléchargeable.
- Étant donné aucun assistant, quand il génère, alors le dossier est produit avec la narration des faits et un avertissement.
- Étant donné un rôle autre qu'architecte, alors l'accès est refusé et journalisé.

## Cas limites

Initiative sans lien (tableaux « Aucun ») ; listes longues (pagination par 10 lignes) ; narration longue (suite sur la diapositive suivante) ; 99 versions atteintes ; deux générations simultanées (conflit, jamais de numéro partagé) ; format inconnu ; service de rendu absent ; réponse de l'assistant invalide.

## Dépendances

L2-E04-F01 (schémas, disposition, port de rendu, pièces générées).

## Questions ouvertes

Hypothèses 7 à 10 de `docs/epics/L2-E04.md` (plan unique, dégradé, qualification validée seule, 99 versions).

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E04-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
