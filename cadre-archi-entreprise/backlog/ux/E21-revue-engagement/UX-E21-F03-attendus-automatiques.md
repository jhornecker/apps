# UX-E21-F03 · Attendus cochés automatiquement

**Epic** : UX-E21 · Revue d'engagement  
**Périmètre** : domaine, application  
**Sources** : section 9 du document des décisions d'usabilité (13 décembre 2026)  
**LLD** : `docs/lld/revue-engagement.md` (§ 2.5)

## Story

En tant que porteur, je veux que les attendus d'une revue se cochent dès que la donnée existe, pour ne jamais ressaisir ce que Cadre sait déjà.

## Règles

| RG-REV-10 | Macro-chiffrage (A) : coût saisi. Chiffrage fermé (B) : budget proposé de la revue B renseigné (montant et durée) ; c'est l'acceptation de la B qui rend le chiffrage ferme. |
| RG-REV-11 | Architecture simple (A) : avis favorable de la Design Authority rattaché à la revue. HLD et analyse sécurité (B) : document lié **et** avis favorable de la Design Authority ; un seul des deux, ou un avis « avec réserves », = partiel jusqu'à un avis favorable (porteur, 13 décembre 2026). |
| RG-REV-12 | Cadrage détaillé : reste à la main. Valeur, complexité, portefeuille et origine, lots, charge transverse : automatiques. |
| RG-REV-13 | Un attendu automatique ne se coche pas à la main (refus serveur). |
| RG-REV-23 | Exception : un attendu d'architecture partiel à cause d'un avis « avec réserves » peut être forcé par l'architecte, motif obligatoire, affiché « forcé ». |
| RG-REV-21 | Maturité du chiffrage calculée, jamais saisie : indicative sans coût, macro avec coût avant la porte B, ferme après la porte B pour les lots couverts. Affichée en lecture seule dans le formulaire, lue par les attendus, la Roadmap et la frise (D19). |
| RG-REV-22 | Une revue tranchée est figée (instantané) : son score ne bouge plus (D20). |

## Critères d'acceptation

- [ ] Chaque attendu automatique dit d'où il vient (« auto · 3 lots », « auto · lien dans Architecture »).
- [ ] Les attendus cochés à la main dans les seeds sur un code devenu automatique disparaissent à la réécriture (Q6 : pas de conversion).
