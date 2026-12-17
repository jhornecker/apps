# UX-E38-F03 · Jeux fictifs et concordance de la maquette

**Epic** : UX-E38 · Structure des données maîtres
**LLD** : `docs/lld/donnees-maitres-structure.md` (§ 5, étape T5)

## Story

En tant que porteur, je veux que la maquette et les jeux de démonstration montrent des structures réalistes, écrites par la vraie commande, pour juger l'écran sur des exemples crédibles.

## Règles

| RG | Règle |
| --- | --- |
| RG-DMS-12 | Le scénario Distrinova (`scenario-donnees-maitres.ts`) enregistre la structure des huit données par la vraie commande ; rien n'est écrit à la main. |
| RG-DMS-13 | Seeds : Hélianthe (DM-01 à DM-04) reçoit une structure ; Lumenor n'a pas de données maîtres. Données fictives seulement. |

## Critères d'acceptation

- [ ] Test de concordance : lecture, enregistrement, refus (rôle, conflit de version, référence inconnue), relecture, sur le faux serveur et le vrai.
- [ ] Captures de la maquette comparées aux PNG v5.

## Tests

`maquette/tests/donnees-maitres.test.ts`, lancé depuis la racine de `cadre-archi-entreprise/`.
