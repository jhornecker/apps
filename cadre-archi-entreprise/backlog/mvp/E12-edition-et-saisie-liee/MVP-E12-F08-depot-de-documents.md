# MVP-E12-F08 · Dépôt de documents moderne

**Epic** : MVP-E12 · Édition et saisie liée au référentiel  
**Lot** : MVP  
**Chaîne d'agents** : dev-front → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E07-F03  
**Référence spec** : Écrans (fiches, documents)

## Story

En tant qu'utilisateur, je veux déposer des fichiers par glisser-déposer, afin de joindre un document sans passer par le bouton natif du navigateur.

## Critères d'acceptation

- [ ] Une zone de dépôt (glisser-déposer ou « parcourir ») remplace le bouton de fichier natif, accessible au clavier (focus visible, Entrée et Espace)
- [ ] Plusieurs fichiers à la fois, envoyés un par un, avec l'état de chaque envoi ; la fiche est rechargée une fois à la fin
- [ ] Un type non accepté est signalé tout de suite (sans envoi) ; le serveur reste l'autorité sur le type et la taille
- [ ] Un échec reste visible avec le nom du fichier ; les succès disparaissent de la file
- [ ] La liste des documents montre une pastille de type (couleur par famille) et le nom en lien de téléchargement

## Règles métier

- Types acceptés = ceux du serveur : docx, pptx, xlsx, pdf, md, png, jpg.
- Aucune couleur en dur : variables de thème.

## Cas limites

- Même fichier redéposé : l'`input` est réinitialisé, l'événement se redéclenche.
- Survol d'un élément enfant de la zone : compteur d'entrées, pas de clignotement.
- Zone occupée pendant l'envoi : dépôts ignorés.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
