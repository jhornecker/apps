# UX-E04-F21 · Budget de l'exercice ventilé en CAPEX et OPEX

**Epic** : UX-E04 · Campagne budgétaire  
**Périmètre** : domaine, application, API, front (bandeau de l'annuelle, saisie des enveloppes globale et par portefeuille)  
**Sources** : demande du porteur du 11 décembre 2026 ; bandeau validé `arbitrage-bandeau/proposition-mixte-v2.png` (fichiers du projet)  
**Dépend de** : UX-E04-F13 (calculs de période), UX-E04-F17 (étape Arbitrer)  
**LLD** : `docs/lld/budget-ventile-capex-opex.md`

## Story

En tant que décideur, je veux saisir les enveloppes de l'exercice (globale et par portefeuille) sur plusieurs lignes CAPEX ou OPEX et voir, dans le bandeau de l'annuelle, le budget, les retenus, le reste
à affecter (ou le dépassement) et les initiatives non retenues, chacun ventilé en CAPEX et OPEX, pour arbitrer sans mélanger investissement et
fonctionnement.

## Règles

Voir le LLD, § 6 (RG-VEN-01 à 09, RG-BUD-17 révisée).

## Critères d'acceptation

- [ ] Option de l'exercice désactivée : un seul montant par enveloppe. Activée : saisie en lignes avec « + », nature et montant, pour l'enveloppe globale et
  chaque portefeuille ; le total est leur somme, calculée par le serveur ; une enveloppe sans lignes compte tout en CAPEX.
- [ ] Le bandeau de l'annuelle montre les quatre cases de la PNG validée, total puis CAPEX et OPEX.
- [ ] Quand les retenus dépassent le budget, la troisième case s'appelle « Dépassement », en rouge, sans signe moins.
- [ ] « Initiatives non retenues » ne compte que les chiffrées et dit « N non chiffrées, non comptées ».
- [ ] Quand une seule nature dépasse, seule sa ligne passe en rouge (« CAPEX dépassé »).
- [ ] Un exercice d'avant s'affiche sans erreur, option désactivée, quatre totaux.
- [ ] À l'écran, CAPEX + OPEX = total et Retenus + Reste = Budget (arrondi au millier par le serveur).

## Tests

Domaine : invariants de ventilation, dépassement, sans lignes = CAPEX, une nature qui dépasse, option désactivée, initiative close, arrondi. Use case : saisie (option, lignes, exclusivité, retrait), synthèse.
API : route synthèse. Front : bandeau (dans les limites, dépassement, une nature, option désactivée) et saisie en lignes. Concordance maquette / vrai serveur.
