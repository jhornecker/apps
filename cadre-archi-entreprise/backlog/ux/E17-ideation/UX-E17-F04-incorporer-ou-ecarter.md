# UX-E17-F04-incorporer-ou-ecarter · Incorporer ou écarter une idée

**Epic** : UX-E17 · Idéation  
**Périmètre** : domaine, application, API, front  
**Sources** : demande du porteur du 11 décembre 2026  
**PNG** : 04, 05, 06, 07  
**LLD** : `docs/lld/ideation.md` (§ 4.3, 4.4)

## Story

En tant qu'architecte ou membre de la gouvernance, je veux incorporer une idée dans les initiatives, ou l'écarter avec un motif, pour traiter le pot commun.

## Règles

| RG-IDE-031 | L'architecte et la gouvernance (rôle `decideur`) incorporent ou écartent ; le porteur de portefeuille dans les portefeuilles de son périmètre (Q3). Bouton « Incorporer dans les initiatives » sur la fiche et sur la carte du matcher. |
| RG-IDE-032 | Incorporer : portefeuille et catégorie requis ; le serveur crée l'initiative « En qualification » qui reprend description, documents et enjeux visés (gains en commentaire) ; l'idée passe « Incorporée » et garde le lien. Une seule initiative par idée. |
| RG-IDE-033 | Écarter : motif obligatoire, explication et rattachement à une initiative existante facultatifs. |
| RG-IDE-034 | Le demandeur est prévenu dans les deux cas ; votes et commentaires restent consultables. |

## Critères d'acceptation

- [ ] Incorporer fait entrer l'initiative dans la liste normale et la retire des idées à l'étude.
- [ ] Écarter sans motif est refusé.
- [ ] Un rôle non autorisé reçoit un refus serveur.
