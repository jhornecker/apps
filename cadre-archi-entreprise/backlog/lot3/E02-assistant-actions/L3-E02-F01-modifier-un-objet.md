# L3-E02-F01 · Modifier un objet par conversation

**Epic** : L3-E02 · **Lot** : L1 · **Chaîne** : refinement → architecte-lld → dev-back + dev-front → audit · **Dépend de** : L3-E01-F03

## Story

En tant qu'architecte, décideur ou porteur, je veux dire au chat « passe le porteur de INI-009 à Marie et ajoute une échéance en T3 » pour que l'assistant propose la modification, que je la vérifie, puis que je la confirme.

## Critères d'acceptation

- [ ] Outil `proposer_action` avec l'action `modifier` : objet par ID, champs par nom, valeurs ; le modèle ne fournit jamais de statut, de lien ni de date technique
- [ ] Seuls les champs de la **liste blanche** du type sont acceptés (la même que le formulaire) ; un autre champ est refusé avec la raison
- [ ] Carte « avant → après » champ par champ, calculée par le code
- [ ] Confirmation : exécution par la commande de modification existante, au nom de l'utilisateur ; étiquette `chat-ia` et commentaire d'auteur `assistant`
- [ ] Types couverts : initiative, gap, règle, enjeu, capacité, application, non-conformité, instance, scénario, décision en brouillon

Précisés :

1. Étant donné « renomme INI-009 en Socle client », quand je confirme, alors le titre change et la fiche porte `chat-ia`.
2. Étant donné un champ non modifiable (ID, auteur, historique), alors la proposition est refusée sans carte.
3. Étant donné un objet modifié par quelqu'un d'autre entre la proposition et mon clic, alors la proposition est périmée et rien n'est écrit.
4. Étant donné un lecteur, alors aucune carte de confirmation ne lui est proposée (403 journalisé si forcé).
5. Étant donné une ADR acceptée, alors sa modification est refusée comme sur l'écran.
