# UX-E42 · Déprécier un enjeu, jamais le supprimer

> **Décision du porteur le 18 décembre 2026** (tests H4, C8). Constats : sur `/enjeux`, un clic sur une carte ne mène nulle part et aucun geste ne permet d'abandonner ni de supprimer un enjeu ; `retirerResultatCle` existe côté serveur sans écran ; les suppressions existantes (`supprimerLot`, `supprimerCapacite`, `supprimerIdee`) sont chacune différentes. LLD : `docs/lld/depreciation.md`.

**Périmètre (porteur, 18 décembre 15h01)** : les enjeux et leurs résultats clés seulement ; les autres types et les suppressions existantes ne changent pas. Un enjeu rattaché à rien peut être supprimé, sans jamais casser l'arbre.

**Principe** : un enjeu ne se supprime pas (sauf rattaché à rien) ; une erreur se corrige en modifiant les champs. Un objet qui ne sert plus se **déprécie** (motif obligatoire, réversible par « Rétablir », date, auteur et motif dans l'historique). Un déprécié est grisé partout avec la pastille « déprécié », masqué des listes par défaut, ne reçoit plus de nouveau lien, ne compte plus dans les calculs ; chaque objet qui garde un lien vers lui porte une alerte non bloquante calculée à la lecture. Gestes, raisons et alertes sont servis par le serveur.

## Features (lotissement)

| Lot | Feature | Objet |
|---|---|---|
| L1 | F01 | Modèle : champ `depreciation` de l'enjeu et du résultat clé, règles pures (cascade, refus des nouveaux liens, alertes, exclusion des calculs), commandes, aperçu, gestes servis, filtre des listes |
| L1 | F02 | Enjeux, premier usage : déprécier un enjeu (stratégique : choix pour ses opérationnels) ou un résultat clé, plafond libéré, rétablissement refusé au plafond, clic sur une carte → fiche, code en `IdLink`, bandeau « maximum atteint » |
| L1 | F03 | Alertes de liens et bloc « À revoir » du Flash |
| L1 | F04 | Conversion des données (étape `depreciation_enjeux`) : enjeux abandonnés |
| L1 | F05 | Supprimer un enjeu rattaché à rien, arbre protégé |

## Décisions à prendre (une à la fois, avant le développement)

Voir `docs/lld/depreciation.md` § 7 : qui voit le bloc « À revoir » du Flash.

## Critères de sortie

- Sur `/enjeux`, un clic sur une carte ouvre la fiche ; déprécier un stratégique libère une place sous le plafond ; le rétablir au plafond est refusé.
- Déprécier puis rétablir rend l'objet dans son état d'origine, avec deux lignes d'historique (date, auteur, motif).
- Chaque gap, initiative ou opérationnel qui porte un lien vers un enjeu déprécié affiche l'alerte sur sa fiche et dans le Flash ; aucun nouveau lien n'est accepté.
- Un enjeu rattaché à rien se supprime ; un enjeu lié, ou un stratégique qui a des opérationnels, ne se supprime pas.
- Tests de concordance maquette ↔ serveur pour l'écran Enjeux.

## Règles de travail

LLD (Opus) validé et questions tranchées avant le code ; maquette de l'écran Enjeux validée par le porteur avant D4 ; un seul travail serveur à la fois ; tests ciblés sur ce qui change, suite complète à la remontée vers `develop-cadre`.
