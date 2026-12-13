# UX-E19-F05-ecrans-de-la-fiche · Écrans de la fiche et URL propres

**Epic** : UX-E19 · Fiche application : adéquation fonctionnelle et technique  
**Périmètre** : front  
**Sources** : demande du porteur du 13 décembre 2026 (fil « Corriger les onglets de la fiche »)  
**PNG** : 01, 02, 03  
**LLD** : `docs/lld/UX-E19.md`

## Story

En tant qu'utilisateur, je veux arriver sur la synthèse, aller d'un onglet à l'autre dans les deux sens, et que l'adresse reflète l'onglet ouvert, pour partager un lien, recharger ou revenir en arrière.

## Règles

| RG-ADQ-040 | Onglets : `synthese` (sans paramètre), `adequation-fonctionnelle`, `adequation-technique`, `commentaires`, `documents`, `historique`. |
| RG-ADQ-041 | L'onglet courant est toujours dans l'URL (`?onglet=xxx`), sauf la synthèse ; un changement d'onglet ajoute une entrée d'historique du navigateur. |
| RG-ADQ-042 | Anciens liens : `?onglet=notation` → `adequation-fonctionnelle` ; `?onglet=evaluations` → `adequation-technique` ; `/evaluations/EVA-NNN` → fiche de l'application, onglet technique. |
| RG-ADQ-043 | Synthèse : 3 cartes de même hauteur ; un bouton « Noter » par adéquation ; avis limité à 3 lignes, texte complet au survol et au focus clavier. |
| RG-ADQ-044 | Conformité à l'architecture en accordéon ; le stylo ouvre le panneau de niveau sur place. |

## Critères d'acceptation

- [ ] Synthèse → technique → fonctionnel → retour arrière ×2 : on revient sur technique puis synthèse.
- [ ] Recharger sur un onglet le garde ; un lien direct l'ouvre.
- [ ] Le bug initial ne se reproduit pas (on revient toujours sur un onglet déjà quitté).
- [ ] Captures à 1 280 et 390 px.
