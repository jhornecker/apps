# UX-E15-F09 · Publication des images versionnées par la CI

**Epic** : UX-E15 · **Périmètre** : `.github/workflows` (PR séparée) · **LLD** : § 2.5 · **État** : à faire (L5)

## Story

En tant qu'opérateur, je veux tirer une version donnée de Cadre pour chaque client, sans construire les images sur la VM.

## Règles

- Images `ghcr.io/jhornecker/cadre-{api,front,mcp,rendu}:<version>`, privées, construites une fois par version.
- Un client peut rester sur une version pendant qu'un autre monte.
