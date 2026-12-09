# UX-E10-F10 · Écran : référentiel des technologies

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : front (requêtes et commandes de F04, F05)  
**Sources** : N9 ; maquette validée le 6 décembre 2026, `07_referentiel_techno.html`  
**Dépend de** : F04, F05  
**LLD** : non (maquette validée + schémas des requêtes)

## Contexte

Le référentiel des technologies (F04) et sa synchronisation (F05) ont besoin d'une rubrique : menu « Technologies » (avec son compteur) sous « Applications », catalogue par version, détail d'une technologie, dates saisies à la main, effet sur les applications.

## Story

En tant qu'architecte, je veux consulter le catalogue des technologies, voir d'où vient chaque date, la corriger ou la saisir quand la source n'en a pas, et lancer une synchronisation, pour tenir à jour la fin de support du parc.

## Règles d'affichage

| RG | Règle | Source |
| --- | --- | --- |
| RG-VTE-01 | Page `/technologies`, entrée de menu « Technologies » (compteur). En-tête : nombre de technologies, source et date de la dernière synchronisation, non positionnées. Filtres : catégorie, position, fin de support ; recherche. | maquette 07 |
| ~~RG-VTE-02~~ | ~~Actions : « Synchroniser avec endoflife.date » (masqué si désactivé, F05), « Importer un fichier (hors ligne) » (`ZoneDepot`), « + Technologie ».~~ Rayée en L5 : l'import hors ligne est abandonné (F05 Q4) ; « Synchroniser » et « + Technologie » sont des gestes annoncés par le serveur, désactivés avec leur raison. | maquette 07 |
| RG-VTE-03 | Compteurs par position, non positionnées, dates par source. Encadré « Source des dates de fin » (ce que donne la source, date, fréquence). | maquette 07 |
| RG-VTE-04 | **Dernière synchronisation** : liste des changements (technologie, version, ce qui change) et leur effet (« APP-002, APP-009 à revoir » ou « aucun effet sur les notes »). | maquette 07 |
| RG-VTE-05 | **Alerte** : « N technologies en fin de support avant <date> touchent N applications, dont N de criticité haute », lien « Voir sur la carte TIME ». | maquette 07 |
| RG-VTE-06 | **Catalogue** : une ligne par technologie et version majeure, groupée par catégorie : Technologie, Version, Position, Fin de support, Source (`endoflife.date` / « à la main »), Applis ; tri par colonne ; clic → détail. | maquette 07 |
| RG-VTE-07 | **Détail** (panneau latéral) : position par version (« Changer »), applications par version, dates et source (« Voir la source ↗ », lien externe vers la page publique du produit), « Corriger à la main (la source reste affichée) ». | maquette 07 |
| RG-VTE-08 | **Dates saisies à la main** : technologies absentes de la source ou sans calendrier, avec motif ; « Modifier », « Saisir », « Chercher dans la source » (correspondance de produit, F05). | maquette 07 |
| RG-VTE-09 | **Effet sur les applications** et **Positions** : textes d'aide (barème du critère, définition des positions), depuis les fichiers de langue. | maquette 07 |

## Critères d'acceptation

- [ ] Fidèle à `07_referentiel_techno.html` ; `Tableau`, `Carte`, `PastilleEditable` (position), `ZoneDepot`, `Dialogue` en tiroir pour le détail
- [ ] Aucun texte en dur (`locales/fr/technologies.json`) ; lien externe en `rel="noopener noreferrer"`
- [ ] Hors rôle architecte : lecture seule
- [ ] Playwright : corriger à la main une date avec un motif, voir la source affichée à côté et l'application concernée passer « à revoir » (**non fait en L5** : pas d'outillage e2e, dette d'epic)

> À porter au lot L5 (audit L2, m1) : côté front, section de fiche `sortant_utilise` (attributs de version : liste de cycles), motif d'ID `TEC-`, type `technologie` dans `TypeObjet`, interrupteur `synchronisationAuto` verrouillable (maquette 08), fin atteinte sans date affichée « hors support ».

## Maquette de référence

`07_referentiel_techno.html`.

## Tests

- Composants : ligne de catalogue (source, position), liste des changements, alerte.
- Playwright : parcours ci-dessus (~~import d'un fichier fictif~~ : abandonné, F05 Q4).

## Questions ouvertes

1. « Changer » une position : saisie simple (proposé, F04 Q2) ou préparation d'une décision ?
2. Le bandeau « LLM : tenant client · Index : 214 objets » de la barre latérale de la maquette est commun à toutes les maquettes : hors epic.
