# UX-E04-F08 · Cadre commun des vues : barre de vue, bandeau, infobulles

**Epic** : UX-E04 · Campagne budgétaire  
**Périmètre** : front  
**Spec** : § 3 bis, § 4.1  
**Dépend de** : F01, F02

## Story

En tant qu'utilisateur, je veux une barre et un bandeau identiques sur la grille et les vues Roadmap, pour passer d'une vue à l'autre sans perdre mes repères.

## Critères d'acceptation

- [ ] **Barre de vue fixe**, identique partout et qui ne bouge jamais : **[▦ Grille | ▬ Roadmap]** toujours en premier ; en Roadmap seulement, **[Simplifiée | Capacitaire | Budget]** ; à droite, l'état **Lecture / ✎ Édition** et le bouton **📷 Snapshot** ; aucun titre variable dans la barre
- [ ] **Bandeau en accordéon** sur la grille et les trois vues Roadmap : replié = enveloppe globale · disponible · total ferme · avec « à placer » · écart ; déplié = + tableau par enveloppe (montant ou « réserve », total, écart, dont provisoire, report N+1, ligne réserve non affectée) + capacité ETP par trimestre ; déplié par défaut dans la grille, replié dans la Roadmap ; état mémorisé par vue
- [ ] **Infobulles au survol** (et au focus clavier) sur tous les graphiques et blocs : bloc Roadmap, barre du capacitaire, barre du budget, avec les informations listées au § 3 bis
- [ ] Filtres conservés d'une vue à l'autre
- [ ] Aucun texte en dur ; thèmes par variables CSS
