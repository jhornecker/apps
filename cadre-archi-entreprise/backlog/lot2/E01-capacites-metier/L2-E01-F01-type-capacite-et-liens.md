# L2-E01-F01 · Type capacité et liens

**Epic** : L2-E01 · Capacités métier  
**Lot** : Lot 2  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : aucune  
**Référence spec** : Écrans › 9. Capacités métier

## Story

En tant qu'architecte, je veux un type capacité (domaine, capacité, sous-capacité) relié aux enjeux, gaps et applications.

## Critères d'acceptation

- [ ] Schéma zod capacite, ID CAP
- [ ] Liens vise (enjeu → capacité), porte_sur (gap → capacité), sert (application → capacité)

## Règles métier

1. Le type `capacite` (ID `CAP-NN`) a trois niveaux : domaine, capacité, sous-capacité (spec, Écrans › 9, « Liste »). Il porte ID, libellé (`titre`), description (`corps`), responsable métier ; maturité actuelle et cible, criticité (« Métadonnées »).
2. Arborescence : un domaine n'a pas de parent, une capacité a un domaine pour parent, une sous-capacité a une capacité pour parent (« deux ou trois niveaux »).
3. Liens, déclarés dans l'objet source seulement (spec, Types de liens) : `enjeu vise capacite`, `gap porte_sur capacite`, `application sert capacite` avec la couverture `totale` ou `partielle`.
4. Un lien hors de ces couples est rejeté ; un lien en double ou vers soi-même aussi (règles existantes).
5. Les capacités sont reprises du pptx, pas remodélisées (spec, 9) : aucun champ au-delà de la spec.
6. Création par `CreerCapacite` (spec, Commandes › Référentiel), réservée à l'architecte ; modification par la commande générique de modification (liste blanche), liens par la gestion des liens existante.

## Critères d'acceptation (détaillés)

- Étant donné un domaine valide, quand on le crée sans parent, alors il reçoit `CAP-01` (puis `CAP-02`…) au statut `active`.
- Étant donné un domaine, quand on crée une sous-capacité dont le parent est ce domaine, alors la création est refusée (`validation / parent_niveau`).
- Étant donné une capacité sans parent, ou un domaine avec parent, alors refus (`parent_requis` / `parent_interdit`).
- Étant donné un parent inexistant, alors `objet_introuvable`.
- Étant donné une application, quand elle déclare `sert` vers une capacité avec couverture `partielle`, alors le lien est accepté ; sans couverture, refus (`validation / lien.couverture / requis`).
- Étant donné un enjeu, quand il déclare `vise` vers une capacité (sans niveau), alors accepté ; avec un niveau, refus ; et `initiative vise gap` sans niveau est refusé.
- Étant donné un gap, quand il déclare `porte_sur` vers une capacité, alors accepté. Une initiative qui vise une capacité, une capacité qui déclare un lien : refus (`lien_couple_interdit`).
- Un rôle autre qu'architecte ne crée pas de capacité (`non_autorise`).
- La capacité s'écrit dans `capacites/CAP-NN.md`, se relit à l'identique, se retrouve par l'index (liste, liens entrants, recherche).

## Cas limites

- Parent retiré (`retiree`) : refus pour une nouvelle capacité fille.
- Lien `sert` d'un gap vers un enjeu sans couverture reste valide ; la couverture est refusée hors `application sert capacite`.
- Fichiers de liens existants (`vise` avec niveau, `sert` sans couverture) se relisent sans changement.
- Maturité hors de 1 à 5 : refus. Maturité cible inférieure à l'actuelle : acceptée (indicatif).
- Cycle de vie : `active` → `retiree` ; `retiree` est final, et une capacité retirée n'est plus modifiable.
- Sans IA : aucun cas, la feature n'utilise pas l'assistant.

## Dépendances

Aucune. Prépare L2-E01-F03 (carte) et L2-E01-F02 (import, qui dépend aussi de L2-E03-F01).

## Questions ouvertes

1. Statuts du cycle de vie de la capacité (spec muette) : hypothèse `active`, `retiree`.
2. Échelle de maturité : hypothèse 1 à 5.
3. Déplacer une capacité dans l'arborescence (changer le parent) : non prévu ici.
4. Attributs facultatifs sur `vise` et `sert` : voir `docs/adr/ADR-PROJET-liens-capacites.md` (proposé).

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E01-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
