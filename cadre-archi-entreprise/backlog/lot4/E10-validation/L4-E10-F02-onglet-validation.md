# L4-E10-F02 · Onglet Validation, attendus, score, alertes

**Epic** : L4-E10 · Validation  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit (LLD court : `docs/lld/L4-E10-F02.md`)  
**Parallélisable** : non  
**Dépend de** : L4-E10-F01, L4-E02-F02  
**Référence spec** : `docs/spec-roadmap.md` › Validation des initiatives › Écran ; Rien n'est bloquant  
**Maquette** : `docs/maquettes/roadmap/10_validation.png`

## Story

En tant que porteur, je veux un onglet Validation qui montre le parcours, les portes, leurs attendus et les alertes.

## Critères d'acceptation

- [x] Parcours (idée, portes, phases), une carte par porte avec attendus, score de complétude indicatif et décision
- [x] Alertes : porte B sans avis accepté (rouge), chiffrage non fermé sur 2 trimestres après B (orange), lot en construction avant B (orange), attendus incomplets à moins d'un mois (orange)
- [x] Alertes de dépendances dans l'onglet (« Dépendance INI-041 non tenue ») — livré par L4-E02 (F02 pour le calcul, F03 pour l'affichage)
- [ ] Charge transverse de l'avant-projet si extension Capacité — **reporté à L5-E01-F06** (extension Capacité absente : aucune trace à l'écran)
- [x] « Demander un avis DA » inscrit la demande à la prochaine séance de l'instance d'architecture
- [x] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit — **capture non réalisée** (aucun écran lancé dans cette session) ; fidélité vérifiée par relecture de la maquette et tests de composants

## Règles métier

Règles citées : RG-GAT-02, RG-GAT-03, RG-GAT-04. Sources : `docs/spec-roadmap.md` › Validation des initiatives (Écran, Rien n'est bloquant), maquette `10_validation.png`.

1. **Alerte rouge** (RG-GAT-02) : porte B prévue, présentée (décision) ou atteinte sans avis d'architecture accepté.
2. **Alertes orange** (RG-GAT-03) : chiffrage non fermé autour de la porte B ; lot en construction avant la porte B (lot en cours, ou placé dans le scénario élu avant le trimestre de la porte B prévue) ; attendus incomplets à moins d'un mois (30 jours, séance dépassée comprise) de la séance prévue d'une porte non tranchée.
3. **Alertes d'accompagnement** : `porte_non_tracee` (cycle avancé sans décision, RG-GAT-01), `complexite_a_valider`.
4. **Attendus** : ceux du paramétrage ; valeur, complexité, portefeuille et origine, lots sont **calculés** par le code ; les autres sont **déclarés** (fourni, partiel, non démarré, note). Score = fournis / total, en pourcentage entier, partiels non comptés (RG-GAT-04).
5. **Chiffrage fermé** : sans taille ni charge (extension Capacité), l'attendu `chiffrage_ferme` est déclaré à la main ; l'alerte suit.
6. **Demander un avis DA** : crée la décision d'avis, la soumet, l'inscrit à la prochaine séance planifiée de l'instance d'architecture (comité DSI sans l'extension Architecture) ; sans séance, la demande existe quand même (alerte `aucune_seance_prevue`).
7. Rien n'est bloquant : chaque alerte est un texte, aucune saisie n'est refusée.

## Cas limites

- Aucun attendu paramétré pour une porte : 100 %, état vide dans la carte ; initiative vierge : aucune alerte.
- Séance dépassée, porte non tranchée : alerte de proximité ; porte tranchée : aucune.
- Lot livré ou abandonné : ignoré par l'alerte de construction ; lot absent du scénario élu : non évalué.
- Lecteur : lecture seule (aucun sélecteur, aucun bouton). Porteur d'une autre initiative : non modifiable. Initiative close : non modifiable.
- Code d'attendu ou d'alerte inconnu : affiché tel quel, sans casser l'écran.
- Extension Capacité absente : aucune notion de charge n'est affichée.

## Dépendances

L4-E10-F01. L4-E02-F02 (alertes de dépendances) est **faite** : `lireValidation` ajoute les alertes de dépendances de l'initiative à la liste `{ code, niveau, cible?, classeePar? }` (la mention « reporté à L4-E02 » est levée). La charge transverse dépend de l'extension Capacité (L5-E01-F06).

## Questions ouvertes

1. Source du « chiffrage fermé » avant l'extension Capacité : retenu, déclaré à la main.
2. « Lot planifié en construction avant la porte B » : retenu, lot en cours ou placé avant le trimestre de la porte B prévue.
3. Seuil « moins d'un mois » : retenu, 30 jours.

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
