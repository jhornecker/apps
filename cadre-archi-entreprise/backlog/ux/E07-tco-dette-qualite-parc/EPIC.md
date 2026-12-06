# UX-E07 · TCO, dette et qualité du parc (avec la page Réalisation)

> **⏸ Volet TCO en attente : à reprendre plus tard (décision du porteur, 6 décembre 2026).** Le volet **notations applicatives** est repris (voir plus bas).
> Le volet TCO est gardé ici pour mémoire. Il touche à des données lourdes (coût de détention, amortissement) : le porteur ne veut pas « mettre le doigt dans un truc ultra complexe » maintenant. Ni développement ni maquette nouvelle tant qu'il n'est pas repris.

**Origine** : page Réalisation de la maquette de campagne (`docs/maquettes/campagne-budgetaire/parcours/realisation.html`), sortie du périmètre de la campagne quand celle-ci a été figée (RV31, `backlog/ux/E04-campagne-budgetaire/retours-revue-2026-12-06.md`).
**Numérotation** : d'après la note de vision (`backlog/ux/vision-pilotage-portefeuille.md`, § 5) : UX-E06 revue trimestrielle et capacité, **UX-E07 TCO, dette et qualité du parc**, UX-E08 valeur. La lecture de la valeur de la page Réalisation relève d'UX-E08.
**Branche** : aucune pour l'instant.
**Méthode** : pas d'ADR ; maquette HTML validée par le porteur avant tout écran.

## Intention

Lire, par portefeuille, pour le trimestre clos et pour l'année :

- **le coût** : prévu → réalisé, avec la cause de l'écart ;
- **la valeur** : build par famille (métier, réglementaire, dette, socle), features livrées / attendues, releases, bénéfices tenus ; plancher technique ;
- **le TCO et la qualité du parc** : est-ce que nos décisions font monter ou descendre le coût et la qualité du SI.

## Ce qui est déjà tranché

| Sujet | Décision | Réf. |
| --- | --- | --- |
| Lecture | Une seule liste par portefeuille, analyse en texte à gauche, familles en jauges, coût, valeur, technique | RV12 à RV15 |
| Famille d'investissement | Se lit dans le champ existant `origine`, pas de champ de plus ; la liste des valeurs doit distinguer dette et socle | RV12 |
| Features et releases | Connues par portefeuille ; source à voir (saisie ou JIRA par MCP) | RV13 |

## Pistes discutées, non tranchées

1. **TCO absolu du parc** : jugé trop coûteux en données (un coût annuel tenu à jour par application, souvent des centaines).
2. **TCO différentiel** (proposé) : ne mesurer que le mouvement porté par les initiatives, sans rien saisir sur les applications : run induit (existe), run supprimé (champ nouveau sur l'initiative qui décommissionne), qualité pondérée par la criticité (existe) plutôt que par le TCO.
3. **Coût de détention** (objection du porteur) : le différentiel de run ne suffit pas. Décommissionner une application déjà amortie et engager 80 de run améliore le score mais **augmente la détention**. Piste : détention = run + amortissement du capex (capex des sous-enveloppes, durée d'amortissement en paramètre) ; amortissement restant de l'ancienne application à 0 par défaut. **C'est là que le porteur a mis le sujet de côté.**

## Prérequis relevés (6 décembre 2026)

| # | Prérequis | État dans le code |
| --- | --- | --- |
| T1 | Réalisé par portefeuille et par trimestre (saisi ou importé du contrôle de gestion) | absent ; source à décider. C'est aussi le « passé » de la campagne (C5), qui en attendant se prend sur le plan |
| T2 | Features attendues et livrées, releases | absent ; JIRA (MCP) plus tard |
| T3 | Famille d'investissement | `origine` existe ; valeurs dette et socle à distinguer |
| T4 | Plancher technique (20 %, paramétrable par portefeuille) | absent |
| T5 | « Le socle débloque » | lien `depend_de` existe |
| T6 | Bénéfices attendus et tenus, vérifiés à la porte B | porte existe (L4-E10) ; champs de bénéfices à vérifier |
| T7 | TCO par application | absent : la fiche application n'a aucun coût |
| T8 | Run induit par une initiative | existe (`run` : licences, TMA, hébergement) |
| T9 | Décommission, leviers (décom, socle, dette) | statut `a_decommissionner` et lien `touche` existent ; notion de levier à créer |
| T10 | Notes de qualité (`santeTechnique`, `adequationFonctionnelle`) | existent ; qui les met à jour après une livraison : à décider |
| T11 | Qualité du parc pondérée, contribution par levier, projection à 3 ans | calculs à écrire ; dépendent de T7 et T10 |

## Questions à reprendre

1. Source du TCO : saisi, importé (LeanIX, CMDB, contrôle de gestion), ou saisi puis tenu par Cadre ?
2. Absolu ou différentiel ? Coût de détention (run + amortissement) : quelle durée, quel niveau de détail ?
3. Source du réalisé (T1) : saisie trimestrielle ou import ?
4. Cause d'un écart de coût : choisie à la main ou proposée ?
5. Bénéfices : vérification obligatoire à la porte B ?
6. Plancher technique : valeur et paramétrage par portefeuille ?
7. Notes de qualité : qui les met à jour après une livraison ?

Liste reprise de la page Réalisation de la maquette (encadré « À valider »), qui reste la référence visuelle non validée.

## Volet notations applicatives (repris le 6 décembre 2026)

Existant : la fiche application porte `santeTechnique` et `adequationFonctionnelle` (notes de 1 à 5, saisies à la main, facultatives), qui placent l'application sur la carte TIME ; le classement TIME se saisit à part. Matière : maquette gelée `docs/maquettes/qualification-evaluation/` (fiche qualification, saisie des critères, carte TIME), non validée.

| # | Question | Décision du porteur |
| --- | --- | --- |
| N1 | Comment obtient-on une note ? | **Proposée puis retenue** : quelques critères simples, dont certains déjà connus, donnent une note proposée ; un humain la retient ou la corrige, en écrivant pourquoi |
