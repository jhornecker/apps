# L3-E01 · Assistant IA

Un chat assistant ancré en bas de l'application : questions sur les données et sur l'application, fichiers déposés, création d'objets par conversation avec synthèse et confirmation, puis un premier serveur MCP.

**Ordonnancement** : Lot 3 (spec d'epic : `docs/epics/L3-E01.md`)

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| L3-E01-F01 | Socle conversationnel | — | non |
| L3-E01-F02 | Dépôt de fichiers dans le chat | L3-E01-F01 | non |
| L3-E01-F03 | Création d'objets par conversation | L3-E01-F01 | non (même lot que F02, qui lui fournit les fichiers) |
| L3-E01-F04 | Premier serveur MCP (initiatives et ADR) | L3-E01-F01 | oui, après F01 (autre agent) |

Lots : L1 = F01 ; L2 = F02 + F03 ; L3 = F04.
