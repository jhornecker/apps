# UX-E08-F03 · Écran : onglet Valeur de l'initiative

**Epic** : UX-E08 · Valeur  
**Périmètre** : front (commande et aperçu posés par F01)  
**Sources** : décisions V1 à V3 ; maquette validée le 6 décembre 2026, `docs/maquettes/valeur/index.html`, écran 1 (« Fiche initiative, onglet Valeur »)  
**Dépend de** : F01 (commande `noterValeur`, aperçu), F02 (lien « Compléter » de la porte B)  
**LLD** : non (maquette validée + schémas de F01)

## Contexte

La fiche initiative montre aujourd'hui la valeur décrite dans l'onglet Synthèse (`CarteValeur` : coût, nature, valeur attendue, horizon) ; les notes WSJF ne se saisissent que dans l'écran de priorisation. L'onglet **Valeur** réunit au même endroit les quatre notes sur 5, la nature et la description libre, et montre ce qui se calcule.

## Story

En tant qu'architecte ou porteur, je veux noter la valeur d'une initiative et la décrire librement dans un seul onglet de sa fiche, et voir tout de suite sa valeur moyenne et son WSJF.

## Règles d'affichage

| RG | Règle | Source |
| --- | --- | --- |
| RG-OVA-01 | Onglet **Valeur** de la fiche initiative, entre Qualification et Lots, ouvrable par l'URL (`?onglet=valeur`, ajouté à `ONGLETS_URL`). | maquette écran 1, F02 |
| RG-OVA-02 | Carte **Niveau de valeur, sur 5** : les quatre axes (libellé, aide d'une ligne, boutons 1 à 5, « effacer ») ; « Toutes les notes sont facultatives » en tête. | maquette écran 1 |
| RG-OVA-03 | Carte **Valeur attendue** : natures en puces à choix multiple (`valeur.nature`), description libre (`valeur.valeurAttendue`, zone de texte du socle), rappel « Pas forcément en euros : image, k€, délai, satisfaction… ». | maquette écran 1, V3 |
| RG-OVA-04 | Carte **Calculé** : valeur moyenne (« 3,5 / 5 »), coût du retard, taille (« WSJF, inchangée », lecture seule), score WSJF proposé, « n notes sur 4 ». Valeurs rendues par l'**aperçu serveur** à chaque changement (dernier appel gagnant), jamais calculées par le front. | F01 RG-VAL-07, `front-nuxt.md` |
| RG-OVA-05 | Brouillon local ; **Enregistrer** envoie la seule commande `noterValeur` puis relit la fiche ; **Annuler** revient à l'état lu ; Enregistrer est désactivé tant que rien n'a changé ou que l'aperçu n'est pas à jour (même schéma que l'onglet Notation, `useNotationBrouillon`). | UX-E10-F08 (RG-ONO-05) |
| RG-OVA-06 | Hors droit d'écrire (annoncé par le serveur) : lecture seule, boutons grisés, aucun bouton d'écriture. | `front-nuxt.md` |
| RG-OVA-07 | **Synthèse** : `CarteValeur` gagne une ligne « Niveau de valeur 3,5 / 5 (4 notes sur 4) » et un lien « Noter → » vers l'onglet. | une ligne, défaut proposé |

## Critères d'acceptation

- [ ] Fidèle à l'écran 1 de `docs/maquettes/valeur/index.html` (sans l'encadré « À valider »)
- [ ] Composants du socle : `Onglets`, `Carte`, `ChoixNiveau` ou segments de notes partagés, `PastilleEditable` pour les natures si elle convient, `MessageErreur`, `useEnvoi` ; aucun composant au-delà de 250 lignes
- [ ] Aucun texte en dur (`locales/fr/valeur.json`) ; navigation au clavier (groupe de boutons par axe, `aria-pressed`, libellé « Urgence 3 sur 5 ») ; contrastes AA ; 390 px sans défilement horizontal
- [ ] Playwright : noter les quatre axes, voir la valeur et le WSJF changer, enregistrer, retrouver la ligne dans la synthèse ; passer la porte B de « partiel » à « fourni » en décrivant la valeur attendue

## Fichiers touchés

`packages/front/components/valeur/OngletValeur.vue`, `AxesValeur.vue`, `CalculValeur.vue` (nouveaux), `packages/front/composables/useValeurBrouillon.ts` (nouveau), `packages/front/utils/fiches/onglets.ts`, `packages/front/pages/fiches/[id].vue`, `packages/front/components/fiches/CarteValeur.vue`, `packages/front/locales/fr/valeur.json` (nouveau), `packages/front/locales/fr/fiche.json`, `docs/conventions/front-nuxt.md` (section UX-E08).

## Tests

- Composants : axe (choisir, effacer, `aria-pressed`), carte Calculé (rend l'aperçu tel quel, « — » quand nul), lecture seule.
- Composable : dernier aperçu gagnant, Enregistrer désactivé tant que l'aperçu court.
- Playwright : parcours ci-dessus.

## Questions

1. ~~Valeur en euros ou non~~ **Tranché (porteur, V3)** : qualifiée librement, la note sur 5 suffit.
2. **Horizon (`valeur.horizonMois`) et coût (`valeur.cout`)** : défaut proposé, à confirmer : hors de l'onglet (absents de la maquette) ; ils restent dans l'édition de la fiche et la synthèse.
3. **Taille modifiable dans l'onglet** : défaut proposé, à confirmer : non, lecture seule (maquette : « inchangée ») ; elle se saisit dans la priorisation.
