# L4-E01-F05 · Commande de migration du référentiel MVP

**Epic** : L4-E01 · Portefeuilles et lots  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F01  
**Référence spec** : `docs/spec-roadmap.md` › Mise en œuvre › Changements à appliquer au MVP existant  
**Maquette** : —

## Story

En tant qu'administrateur, je veux une commande qui migre un référentiel existant vers le modèle du lot 4, idempotente et journalisée.

## Critères d'acceptation

- [x] Commande CLI (`pnpm migrer`) sur le répertoire du référentiel, avec mode `--a-blanc` qui liste les changements sans écrire
- [x] Idempotente : la relancer ne change rien ; chaque fichier modifié passe par l'écriture atomique et l'historique
- [x] Journal de migration (fichier et sortie) : objets modifiés, renommés, ignorés, en erreur
- [x] Étapes, livrées au fil des epics : `roadmaps` → `origine` et portefeuille à saisir (L4-E01) ; `adr` → `decision` de type `adr`, `revue` → `instance` de type `revue_architecture` (L4-E07) ; scénario « référence » par portefeuille avec les périodes existantes, puis élu (L4-E08) ; statuts d'instruction → cycle de validation (L4-E10)
- [x] L'index est reconstruit en fin de migration

## Règles métier

Sections de `docs/spec-roadmap.md` : « Mise en œuvre › Changements à appliquer au MVP existant » (tableau « Avant / Après » et « Une commande de migration, idempotente et journalisée… livrée avec L4-E01 »).

1. **Commande** : `pnpm migrer <répertoire> [--a-blanc] [--index <fichier>]`, sur le répertoire du référentiel (volume monté ou local). L'index est reconstruit en fin de migration (`CADRE_INDEX` par défaut).
2. **Étape L4-E01 « initiatives »** : le champ `roadmaps` donne l'`origine` (première valeur valide) et disparaît ; le portefeuille est **à saisir** (jamais deviné) ; les clés `portefeuille`, `origine`, `date_souhaitee`, `lots`, `compteur_lots` sont ajoutées avec leurs valeurs par défaut.
3. **Idempotence** : un fichier déjà au modèle est ignoré ; relancer la commande ne modifie rien (ni fichier, ni historique supplémentaire).
4. **Écriture** : chaque fichier modifié passe par le dépôt (écriture atomique, version d'origine conservée dans `_historique/`).
5. **Journal** : fichier JSON dans `_migrations/` et sortie console, par objet : modifié, renommé, ignoré, en erreur, à saisir, puis un résumé. Aucun contenu d'objet.
6. **À blanc** : liste exactement ce que le passage réel ferait, sans écrire (ni fichier, ni journal, ni index).
7. **Erreurs par fichier** : un fichier illisible est signalé et laissé intact ; la migration continue.
8. **Étapes des epics suivants** : `adr` → `decision` de type `adr` et `revue` → `instance` de type `revue_architecture` (L4-E07) ; scénario « référence » par portefeuille avec les périodes existantes, puis élu (L4-E08) ; statuts d'instruction → cycle de validation (L4-E10). Elles s'ajoutent au tableau ordonné d'étapes ; chacune respecte les règles 3 à 7.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Critères d'acceptation

- [x] Étant donné un référentiel dont une initiative porte `roadmaps: [technique]`, quand on lance la migration, alors l'initiative porte `origine: technique`, plus de `roadmaps`, `portefeuille` nul, et le journal indique `modifie` puis `a_saisir`.
- [x] Étant donné une migration déjà passée, quand on la relance, alors tout est `ignore` et aucun fichier ni historique ne change.
- [x] Étant donné `--a-blanc`, alors les mêmes entrées sont listées, mais aucun fichier, historique, journal ni index n'est écrit.
- [x] Étant donné une initiative modifiée, alors la version d'origine est dans `_historique/` et le fichier est écrit atomiquement.
- [x] Étant donné un fichier invalide, alors il est journalisé `erreur` et laissé intact ; les autres sont migrés.
- [x] Étant donné la fin d'une migration réelle, alors l'index est reconstruit (les initiatives migrées sont lues avec leur origine).
- [x] Étant donné un nom de fichier hors motif ou un lien symbolique, alors il n'est jamais lu ni suivi.
- [x] Étant donné le jeu de démonstration (déjà migré), alors rien n'est modifié.
- [x] Étant donné un répertoire absent ou un argument inconnu, alors un message d'usage est affiché et le code de sortie est 1.

## Cas limites

- Référentiel sans dossier `initiatives/` : aucune entrée, pas d'erreur.
- `roadmaps` vide, texte ou valeur inexploitable : retiré, origine laissée vide, portefeuille à saisir.
- `origine` déjà renseignée à côté d'un `roadmaps` : l'origine explicite l'emporte.
- Deux passages dans la même seconde : le journal du second prend le suffixe `-1` (jamais d'écrasement).
- Mode dégradé sans IA : sans objet.
- API en marche pendant la migration : dernière écriture gagnante, l'autre reste dans l'historique ; arrêter l'API est recommandé.

## Dépendances

L4-E01-F01 (champs de l'initiative, lecture tolérante de `roadmaps`). Étapes suivantes : L4-E07, L4-E08, L4-E10.

## Questions ouvertes

1. La spec livre la migration « avec L4-E01 » alors que ses étapes dépendent de L4-E07, L4-E08 et L4-E10 : **retenu**, une commande unique livrée ici, chaque epic ajoutant son étape.
2. Correspondance des anciens statuts d'instruction vers le cycle de validation : à fournir par la spec (L4-E10).
3. Format réel du `roadmaps` du MVP : absent du schéma du dépôt ; hypothèse liste de codes ou texte.
4. Lancement dans Docker (`docker compose run`) : non vérifié ici.

## Définition de terminé

- [x] LLD validé (`docs/lld/L4-E01-F05.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
