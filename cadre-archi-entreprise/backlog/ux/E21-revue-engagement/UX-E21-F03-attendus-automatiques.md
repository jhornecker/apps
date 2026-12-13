# UX-E21-F03 · Attendus cochés automatiquement

**Epic** : UX-E21 · Revue d'engagement  
**Périmètre** : domaine, application  
**Sources** : section 9 du document des décisions d'usabilité (13 décembre 2026)  
**LLD** : `docs/lld/revue-engagement.md` (§ 2.5)

## Story

En tant que porteur, je veux que les attendus d'une revue se cochent dès que la donnée existe, pour ne jamais ressaisir ce que Cadre sait déjà.

## Règles

| RG-REV-10 | Macro-chiffrage (A) et chiffrage fermé (B) : automatiques, avec l'indication « macro » ou « ferme ». |
| RG-REV-11 | Architecture simple (A) : avis favorable de la Design Authority rattaché à la revue. HLD et analyse sécurité (B) : document lié **et** avis favorable de la Design Authority ; un seul des deux, ou un avis « avec réserves », = partiel jusqu'à un avis favorable (porteur, 13 décembre 2026). |
| RG-REV-12 | Cadrage détaillé : reste à la main. Valeur, complexité, portefeuille et origine, lots, charge transverse : automatiques. |
| RG-REV-13 | Un attendu automatique ne se coche pas à la main (refus serveur). |
| RG-REV-23 | Exception : un attendu d'architecture partiel à cause d'un avis « avec réserves » peut être forcé par l'architecte, motif obligatoire, affiché « forcé ». |
| RG-REV-21 | Confiance du chiffrage déclarée une fois dans le formulaire (indicative, macro, ferme), plafonnée par le serveur (pas de macro sans coût, pas de ferme sans démarrage), lue par les attendus, la Roadmap et la frise. |
| RG-REV-22 | Les attendus d'une revue tranchée sont figés : son score ne bouge plus. |

## Critères d'acceptation

- [ ] Chaque attendu automatique dit d'où il vient (« auto · 3 lots », « auto · lien dans Architecture »).
- [ ] Les attendus déjà cochés à la main sur un code devenu automatique sont remplacés par le calcul à la conversion.
