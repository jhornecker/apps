# L4-E06-F01 · Export complet du référentiel

**Epic** : L4-E06 · Réversibilité  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : oui  
**Dépend de** : MVP  
**Référence spec** : `docs/spec-roadmap.md` › Fonctions transverses › Export du référentiel  
**Maquette** : —

## Story

En tant qu'administrateur, je veux exporter en un clic tout le référentiel dans une archive zip, afin de garantir la réversibilité.

## Critères d'acceptation

- [x] Archive : tous les `.md`, l'historique, les pièces jointes, le paramétrage et un manifeste (date, version, nombre d'objets par type)
- [x] Relisible sans l'outil ; réservé aux administrateurs ; export journalisé

## Règles métier

Règles citées : RG-TRV-02 (`docs/spec-roadmap.md`, « Règles de gestion consolidées » : « L'export complet est réservé aux administrateurs et journalisé »).

- RG-EXP-1 (spec › Export du référentiel) : un clic produit une archive zip : tous les fichiers `.md`, l'historique, les pièces jointes, le paramétrage et un manifeste (date, version, nombre d'objets par type). L'archive se relit sans l'outil.
- RG-EXP-2 (RG-TRV-02) : réservé à l'administrateur ; **hypothèse : l'architecte** (le projet n'a pas de rôle administrateur ; `reindexer` et `restaurerVersion` lui sont déjà réservés). Contrôle dans le use case.
- RG-EXP-3 (RG-TRV-02) : l'export est journalisé : qui, quand, taille, jamais de contenu.
- RG-EXP-4 (fiche, question 1) : les compositions et clichés (écrits hors index, L4-E08) sont inclus.
- RG-EXP-5 (securite.md) : aucun secret ni paramètre de déploiement dans l'archive ; aucun chemin fourni par l'utilisateur ; noms assainis ; débit limité.
- RG-EXP-6 : lecture cohérente (sous le verrou d'écriture) sans bloquer longtemps (la compression se fait hors verrou).
- Chiffres du manifeste calculés par du code ; l'export n'écrit rien et ne bloque aucune saisie.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

- **Étant donné** un architecte, **quand** il exporte, **alors** il reçoit `cadre-export-AAAA-MM-JJ.zip` : `LISEZMOI.md`, `manifeste.yaml` et l'arborescence du référentiel ; la ligne de journal porte son identifiant, l'instant et la taille.
- **Étant donné** un décideur, un porteur ou un lecteur, **quand** il exporte, **alors** refus (403) journalisé, rien n'est lu.
- Référentiel vide : l'archive ne contient que le `LISEZMOI.md` et le manifeste (zéros).
- Fichier au nom inattendu (accent, `;`, `..`), fichier caché, `.tmp`, lien symbolique : laissé dehors ; seuls les noms invalides sont comptés (`ignores`).
- Écriture simultanée : l'instantané attend la fin de l'écriture en cours puis bloque les suivantes le temps de lire le disque ; une modification hors application pendant la lecture n'est pas figée (chaque fichier est lu entier).
- Deux exports simultanés : le second est refusé (429) ; plus de 3 par minute : 429 du limiteur ; contenu au-dessus de 256 Mio : refus (413).
- Service d'export non configuré : 503. Fichier disparu entre le parcours et la lecture : écarté.
- Mode dégradé sans IA : sans objet (aucune IA).

## Questions ouvertes

1. Les clichés sont inclus (hypothèse) : oui, avec les compositions.
2. Rôle « administrateur » : **hypothèse retenue : l'architecte** ; un rôle distinct serait un changement de la matrice des rôles (hors périmètre).
3. Les conversations du chat (par utilisateur, hors référentiel, données personnelles), les traces de l'assistant, la zone de préparation des imports et l'index SQLite (dérivé) sont **exclus** ; la corbeille est incluse, `_migrations/` exclue.
4. Plafond de 256 Mio (archive en mémoire) : une version en flux pourra le lever ; au-delà, copier le répertoire.
5. Faut-il un export planifié ou automatique avant migration ? Non demandé : non fait.

## Définition de terminé

- [x] LLD validé (`docs/lld/L4-E06-F01.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
