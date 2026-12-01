# L5-E01-F05 · Export et import xlsx pour la campagne budgétaire

**Epic** : L5-E01 · Capacité (extension)  
**Lot** : Lot 5 · Capacité et observabilité  
**Périmètre** : Extension Capacité  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L5-E01-F03  
**Référence spec** : `docs/spec-roadmap.md` › Capacitaire macro › Sorties  
**Maquette** : —

## Story

En tant que contrôleur de gestion, je veux exporter et réimporter tailles, CAF et scénarios en xlsx sans créer de version parallèle.

## Critères d'acceptation

- [x] Export xlsx ; import avec revue des écarts avant application

## Règles métier

- Export xlsx par portefeuille : tailles et charges (initiatives et lots), CAF par scénario et par trimestre (sortie seule), squads et placements des scénarios non archivés. Aucune formule dans le fichier.
- Import par **revue des écarts avant application** : l'aperçu ne modifie rien ; l'application n'écrit que les écarts retenus ; le classeur est revalidé à l'application. Jamais de suppression.
- Pas de version parallèle : le fichier est une vue du référentiel ; ce que l'on réimporte met à jour les mêmes objets, avec leur historique.
- Entrées non fiables (formules, macros, taille, nombre de lignes) : lecture en valeurs seulement, limites du lecteur existant plus un plafond de 5 000 lignes par feuille, validation zod ligne à ligne, aucune évaluation de formule.

## Cas limites

- Fichier illisible, vide, trop gros, mal nommé ; feuille absente ; ligne invalide, en double, inconnue ou sur un objet non modifiable ; cellule vide (efface la valeur : visible dans l'aperçu) ; scénario élu ; initiative clôturée ; import rejoué (aucun écart).

## Questions ouvertes

- **Retrait par import** : non (hypothèse prudente) ; un squad ou un placement absent du fichier n'est jamais retiré.
- **Granularité de la revue** : par champ pour les tailles, par ligne pour les squads et placements.
- **Format du fichier** : une ligne d'en-tête de clés ; pas de libellés traduits ni de listes déroulantes (le gabarit de l'import par documents en a ; à ajouter si la finance le demande).
- **Qui importe** : l'architecte (l'import écrit plusieurs initiatives et scénarios).

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
