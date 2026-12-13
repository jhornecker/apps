# UX-E18-F01 · Corriger les trous de droits trouvés par l'état des lieux

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C0 (peut entrer dans TECH-E02, question Q1 de la LLD)  
**Périmètre** : application (`commandes/initiatives.ts`, `documents/pieces-jointes.ts`, `commandes/assistant.ts`)  
**LLD** : [catalogue-api-tools § 1.2](../../../docs/lld/catalogue-api-tools.md)

## Constat

Un porteur peut agir sur l'initiative d'un autre porteur par quatre commandes : `repondreQualification`, `renseignerValeur`, `joindreDocument` (essayés, 200) et `qualifierDepuisEdb` (lu dans le code). `joindreDocument` accepte en plus tout type d'objet existant.

## Story

En tant que porteur, je ne peux modifier, compléter ou qualifier que mes initiatives, afin que chacun n'agisse que sur ce qui le regarde.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F01-1 | Ces quatre commandes appliquent la garde commune des initiatives (`roleSurObjet` ou équivalent) : architecte partout, porteur sur ses initiatives (porteur ou créateur). |
| RG-CAT-F01-2 | `joindreDocument` par un porteur : initiative seulement, la sienne ; les autres types restent à l'architecte. |
| RG-CAT-F01-3 | Le refus est un 403 `non_autorise`, journalisé, comme les autres commandes. |

## Critères d'acceptation

- [ ] Un test par commande : porteur B → 403 sur l'initiative du porteur A ; porteur A → 200 ; architecte → 200.
- [ ] Un test transversal parcourt toutes les commandes `architecte + porteur` de la matrice et vérifie le refus du porteur B (liste d'exceptions écrite : `creerInitiative`, lots d'écriture, conversation).
- [ ] Porteur → 403 sur `joindreDocument` d'une application.
