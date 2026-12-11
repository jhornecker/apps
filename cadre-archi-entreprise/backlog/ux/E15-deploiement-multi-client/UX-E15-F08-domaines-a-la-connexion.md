# UX-E15-F08 · Contrôle des domaines autorisés à la connexion

**Epic** : UX-E15 · **Périmètre** : API (vérificateur de jeton, `configuration.ts`) · **LLD** : § 2.4 bis · **État** : à faire (L4), attend le feu vert du coordinateur

## Story

En tant qu'opérateur, je veux qu'une adresse hors des domaines du client n'entre jamais dans sa stack, même si un rôle lui a été donné par erreur.

## Règles

| RG | Règle |
| --- | --- |
| RG-DOM-01 | `CADRE_DOMAINES_AUTORISES` (rendue par le spawner) : un jeton dont l'adresse vérifiée n'est pas dans ces domaines est refusé. |
| RG-DOM-02 | Variable absente : aucun filtre (comportement actuel). |
| RG-DOM-03 | Refus journalisé (code neutre, sans l'adresse complète). |

## Critères d'acceptation

- [ ] Un jeton `x@gmail.com` avec un rôle valide est refusé ; `x@acme.exemple` est accepté.
