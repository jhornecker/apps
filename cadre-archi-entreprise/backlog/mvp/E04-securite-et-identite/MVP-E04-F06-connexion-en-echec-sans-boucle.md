# MVP-E04-F06 · Connexion en échec sans boucle

**Epic** : MVP-E04 · Sécurité et identité  
**Lot** : MVP  
**Chaîne d'agents** : dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E04-F01, MVP-E07-F01  
**Référence spec** : Sécurité › Connexion

## Story

En tant qu'utilisateur, je veux comprendre pourquoi la connexion échoue quand l'IdP est injoignable ou mal configuré, afin de ne pas voir l'écran tourner en boucle.

## Critères d'acceptation

- [ ] `/auth/connexion` : si le document de découverte de l'IdP est inaccessible ou refusé, redirection vers `/connexion-impossible` (page sans mise en page, sans redirection automatique), sans cookie posé
- [ ] La cause (code d'erreur seulement) est journalisée côté serveur ; aucun secret, aucune URL, aucun message brut
- [ ] Le layout principal ne relance pas la connexion deux fois en moins de 20 s : il affiche « Connexion impossible » avec un lien « Réessayer la connexion »
- [ ] Une session valide efface la trace de tentative ; un stockage de navigateur indisponible ne bloque pas la connexion normale

## Règles métier

- La page « connexion impossible » est publique : elle ne lit ni session ni donnée.

## Cas limites

- Page d'erreur de Nuxt rendue avec le layout principal (cause de la boucle d'origine) : couverte par le garde-fou du layout.
- Horloge système reculée : la fenêtre de 20 s ne bloque pas indéfiniment.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
