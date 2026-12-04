# UX-E04-F03 · Mode édition et historique par objet

**Epic** : UX-E04 · Campagne budgétaire  
**Périmètre** : extension Budget ; application, API, front  
**Spec** : § 6 « Mode édition » ; décision du porteur : abandon du brouillon de roadmap  
**Prototype** : bascule Lecture / ✎ Édition de toutes les vues ; `registre.html` ; capture `img/registre.png`

## Story

En tant qu'architecte, je veux modifier directement la version courante quand je suis en mode édition, et retrouver qui a changé quoi, pour arbitrer en séance sans brouillon ni validation.

## Critères d'acceptation

- [ ] Bascule **Lecture / ✎ Édition**, commune à toutes les vues de la campagne, mémorisée pour l'utilisateur ; en lecture, rien n'est modifiable (icônes ✎ grisées), le détail reste accessible
- [ ] En édition : **écriture directe** sur la version courante, par les commandes existantes ou nouvelles ; pas de brouillon, pas de validation, pas de session
- [ ] Chaque modification est tracée dans l'**historique de l'objet** : qui, quand, champ, avant → après, motif pour une réduction ; lisible dans l'onglet Historique de la fiche et dans « Registre & historique »
- [ ] Le serveur reste l'autorité sur les droits (le mode édition n'est qu'un masque d'affichage) ; tout le monde peut éditer pour l'instant
- [ ] Compteur « modifications depuis le dernier snapshot » (F04)

## Critères Étant donné / Quand / Alors

- Étant donné le mode lecture, alors les cases ✎ sont grisées et aucune commande n'est envoyée.
- Étant donné le mode édition, quand je change le build 2027 d'une initiative, alors la valeur est écrite tout de suite et l'historique montre « 730 → 584 K€ » avec mon nom.
