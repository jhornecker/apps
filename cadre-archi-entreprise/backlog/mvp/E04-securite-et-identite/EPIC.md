# MVP-E04 · Sécurité et identité

Connexion OIDC derrière un BFF, session sécurisée, rôles contrôlés dans les use cases, secrets externalisés.

**Ordonnancement** : Après E01 ; parallélisable avec E02-E03

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| MVP-E04-F01 | Connexion OIDC et BFF | MVP-E01-F01 | oui |
| MVP-E04-F02 | Session, CSRF et en-têtes | MVP-E04-F01 | non |
| MVP-E04-F03 | Rôles et contrôle d'accès | MVP-E04-F01, MVP-E02-F04 | non |
| MVP-E04-F04 | Configuration et secrets | MVP-E01-F01 | oui |
| MVP-E04-F05 | CSP en développement | MVP-E04-F02 | non |
| MVP-E04-F06 | Connexion en échec sans boucle | MVP-E04-F01, MVP-E07-F01 | non |
