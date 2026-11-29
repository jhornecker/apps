# MVP-E07-F04 · Connexion et menu utilisateur

**Epic** : MVP-E07 · Front : socle  
**Lot** : MVP  
**Chaîne d'agents** : dev-front → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E07-F01, MVP-E04-F01  
**Référence spec** : Sécurité › Connexion ; Navigation générale

## Story

En tant qu'utilisateur, je veux voir qui je suis dans la barre haute, me connecter et me déconnecter, afin de maîtriser ma session et de savoir sous quel rôle j'agis.

## Critères d'acceptation

- [ ] Connecté : à droite de la barre haute, le nom, le rôle et l'avatar ouvrent un menu avec « Se déconnecter »
- [ ] « Se déconnecter » détruit la session du BFF (jeton anti-CSRF), termine la session chez l'IdP quand il l'indique, puis ramène sur le site
- [ ] Non connecté (session perdue, expirée) : un lien « Se connecter » mène à la connexion du BFF
- [ ] Menu accessible : bouton à l'état `aria-expanded`, fermeture par `Échap` (le focus revient au bouton) et par clic extérieur
- [ ] Aucun texte en dur ; aucune couleur en dur ; aucun jeton OIDC dans le navigateur

## Règles métier

- La destination de fin de session vient du BFF et n'est suivie que si c'est un chemin du site ou une URL https (localhost en http toléré) ; tout autre cas ramène à l'accueil.
- Le front n'accorde aucun droit : il affiche le rôle le plus élevé, le contrôle reste dans les use cases.

## Cas limites

- Session déjà expirée au clic : le BFF ou le réseau échoue, l'état local est vidé et l'utilisateur repart de l'accueil (qui relance la connexion).
- Double clic sur « Se déconnecter » : le bouton est désactivé pendant l'appel.
- Nom absent du jeton : libellé « Utilisateur ».

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
