# UX-E10 · Notation des applications

> **En questions avec le porteur (depuis le 6 décembre 2026).** Epic distinct du TCO (UX-E07), à la demande du porteur.

**Numérotation** : la note de vision (`backlog/ux/vision-pilotage-portefeuille.md`, § 5) réserve UX-E06 à UX-E09 ; cet epic prend le numéro libre suivant.
**Méthode** : pas d'ADR ; maquette HTML validée par le porteur avant tout écran.
**Matière** : maquette gelée `docs/maquettes/qualification-evaluation/` (fiche qualification, saisie des critères, carte TIME), non validée.

## Existant

La fiche application porte `santeTechnique` et `adequationFonctionnelle` (notes de 1 à 5, saisies à la main, facultatives), qui placent l'application sur la carte TIME ; le classement TIME se saisit à part (`time`, `timeJustification`).

## Décisions du porteur

| # | Question | Décision |
| --- | --- | --- |
| N1 | Comment obtient-on une note ? | **Proposée puis retenue** : quelques critères simples, dont certains déjà connus, donnent une note proposée ; un humain la retient ou la corrige, en écrivant pourquoi |
| N2 | Quels critères proposent chaque note ? | **Santé technique** (4) : fin de support de la stack (calculée : supportée, < 2 ans, hors support) ; dette et vulnérabilités connues (faible, moyenne, forte) ; stabilité en production (bonne, moyenne, mauvaise ; importable plus tard) ; **évaluation de l'architecture** (ajout du porteur). **Adéquation fonctionnelle** (3) : couverture des besoins (complète, partielle, insuffisante) ; satisfaction utilisateurs et métier (bonne, moyenne, mauvaise) ; contournements manuels (aucun, quelques-uns, nombreux). Note proposée = moyenne des critères renseignés, ramenée sur 1 à 5 ; un critère vide est ignoré |
| N2 bis | Critères de l'adéquation fonctionnelle (ajout du porteur) | **Complétude fonctionnelle** (à la place de « couverture des besoins », même sens) et **nombre d'utilisateurs** ajoutés ; satisfaction et contournements manuels conservés tant que le porteur ne dit pas le contraire. Le nombre d'utilisateurs est un poids, pas un niveau (N4) |
| N3 | D'où vient le critère « évaluation de l'architecture » ? | **Soit une note donnée par l'architecte, soit une analyse de l'assistant sur l'ensemble des documents** de l'application (fiches, études, revues, NC, transcriptions…). **Pas d'évaluation règle par règle** (« pas la peine d'évaluer 300 règles ») : plus il y a d'éléments, plus la recommandation de l'assistant est claire. Conformément à `ia.md`, l'analyse de l'assistant est une proposition (brouillon, sources citées) que l'architecte retient ou corrige, comme les autres notes (N1) |
| N3 bis | Évaluation règle par règle | **Possible si on le veut**, jamais obligatoire : on peut évaluer chacune des règles applicables ; ces évaluations deviennent des éléments de plus pour l'analyse de l'assistant et la note de conformité (lien avec UX-E09) |
| N3 ter | Évaluer sans le détail | **On peut évaluer au niveau supérieur** : une évaluation par principe (règles de niveau « principe ») ou par famille de règles, sans descendre sur chaque règle. Trois niveaux possibles, tous facultatifs : note globale de l'architecte, évaluation par principe ou famille, évaluation règle par règle. Tous nourrissent l'analyse de l'assistant |
| N4 | À quoi sert le nombre d'utilisateurs ? | **Un poids, hors de la note** : il n'entre pas dans l'adéquation (une petite application bien adaptée n'est pas pénalisée). Il sert à **prioriser**, par exemple une refonte : une application très utilisée et peu adaptée remonte en tête, pour l'efficacité opérationnelle. Il sert aussi au tri et à la taille de la bulle sur la carte TIME |
| N5 | Qui met à jour la note, et quand ? | **Sur événement et sur planification.** Événements : livraison d'une initiative qui touche l'application, fin de support qui approche, revue d'architecture ; la note passe « à revoir » et une nouvelle note est proposée, retenue par un humain (N1). Planification : une revue périodique, par exemple annuelle, fait passer « à revoir » toute note non revue depuis ce délai. « À revoir » est un signal, jamais un blocage |
| N6 | Note et TIME | **Chaque note est automatique, manuelle ou forcée** (proposée par les critères, saisie, ou proposée puis corrigée). **TIME est le réceptacle** du travail fait en amont : les deux notes placent l'application sur ses deux axes. Si rien n'a été fait en amont, on saisit TIME à la main, sur les deux axes. On laisse libre : aucun chemin n'est imposé |
| N7 | Noter tout le parc | **A et B obligatoires dès le départ** : saisie directe dans le tableau du parc (deux axes ou critères) et import d'un fichier tableur. **L'assistant aussi, dès ce lot, pas plus tard** : au fur et à mesure qu'on récupère des documents sur une application, il propose des notes (sources citées) et alimente TIME ; l'architecte retient ou corrige, une par une ou en lot (N1, `ia.md`) |
| N8 | Des critères à la note de 1 à 5 | **Moyenne simple avec plafond, pour commencer** : chaque critère renseigné pèse pareil ; un critère à son plus mauvais niveau (par exemple « hors support », « vulnérabilités fortes ») plafonne la note de son axe à 2. La note reste forçable (N6). Une pondération réglable pourra venir plus tard si le besoin apparaît |
| N9 | Référentiel des technologies | **Connecté à une source externe** (demande du porteur) : les versions et dates de fin de support viennent d'une source externe, pas d'une saisie ; la correction à la main reste possible, avec sa source. Source à choisir (question ouverte) |
