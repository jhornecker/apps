# UX-E22-F07 · Refaire le graphe depuis une image ou une diapositive

**Epic** : UX-E22 · **Périmètre** : port Assistant, rendu Python, application, API, front · **LLD** : § 2.9

## Story

En tant qu'architecte, je charge le schéma d'un pptx (image ou diapositive) et Cadre me propose le même graphe, au propre, dans l'éditeur.

## Règles

| RG-GRA-50 | Image png/jpg (5 Mo) ou pptx (20 Mo) + numéro de diapositive ; fichier jamais stocké. |
| RG-GRA-51 | Diapositive à formes reliées : description structurée envoyée au modèle ; diapositive image : image envoyée. |
| RG-GRA-52 | Le modèle propose boîtes, flux, positions et les marques demandées ; jamais d'identifiant d'application. |
| RG-GRA-53 | Le code revalide, borne les positions et rapproche les boîtes du référentiel par titre (un seul candidat lisible). |
| RG-GRA-54 | Rien n'est écrit : l'aperçu s'applique dans l'éditeur, « Enregistrer » écrit. Sans assistant : `assistant_inactif`. |

## Critères d'acceptation

- [ ] PNG du bouton et de l'aperçu validé par le porteur avant le code.
- [ ] Cœur `reconstruireSchema` appelable sans initiative (fil des données maîtres), marques `maitre` rendues sur demande.
- [ ] Tests : image, diapo à connecteurs, diapo image seule, sortie invalide, rapprochement ; pytest de la lecture de diapositive.
