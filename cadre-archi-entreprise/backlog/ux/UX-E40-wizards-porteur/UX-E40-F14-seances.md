# UX-E40-F14 · Date limite d'inscription et inscription de la porte B

**Epic** : UX-E40 · **LLD** : § 2.2, 4.12, 4.13 (étape W7, après Q4 et Q5)

## Story

En tant que porteur, je veux savoir jusqu'à quand je peux m'inscrire à une séance, et inscrire ma porte B même si l'avis d'architecture n'est pas encore rendu (ou en faire la demande), pour ne pas rater le comité.

## Règles

| RG | Règle |
| --- | --- |
| RG-WIZ-60 | `SeancePossibleVue` sert `limiteInscription` et `inscriptionsCloses` partout. |
| RG-WIZ-61 | (après Q4) Effet d'une inscription après la date limite. |
| RG-WIZ-62 | (après Q5) Porte B sans avis rendu : inscription directe, ou demande listée « à inscrire » pour la gouvernance. |

## Critères d'acceptation

- [ ] Plus de « (date limite simulée) » dans les wizards.

## Tests

Domaine et requête : limite calculée, surcharge par séance.
