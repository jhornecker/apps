# L3-E02-F02 · Faire avancer un objet (statut, étape, lot)

**Epic** : L3-E02 · **Lot** : L1 · **Dépend de** : L3-E02-F01

## Story

En tant que porteur ou architecte, je veux demander « passe INI-009 en instruction » ou « marque le lot L2 livré » pour que le chat propose la transition, que je confirme.

## Critères d'acceptation

- [ ] Action `changer_statut` : statut ou étape cible par code neutre ; le code vérifie que la transition est atteignable (cycle de vie du domaine)
- [ ] Statuts de lot inclus (`changerStatutLot`)
- [ ] Transition impossible : le chat l'explique avec la raison du domaine, aucune carte
- [ ] Exclus : accepter ou refuser une ADR, franchir une porte, élire un scénario, supprimer un objet ; le chat renvoie vers l'écran concerné

Précisés :

1. Étant donné un lot `a_planifier`, quand je demande « livré », alors le chat propose les statuts atteignables seulement.
2. Étant donné « accepte l'ADR-012 », alors le chat répond que la décision se prend en revue, avec le lien vers l'écran.
3. Étant donné une initiative bloquée par une ADR bloquante, alors le refus du domaine est repris tel quel.
