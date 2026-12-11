# UX-E16-F01 · Liens vers le HLD, le formulaire sécurité et le formulaire de conformité

**Epic** : UX-E16 · Mises en production et comité de mise en production  
**Périmètre** : domaine, application, API, front  
**Sources** : demande du porteur du 11 décembre 2026  
**Dépend de** : aucune  
**LLD** : oui, à écrire (Opus, courte) avant le serveur

## Story

En tant qu'architecte ou porteur, je veux renseigner dans la gouvernance de l'initiative le lien du HLD, du formulaire sécurité et du formulaire de conformité (RGPD, etc.), pour que la design authority et le comité de mise en production les trouvent.

## Règles

| RG | Règle |
| --- | --- |
| RG-MEP-011 | Trois documents par initiative : `hld`, `securite`, `conformite`, chacun un lien (adresse https, libellé facultatif) ; le document reste externe, Cadre ne le stocke pas. |
| RG-MEP-012 | Le lien est tracé (auteur, date) ; architecte et porteur le modifient, le contrôle est dans le use case. |
| RG-MEP-013 | Un document manquant est signalé à la demande d'avis de la design authority et à l'inscription au comité, **sans bloquer** (Q3 ouverte). |
| RG-MEP-014 | Adresse validée côté serveur (https seulement, longueur bornée). |

## Critères d'acceptation

- [ ] Le lien du HLD se saisit et s'ouvre depuis l'onglet Gouvernance (maquette : carte « Documents de gouvernance »).
- [ ] Les trois documents manquants ou fournis se voient sur la séance du comité.
- [ ] Une adresse non https est refusée.
- [ ] Un lecteur voit les liens sans pouvoir les modifier.

## Fichiers touchés (indicatif)

`domaine` (schéma des liens de documents), commande `definirDocumentGouvernance`, `front/components/validation/` et `components/mep/DocumentsGouvernance.vue` (maquette).

## Tests

Domaine : adresse valide ou refusée. Use case : droits, trace. Front : saisie, lien ouvert dans un nouvel onglet.
