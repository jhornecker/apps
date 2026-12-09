# UX-E04-F07 · Fiche initiative commune : Arbitrer, Détail, Réduire

**Epic** : UX-E04 · Campagne budgétaire  
**Périmètre** : extension Budget ; front (lectures et commandes de F02, F06)  
**Spec** : § 5  
**Dépend de** : F02, F06

## Story

En tant qu'architecte, je veux ouvrir la même fiche depuis la grille et la Roadmap, pour arbitrer une initiative avec les mêmes règles quelle que soit la vue.

## Critères d'acceptation

- [ ] Un seul **panneau à droite** qui recouvre le tableau (voile) jusqu'à fermeture (✕, Échap, clic à côté) ; navigation au clavier
- [ ] Onglet **Arbitrer** (ouvert par un clic sur un bloc de Roadmap) : priorité, démarrage, durée, build de l'exercice → report N+1, annotation
- [ ] Onglet **🔍 Détail** (ouvert par 🔍 dans la grille) : situation (demandé, alloué, part antérieure, build de l'exercice, report) ; **sous-enveloppes** (libellé, nature, source, montant) avec ajout, modification, suppression ; composition de l'exercice en K€ et j/h ; run (annuel, nature, début, run de l'exercice) ; phasage par trimestre avec ETP ; charge transverse par fonction et % surchargeable ; lots en lecture
- [ ] Onglet **✂ Réduire** (ouvert par ✎ sur le coût total) : F06
- [ ] Mêmes règles quelle que soit la vue ; en lecture, le Détail reste accessible et rien n'est modifiable
- [ ] La fiche complète de l'initiative (`/fiches/:id`) reste accessible par un lien ; son en-tête rappelle coût total et charge (repris d'UX-E03)
- [ ] Maquette HTML validée avant le code ; composants du design system existant (le style du prototype n'est pas copié)
