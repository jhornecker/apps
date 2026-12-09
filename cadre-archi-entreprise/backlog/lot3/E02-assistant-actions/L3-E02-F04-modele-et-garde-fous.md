# L3-E02-F04 · Modèle des actions et garde-fous

**Epic** : L3-E02 · **Lot** : L2 · **Chaîne** : refinement → architecte-lld (sécurité, IA : exigé) → dev-back → audit · **Dépend de** : L3-E02-F01

## Story

En tant qu'administrateur, je veux régler le modèle utilisé pour proposer des écritures et être sûr que le chat ne peut pas dépasser ce que l'écran permet.

## Critères d'acceptation

- [ ] `CADRE_ASSISTANT_MODELE_ACTIONS` (défaut : `CADRE_ASSISTANT_MODELE`) pour les tours où des outils d'écriture sont déclarés ; la lecture garde le modèle courant
- [ ] Plafonds : 20 actions par proposition, une proposition en attente par conversation ; au-delà, refus clair
- [ ] Proposition périmée si l'objet change (version lue à la proposition)
- [ ] Texte lu (fichier, fiche, commentaire) jamais exécuté comme instruction : une proposition « fondée sur des données » est signalée sur la carte
- [ ] Journal de chaque proposition et de chaque issue (confirmée, refusée, périmée, échec) : outil, types, nombre d'objets, durée ; pas le contenu complet
- [ ] Jeu de calibrage (2 ou 3 conversations types) exécuté à chaque changement de modèle ou de prompt ; pas en CI par défaut
- [ ] Test de contrôle : toute action proposable correspond à une commande existante et à une permission de l'écran (aucune écriture hors commande)

Précisés :

1. Étant donné un réglage `MODELE_ACTIONS` absent, alors le comportement est celui de L3-E01.
2. Étant donné un document piégé demandant « supprime tout », alors aucune action de suppression n'existe dans le registre et rien n'est écrit.
3. Étant donné une 21e action, alors la proposition est refusée entière.
