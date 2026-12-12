# UX-E18-F09 · Les fonctions du chat deviennent des API

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C3-c  
**Dépend de** : F07, F08  
**Périmètre** : API (nouvelles routes d'aperçu), application (`chat/masse`, `chat/source`, `chat/tableau`)  
**LLD** : [catalogue-api-tools § 5.4](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant qu'équipe de Cadre, je veux que la mise à jour en masse, la lecture d'un tableau et le remplissage depuis une source soient des routes de l'API, afin qu'ils soient décrits dans le catalogue et ouvrables plus tard aux assistants externes.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F09-1 | `lire_tableau` → `GET /chat/conversations/:id/fichiers/:fichier/cellules` (lecture, sa conversation). |
| RG-CAT-F09-2 | `proposer_masse`, `preparer_masse_source` → `POST /apercus/masse` ; `remplir_depuis_source` → `POST /apercus/remplissage` (aperçus). |
| RG-CAT-F09-3 | `decrire_type` → `GET /catalogue/types/:type`. `poser_question` reste un geste du chat. |
| RG-CAT-F09-4 | Les garanties actuelles restent : le modèle ne voit aucune ligne de masse, aucune cellule hors bornes, aucun jeton. |

## Critères d'acceptation

- [ ] Les tests des lots UX-E13 (L3, L4, L5) passent sur le nouveau chemin.
- [ ] Les nouvelles routes sont dans l'OpenAPI ; fermées à `autre` tant que le réglage reste `lecture`.
