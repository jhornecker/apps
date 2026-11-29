# ADR projet · Traçabilité des décisions d'ADR et tâches d'instruction

**Statut** : accepté (demande de l'architecte : « un motif et une traçabilité à chaque issue, transition ; si report, des tâches ; décisions et tâches hors séance identifiables »)

**Contexte** : l'issue d'un ADR vivait seulement dans le lien `inscrit_a` (issue sans motif ni auteur), `validePar` n'était jamais renseigné, un report ou un complément demandé ne laissait aucune suite, et rien ne permettait de décider ou de tracer une action hors séance.

**Décision** : l'ADR porte deux listes (schéma modifié, valeurs par défaut `[]` : les fichiers existants restent lisibles).

- `trace` — un événement par issue et par transition : `date`, `auteur`, `nature` (`issue` | `transition`), `issue`, `de`, `vers`, `revue` (**`null` = hors séance**), `motif`. Ajouté par le serveur, jamais modifié ni retiré.
- `taches` — tâches d'instruction complémentaire : `id` (`T-01`…, jamais réutilisé), `libelle`, `responsable`, `echeance`, `statut` (`todo` | `done` | `abandonnee`), `revue` et `issue` d'origine (`null` = hors séance), `creeLe/Par`, `clotureLe/Par`, `motif` d'abandon. On n'en supprime pas.

Règles (`deciderAdr`, `changerStatut`, `gererTacheAdr`) :

- le **motif** est obligatoire pour toute issue, et pour une transition qui défait ou retire une décision (`propose → brouillon`, `accepte → deprecie`) ; facultatif pour `brouillon → propose` ;
- `reporte` et `complement_demande` **exigent au moins une tâche** ; un report ne se décide qu'en séance ; accepter, refuser ou demander un complément peut se faire **hors séance** (sans revue), par le décideur ;
- `validePar` est renseigné à l'acceptation et au refus (utilisateur authentifié) ;
- les tâches se gèrent à tout moment par l'architecte et le décideur ; l'abandon exige un motif ;
- un ADR reporté revient dans l'ordre du jour proposé avec la raison « reporté précédemment » et son nombre de tâches ouvertes.

**Limite assumée** : `decideur` reste un libellé libre (« DSI ») sans annuaire : le serveur contrôle le **rôle** de l'utilisateur et trace **qui** a réellement décidé (`auteur`, `validePar`), il ne vérifie pas l'égalité avec le décideur désigné.

**Conséquences** : spec (`Schémas YAML du MVP`) et `typage.md` à aligner ; seeds régénérés (trace sur les ADR décidés, un ADR avec complément hors séance et trois tâches) ; nouvel onglet « Décisions » sur la fiche ADR ; diagramme des statuts `docs/metamodele/statuts-adr.png`.
