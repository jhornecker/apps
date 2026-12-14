# UX-E23 · Données maîtres et leur circulation

> **Demandé par le porteur le 14 décembre 2026.** Étape actuelle : **PNG figés** (dossier projet `donnees-maitres/` : 01 liste, 02 fiche à un maître, 02b fiche à deux maîtres), **maquette Vue en cours** (logique simulée côté front, signalée). Serveur : après validation de la maquette, LLD Opus d'abord (nouveau type d'objet).

**Méthode** : pas d'ADR, décisions écrites ici ; maquette validée, puis LLD Opus, puis serveur.

## Décisions du porteur (14 décembre 2026)

| N° | Sujet | Décision |
| --- | --- | --- |
| D1 | Périmètre | Pas un outil de cartographie complet (à la LeanIX) : **8 à 10 données maîtres au plus**. |
| D2 | Nature | Une donnée maître est un **agrégat** (un objet métier : client, commande, produit…) avec une **description**, un **domaine de rattachement** (simple libellé), un ou plusieurs **systèmes maîtres** et un **graphe de circulation** de niveau C1. |
| D3 | Menu | Entrée **« Données maîtres »** dans Architecture, après Capacités métier. |
| D4 | Graphe | Le graphe de circulation **réutilise le composant de l'éditeur C1/C2** (UX-E22). La donnée est au centre, les applications autour ; chaque flux a un rôle : **crée, modifie, lit**. |
| D5 | Système maître | **Un seul maître : vert. Plusieurs maîtres dans un même domaine : orange**, signal à regarder, jamais un blocage. Étiquette « ★ Maître » sur la boîte de l'application. |
| D6 | Domaines disjoints | Deux domaines disjoints (ex. Vie et IARD) = **deux données distinctes**, chacune avec son maître (pas d'orange). |
| D7 | Carte des capacités | **Aucun lien** avec la carte des capacités, **aucune notion de bounded context** (dessinés puis abandonnés le 14 décembre 2026). Le bounded context ne reviendra qu'avec une cartographie des API et des événements. |

## Lotissement

| Lot | Features | Contenu | État |
| --- | --- | --- | --- |
| L1 | F01, F02 | PNG | figés le 14 décembre 2026 |
| L2 | F01, F02 | Maquette Vue, logique simulée côté front (`utils/donnees-maitres-simule.ts`) | en cours |
| L3 | F03 | LLD Opus puis serveur (type, droits, écritures, concordance maquette) | après validation de la maquette |

## Simulé dans la maquette (à remonter côté serveur, F03)

- Le type « donnée maître » n'existe pas côté serveur : liste, fiche et flux sont des données fixes du front (jeu Distrinova, applications réelles du jeu).
- L'état du système maître (un ou plusieurs) et les comptes par rôle sont calculés dans le front.
- L'ajout d'une donnée n'est pas proposé. Le graphe s'édite avec l'éditeur C1/C2 complet (décision du porteur, 14 déc. : comme le PNG figé) ; son enregistrement est gardé dans la session du navigateur, rien ne part au serveur.
