# UX-E18-F08 · L'assistant écrit par simulation, carte et confirmation

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étapes** : C2-a (essai), C3-b  
**Dépend de** : F06, F07 ; moteur des lots (UX-E14)  
**Périmètre** : application (dépôt de simulation, lots), API, front (carte)  
**LLD** : [catalogue-api-tools §§ 5.2, 5.3](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant qu'architecte, je veux demander à l'assistant de lier une initiative à trois capacités, voir la carte du résultat, et confirmer, afin que l'assistant puisse faire tout ce que je peux faire, sans rien écrire dans mon dos.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F08-1 | Une commande appelée par l'assistant est **simulée** (dépôt de simulation : lectures réelles, écritures en mémoire), jamais exécutée. |
| RG-CAT-F08-2 | Les commandes `simulable` (qui n'écrivent que dans le dépôt d'objets) passent par simulation et carte. Les autres (notification, appel au modèle, fichier) sont proposées aussi, avec une carte « sans aperçu » qui énonce les `effets` déclarés au catalogue ; droits et arguments vérifiés avant la carte ; rien ne part avant la confirmation (Q5). |
| RG-CAT-F08-3 | La confirmation rejoue la commande réelle avec l'identité de l'utilisateur, après contrôle d'empreinte (conflit sinon). |
| RG-CAT-F08-4 | Plusieurs commandes d'un tour = un lot (moteur UX-E14 élargi : opération = commande du catalogue + entrée). |
| RG-CAT-F08-5 | En-tête de simulation accepté seulement en appel interne avec la provenance `assistant`. |

## Critères d'acceptation

- [ ] C2-a : essai sur `lierInitiative`, `modifierObjet`, `ajouterLot` ; index et verrous non touchés ; décision écrite (poursuivre ou aperçus dédiés).
- [ ] Rien n'est écrit avant la confirmation ; un objet modifié entre-temps donne un conflit.
- [ ] Trace `canal: assistant` et repère de la saisie gardés.
