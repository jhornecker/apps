# UX-E18-F06 · Catalogue de tools généré et serveur MCP unique

**Epic** : UX-E18 · Catalogue d'API et de tools  
**Étape** : C2-c  
**Dépend de** : F02, F05  
**Périmètre** : mcp (`outils.ts`, `perimetre.ts`, `composition.ts`), API (`mcp-ecriture.ts`)  
**LLD** : [catalogue-api-tools §§ 3, 4](../../../docs/lld/catalogue-api-tools.md)

## Story

En tant qu'assistant externe, je veux voir comme tools toutes les lectures que mon utilisateur a le droit de faire, décrites pour moi, afin de répondre sans qu'une liste à part soit maintenue.

## Règles

| RG | Règle |
| --- | --- |
| RG-CAT-F06-1 | Tool = entrée du catalogue avec `outil` (nom snake_case, description pour le modèle) ; listé seulement sur déclaration (socle choisi, une trentaine à une cinquantaine) ; le reste atteignable par `chercher_operation` et `appeler_operation` (§ 3.2), filtrés par rôle et provenance ; liste « jamais exposés » figée par un test. |
| RG-CAT-F06-2 | `tools/list` filtré par rôle et provenance ; `tools/call` appelle la route par `inject()` avec le jeton de l'appelant. |
| RG-CAT-F06-3 | Sortie délimitée (`<donnee>`) et tronquée comme aujourd'hui ; un fichier rend un lien, pas son contenu. |
| RG-CAT-F06-4 | Un seul serveur `/mcp`, dans le processus de l'API (Q2) ; protocole, limites et contrôle d'`Origin` gardés. |
| RG-CAT-F06-6 | **Intentions rhabillées** (§ 3.1) : nom verbe_objet, description métier (quand, effet, refus, droits, exemples), un tool par intention sur une route générique (préréglage du type et des champs), champs décrits en français ; `docs/api/tools.md` généré et relu par le porteur. |
| RG-CAT-F06-5 | `perimetre.ts` et les restrictions par type disparaissent. |

## Critères d'acceptation

- [ ] Un lecteur externe trouve par `chercher_operation` des lectures que le MCP actuel n'expose pas (ex. lots d'une initiative) et les appelle ; il ne découvre aucune commande.
- [ ] `appeler_operation` sur une opération `outil: false` ou inconnue : même refus, sans fuite.
- [ ] Un appel de tool hors droit rend le 403 de l'API, sans fuite d'existence (404 pour l'objet invisible, comme l'API).
- [ ] Test : noms uniques au format verbe_objet, description et exemple présents ; `PATCH /objets/{id}` donne `modifier_initiative`, `modifier_application`… avec les seuls champs du type.
- [ ] Journal : une ligne par appel (outil, provenance, statut, durée), sans argument.
- [ ] Le socle de lecture du LLD § 3.4 est listé (fiches en grappe `lire_initiative`, `lire_application`, `lire_decision`, `lire_fiche` ; 4 arbres avec `racine` et `profondeur` ; `lister_<objet>` ; vues transverses ; `rechercher`), sans champ d'affichage.
