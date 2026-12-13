# UX-E21-F05 · Périmètre de la revue (initiative ou lots)

**Epic** : UX-E21 · Revue d'engagement  
**Périmètre** : domaine, application, front  
**LLD** : `docs/lld/revue-engagement.md` (§ 2.2, 2.5, 2.6) · **Q5 tranchée (D18)** ; Q11 tranchée (D22)

## Story

En tant que membre du comité d'investissement, je veux valider une porte B sur une partie des lots seulement, pour ne lancer que ce qui est prêt et faire repasser la suite.

## Règles

| RG-REV-25 | Une revue B ou intermédiaire porte l'initiative entière (défaut) ou n'importe quel ensemble de 1 à 20 lots non abandonnés de l'initiative (D24). Seul ce qui est dans le périmètre est engagé. La porte A porte toujours l'initiative. |
| RG-REV-28 | Lots couverts = union des périmètres de la porte B franchie et des revues intermédiaires confirmées ou réduites ; la portée « initiative » couvre tous les lots, présents et à venir ; une porte B non passée couvre tout. Calculés par le serveur. |
| RG-REV-29 | Le chiffrage est « ferme » pour les lots couverts, « macro » pour les autres. |
| RG-REV-27 | Q11 tranchée (D22) : un lot qui démarre hors des lots couverts lève une alerte orange `lot_hors_perimetre` (jamais bloquante), avec « Demander une revue » prérempli de ce lot. |

## Critères d'acceptation

- [ ] La frise et l'onglet Gouvernance disent le périmètre de la porte B (« lots L1, L2 »).
- [ ] L'onglet Réalisation dit pour chaque lot couvert par quelle revue il a été validé.
