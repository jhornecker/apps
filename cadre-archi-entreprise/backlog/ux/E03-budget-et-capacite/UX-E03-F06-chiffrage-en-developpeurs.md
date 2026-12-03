# UX-E03-F06 · Chiffrage en développeurs des initiatives et des lots

**Epic** : UX-E03 · Budget et capacité de la roadmap  
**Périmètre** : Cœur (domaine, application, API, front, migration) ; extensions Budget et Capacité (L5-E01)  
**Dépend de** : UX-E03-F01, UX-E03-F02, UX-E03-F04  
**Modifie** : schéma de l'initiative et du lot (ADR projet à écrire avant le code : la règle « pas de changement de schéma sans ADR » du `CLAUDE.md` s'applique ici ; elle prime sur « pas d'ADR » de la consigne de session pour ce seul point, à confirmer par le porteur)

## Story

En tant qu'architecte, je veux chiffrer chaque initiative et chaque lot en **nombre de développeurs par trimestre**, pour que la capacité se dimensionne en développeurs (squads) et que **ce qui dépasse l'enveloppe se convertisse en budget**.

## Décisions de cadrage (porteur, 3 décembre 2026)

| Sujet | Décision |
| --- | --- |
| Unité de chiffrage | **Nombre de développeurs par trimestre**, sur l'initiative et sur chaque lot |
| Ce qu'on dimensionne en squads | **Le nombre de développeurs** (enveloppe de squads du portefeuille × effectif nominal) |
| Ce qui dépasse | **Le budget** : le dépassement en développeurs est converti en coût |
| Coût d'un trimestre | `nb dev × 1,8 × nb jours × coût moyen journalier` |
| Abaque ×1,8 | Ce n'est **pas** un coût chargé : c'est le **passage d'un développeur à une équipe projet** (PO, QA, chef de projet, etc.). Paramétrable |
| Coût moyen journalier | **Un seul paramètre : le coût moyen journalier d'une squad, 700 € pour démarrer**, paramétrable (global, surchargeable par portefeuille). Il **remplace le coût du j·h de 300 €** de F01 : plus de second tarif |
| Nombre de jours | Jours productifs d'un trimestre (`jours_productifs_trimestre` de L5-E01) |
| Taille T-shirt (XS à XL) | **Si rien n'est renseigné en développeurs, la taille T-shirt reste la base** ; si le nombre de développeurs est renseigné, **il pilote** et la charge en j·h s'aligne dessus |

## Critères d'acceptation

- [ ] Initiative et lot gagnent un champ facultatif `dev_par_trimestre` (entier ou décimal ≥ 0), **omis du fichier tant qu'il est vide** ; aucune migration d'objets existants (comme L5-E01)
- [ ] `ParametresBudget` gagne `coefficientProjet` (défaut 1,8) ; `coutJh` (300 €, F01) **est remplacé** par `coutJourSquad` (défaut 700, surchargeable par portefeuille) : renommage du champ avec lecture de l'ancien nom et mise à jour de `COUT_JH_PAR_DEFAUT`, de la page `/budget`, de F02 et des tests
- [ ] Coût d'un lot (ou d'une initiative sans lot) = Σ sur ses trimestres de `dev_par_trimestre × coefficientProjet × jours_productifs_trimestre × coutJourSquad`, réparti sur la période du placement ; capex pendant le build, comme aujourd'hui
- [ ] Si `dev_par_trimestre` est vide : la taille T-shirt donne la charge en j·h et le coût = charge × `coutJourSquad` (700 €) ; **si renseigné, la charge en j·h affichée est dérivée** (`dev × jours productifs`) et le champ de taille n'est plus utilisé pour ce lot
- [ ] **La vue capacitaire (F04) compare les développeurs à l'enveloppe** ; la part au-dessus de l'enveloppe est convertie en **k€ avec le même calcul** et affichée dans le bandeau et sur chaque histogramme (« dépassement : 4 dev · 520 k€ »)
- [ ] Le **graphe de la roadmap** reporte ce chiffrage : bulles de coût des barres et lignes capex/opex (F03) calculées avec la nouvelle règle
- [ ] Saisie : champs « Développeurs par trimestre » sur la fiche initiative et sur chaque lot ; aide qui montre le coût induit en direct ; aucun texte en dur
- [ ] Extension Budget inactive : le champ n'est ni affiché ni exposé (RG-DEC-02) ; extension Capacité inactive : le dépassement en développeurs n'apparaît pas
- [ ] Calcul dans le domaine (fonctions pures), aucune IA ; la vue reste une aide à la décision

## Critères Étant donné / Quand / Alors

- Étant donné un lot de 4 développeurs sur 2 trimestres, 60 jours productifs, coefficient 1,8 et coût journalier 700 €, alors son coût est `4 × 1,8 × 60 × 700 × 2 = 604,8 k€`.
- Étant donné un lot sans développeurs saisis et de taille M, alors son coût est la charge de la taille M × le coût journalier de la squad (700 €).
- Étant donné un lot à la fois de taille L et à 3 développeurs par trimestre, alors le nombre de développeurs pilote et la charge en j·h affichée en est dérivée.
- Étant donné un portefeuille de 16 développeurs d'enveloppe et un besoin de 20, alors le dépassement est de 4 développeurs et son coût est affiché avec la même formule.

## Questions ouvertes

- **Nombre de jours** : jours productifs d'un trimestre (55 j par défaut) ou jours ouvrés bruts ? Hypothèse retenue : les jours productifs de L5-E01.
- **Quel `jours_productifs` pour le dépassement** : celui du gabarit principal du portefeuille.
- **Initiative avec lots** : somme des lots (les développeurs de l'initiative servent seulement quand elle n'a pas de lot), comme pour la charge actuelle.
- **Reprise de l'existant** : faut-il proposer une conversion « T-shirt → développeurs par trimestre » ? Hypothèse : non, saisie à la main.
