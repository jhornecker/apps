# ADR projet · Niveaux des capacités : quatre niveaux du vocabulaire POS

**Statut** : accepté (décision de l'utilisateur, 30 novembre 2026)  
**Contexte** : le type `capacite` avait trois niveaux (`domaine`, `capacite`, `sous_capacite`), tirés de la spec. Le vocabulaire réel de la carte « POS » de l'entreprise (urbanisme du SI) est : **zone fonctionnelle > quartier > îlot (aussi appelé macro-capacité) > capacité métier (aussi appelée fonction)**.

> **Révision du 30 novembre 2026** : le parent peut devenir absent après suppression d'un parent (capacité orpheline, sans cascade) ; il reste obligatoire à la création. Voir `ADR-PROJET-capacites-orphelines.md`.

**Décision** (prise par l'utilisateur, non rediscutée) : passer à quatre niveaux et repartir de zéro.

- `niveau` vaut `zone`, `quartier`, `ilot` ou `capacite_metier` (codes neutres, `snake_case`). Il remplace entièrement `domaine`, `capacite` et `sous_capacite` : aucun alias, aucune compatibilité, aucune migration. Un fichier portant un ancien niveau est refusé par le schéma.
- Règle de parent (remplace l'ancienne) : une zone n'a pas de parent ; un quartier a une zone pour parent ; un îlot, un quartier ; une capacité métier, un îlot. Le parent est actif et fixé à la création (`erreurParent`, inchangée dans sa forme).
- Libellés (fichiers de langue) : « Zone fonctionnelle », « Quartier », « Îlot », « Capacité métier ».
- Les liens `enjeu vise`, `gap porte_sur` et `application sert` vers une capacité sont inchangés et valent à tout niveau.
- Données : les seeds de capacités sont supprimés et remplacés par un jeu fictif sur le thème de l'assurance (3 zones, 6 quartiers, 12 îlots, 25 capacités métier). Aucune donnée existante n'est reprise.

**Hypothèses prises pour la carte et l'import** (ambiguïtés levées en autonomie) :

1. Agrégation : une capacité compte ses propres applications servantes et gaps ouverts, plus ceux de tous ses descendants actifs (une application qui sert plusieurs descendants compte une fois, avec sa meilleure couverture). Cela vaut pour les quatre niveaux ; la coloration porte sur les îlots et les capacités métier.
2. Alertes (sans application, redondances, criticité à risque) : leur sens est inchangé. L'unité d'alerte est la capacité métier, ou l'îlot qui n'en a aucune ; un îlot qui a des capacités métier ne double pas leurs alertes, et zones et quartiers n'en portent pas. Chaque alerte indique son niveau.
3. Une capacité dont un ancêtre n'est pas actif n'est pas affichée ; une zone sans quartier ou un quartier sans îlot s'affiche vide.
4. Affichage : capacités métier d'un îlot repliées au-delà de trois.
5. Import par IA : le prompt d'extraction passe en version 3 (quatre niveaux, vocabulaire POS, ordre zone, quartier, îlot, capacité métier) ; `#ia:N` et le contrôle de parent à l'intégration suivent la même règle ; l'intégration range zone, quartier, îlot, capacité métier. Les sorties d'un ancien niveau sont rejetées comme toute valeur hors énumération.
6. Création : le parent se choisit par recherche limitée au niveau attendu et aux capacités actives (paramètre `niveaux` de `/references`) ; la fiche d'une capacité rend ses ancêtres (fil d'Ariane) et ses enfants (`hierarchie`).

**Alternatives écartées** : conserver les anciens niveaux comme alias (refusé : repartir de zéro) ; arborescence à profondeur libre (la carte POS est à quatre niveaux fixes).

**Conséquences** : `docs/spec.md` inchangée (sa section Écrans › Capacités décrit encore « domaine, capacité, sous-capacité » : à réaligner par l'architecte) ; notes de révision dans `docs/epics/L2-E01.md`, `docs/epics/L2-E03.md`, `docs/lld/L2-E01-F01.md`, `docs/lld/L2-E01-F02.md` ; l'historique n'est pas réécrit.
