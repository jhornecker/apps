# UX-E04-F21 · Budget de l'exercice ventilé en CAPEX et OPEX

**Epic** : UX-E04 · Campagne budgétaire  
**Périmètre** : domaine, application, API, front (bandeau de l'annuelle, enveloppe globale)  
**Sources** : demande du porteur du 11 décembre 2026 ; bandeau validé `arbitrage-bandeau/proposition-mixte-v2.png` (fichiers du projet)  
**Dépend de** : UX-E04-F13 (calculs de période), UX-E04-F17 (étape Arbitrer)  
**LLD** : `docs/lld/budget-ventile-capex-opex.md`

## Story

En tant que décideur, je veux saisir le budget de l'exercice en CAPEX et en OPEX et voir, dans le bandeau de l'annuelle, le budget, les retenus, le reste
à affecter (ou le dépassement) et les initiatives non retenues, chacun ventilé en CAPEX et OPEX, pour arbitrer sans mélanger investissement et
fonctionnement.

## Règles

Voir le LLD, § 6 (RG-VEN-01 à 09, RG-BUD-17 révisée).

## Critères d'acceptation

- [ ] L'enveloppe globale se saisit en deux parts ; le total affiché est leur somme, calculée par le serveur.
- [ ] Le bandeau de l'annuelle montre les quatre cases de la PNG validée, total puis CAPEX et OPEX.
- [ ] Quand les retenus dépassent le budget, la troisième case s'appelle « Dépassement », en rouge, sans signe moins.
- [ ] « Initiatives non retenues » ne compte que les chiffrées et dit « N non chiffrées, non comptées ».
- [ ] Un exercice d'avant (non ventilé) s'affiche sans erreur, avec le total seul pour Budget et Reste.
- [ ] À l'écran, CAPEX + OPEX = total et Retenus + Reste = Budget (arrondi au millier par le serveur).

## Tests

Domaine : invariants de ventilation, dépassement, non ventilé, initiative close, arrondi. Use case : saisie (ventilation, exclusivité, retrait), synthèse.
API : route synthèse. Front : bandeau (dans les limites, dépassement, non ventilé). Concordance maquette / vrai serveur.
