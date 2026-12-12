# UX-E18-F07 · L'assistant lit par le MCP

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C3-a  
**Dépend de** : F05, F06  
**Périmètre** : application (`chat/`), API (`chat.ts`)  
**LLD** : [catalogue-api-tools § 5.1](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant qu'utilisateur du chat, je veux que l'assistant puisse lire tout ce que je peux lire dans Cadre (lots, dépendances, budget, enjeux…), afin qu'il réponde sur toute l'application et pas seulement sur 13 vues.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F07-1 | À chaque tour, l'API émet le jeton interne et ouvre un client MCP en mémoire ; le modèle reçoit `tools/list`. |
| RG-CAT-F07-2 | Plus aucun appel direct de cas d'usage pour exécuter un outil ; les 13 outils du registre sont retirés. |
| RG-CAT-F07-3 | Limites du chat gardées (taille des résultats, nombre d'appels par tour). |

## Critères d'acceptation

- [ ] Lecteur : l'assistant voit les lectures, aucune commande.
- [ ] Les scénarios de calibrage et les tests du chat passent (les lectures rendent les mêmes données).
- [ ] Règle depcruise : `chat/` n'importe aucun cas d'usage pour exécuter un tool.
