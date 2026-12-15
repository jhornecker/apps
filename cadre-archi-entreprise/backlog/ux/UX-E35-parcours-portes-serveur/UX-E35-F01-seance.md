# UX-E35-F01 · Séance : type des points, inscrire, replanifier, rendre en séance

**En tant qu'** architecte qui anime le comité, **je veux** que chaque décision inscrite tombe dans le bon bloc (Design Authority, Portes A, Portes B, Autres points), pouvoir inscrire une décision à tout moment avant la séance et replanifier n'importe quel point, **afin de** préparer la séance sans détour.

## Critères d'acceptation

- Le type d'un point vient du serveur (`categorie`), jamais du titre.
- « Inscrire une décision » ajoute un point en dernier, garde les autres et ne change pas le statut de la séance ; une porte inscrite change aussi la séance de sa revue.
- « Replanifier » déplace un point sans issue vers une autre séance possible (même type d'instance), garde sa durée ; pour une porte, la date affichée sur la porte suit.
- Une porte se rend sur place une fois la séance démarrée (statut `tenue`).
- Refus clairs : séance tenue ou close, décision déjà rendue, déjà inscrite ailleurs, séance qui ne convient pas.

**État** : LLD § 2.1, 4.1, 4.2, 4.8 (étapes P1, P2).
