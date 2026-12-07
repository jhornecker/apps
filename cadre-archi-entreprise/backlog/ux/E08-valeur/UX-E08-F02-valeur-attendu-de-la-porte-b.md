# UX-E08-F02 · La valeur, attendu de la porte B

**Epic** : UX-E08 · Valeur  
**Périmètre** : domaine (attendu calculé, paramétrage par défaut), front (texte de l'attendu et lien « Compléter »)  
**Sources** : décision V4 ; EPIC Q3 ; maquette validée le 6 décembre 2026, `docs/maquettes/valeur/index.html`, écran 2 (« Porte B · passage en réalisation »)  
**Dépend de** : F01 (axes et valeur)  
**LLD** : non ; la règle tient en une fonction pure, décrite ici et reprise dans le LLD de F01 (même lot)

## Contexte

Les portes A et B de l'initiative ont des attendus (`validation.ts`) : chacun est fourni, partiel ou non démarré, compte dans le score de préparation et ne bloque jamais (RG-GAT-04). Certains se calculent depuis l'initiative (`attendusDerives` : `valeur` de la porte A, « Valeur et ROI », depuis la valeur attendue et le coût ; `complexite`, `portefeuille_origine`, `lots`). Le porteur veut la valeur **présente à la porte B, jamais obligatoire** (V4) : elle devient un attendu calculé de la porte B.

## Story

En tant que membre du comité DSI, je veux voir à la porte B si la valeur de l'initiative est déclarée, sans que son absence bloque la décision.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-VPB-01 | Nouvel attendu **`valeur_declaree`** (« Valeur déclarée »), **calculé** (non déclarable à la main : `attendu_calcule`, comme les autres attendus dérivés). | V4, `commandes/validation.ts` |
| RG-VPB-02 | Statut : **fourni** si les quatre notes sont saisies **et** la valeur attendue décrite ; **partiel** si au moins une note est saisie ; **non démarré** sinon. | maquette écran 2 (`valeurEtat`) |
| RG-VPB-03 | Ajouté aux attendus **par défaut de la porte B** (`PORTE_B.attendus`), après `chiffrage_ferme`. La porte A garde son attendu `valeur` (« Valeur et ROI »), inchangé. | EPIC Q3 |
| RG-VPB-04 | **Jamais bloquant** : il compte dans le score de préparation (`scoreAttendus`) et dans l'alerte « attendus incomplets » à l'approche de la séance, comme les autres ; aucune issue de porte n'est refusée faute de valeur. | V4, RG-GAT-04 |
| RG-VPB-05 | À l'écran de la porte (onglet Gouvernance), la ligne montre la valeur (« 3,5 / 5 · 4 notes sur 4 · valeur attendue décrite » ou « Aucune note ») et un lien **« Compléter »** vers l'onglet Valeur de l'initiative (`?onglet=valeur`, F03). | maquette écran 2 |

## Critères d'acceptation

- [ ] `attendusDerives` rend `valeur_declaree` (RG-VPB-02) ; `renseignerAttendu` le refuse (`attendu_calcule`)
- [ ] `PORTE_B.attendus` le contient ; un paramétrage qui ne nomme pas les attendus de la porte B le reçoit
- [ ] Le score de préparation et l'alerte « attendus incomplets » le comptent ; aucun passage de porte n'est refusé à cause de lui
- [ ] Libellé et détail dans `locales/fr/validation.json` ; lien « Compléter » sur la ligne
- [ ] `typage.md` (ou section validation) mentionne l'attendu calculé

## Critères Étant donné / Quand / Alors

- Étant donné quatre notes et une valeur attendue décrite, alors l'attendu est fourni.
- Étant donné quatre notes sans valeur attendue, alors il est partiel.
- Étant donné une valeur attendue décrite et aucune note, alors il est non démarré (règle de la maquette).
- Étant donné une porte B à 10 jours de sa séance et la valeur non démarrée, alors l'alerte « attendus incomplets » s'affiche ; la décision de porte reste possible.

## Fichiers touchés

`packages/domaine/src/validation.ts` (`attendusDerives`, signature élargie à `wsjf`), `packages/domaine/src/parametrage-validation.ts` (`PORTE_B`), `packages/front/locales/fr/validation.json`, `packages/front/components/validation/CartePorte.vue` (détail et lien), `packages/front/utils/fiches/onglets.ts` (`valeur` dans `ONGLETS_URL`, avec F03), `docs/conventions/typage.md`.

## Tests

- Domaine : les trois statuts ; la porte A inchangée ; `PORTE_B` par défaut ; score d'une porte avec et sans l'attendu.
- Application : `renseignerAttendu` sur `valeur_declaree` refusé ; lecture de la porte (requête de validation) avec le détail.
- Front : la ligne et son lien (composant).

## Questions

1. ~~Obligatoire ou non~~ **Tranché (porteur, V4)** : jamais obligatoire, attendu de la porte B.
2. **Paramétrage déjà enregistré** : **défaut retenu** (L1, 7 décembre 2026, ajustable par le porteur) : un fichier de paramétrage qui liste déjà ses propres attendus de porte B n'est pas modifié (pas de migration du paramétrage) ; l'architecte ajoute `valeur_declaree` dans Paramétrage. Les déploiements sur les défauts le reçoivent d'office.
3. **« Partiel compte pour moitié »** (texte de la maquette, écran 2) : **défaut retenu** (L1, 7 décembre 2026, ajustable par le porteur) : on garde la règle existante du score (seuls les attendus fournis comptent), commune à tous les attendus ; la phrase de la maquette n'est pas reprise.
