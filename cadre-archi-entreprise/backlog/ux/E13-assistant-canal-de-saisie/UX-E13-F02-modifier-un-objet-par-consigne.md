# UX-E13-F02 · Modifier un objet par une consigne en langage courant

**Epic** : UX-E13 · L'assistant, canal de saisie de données  
**Périmètre** : domaine (catalogue des champs modifiables), application (outils du chat, commandes), API, front (carte de reformulation)  
**Sources** : capacité C2 ; règles RG-ASS-01, 02, 04, 05, 06, 07, 11 ; `docs/conventions/ia.md` ; `docs/spec.md` (Rôles ; Commandes)  
**Dépend de** : F03 (trace), F01 (souple)  
**LLD** : à écrire (avec F01 et F03, lot L1)

## Contexte

Le chat ne modifie rien. À la main, la modification passe par une commande par sujet : `modifierObjet` pour les champs de base (liste blanche par type, `domaine/src/modifiable.ts`), puis des commandes dédiées : `definirPriorite`, `noterWsjf`, `noterValeur`, `definirSousEnveloppes`, `definirRunInitiative`, `definirDemarrage`, `definirStatutBudget`, `repondreQualification`, `changerStatut`, `mettreAJourApplication`, `modifierRegle`, les commandes de lots. Chacune a son rôle, ses états refusés et ses alertes. L'assistant doit les **réutiliser**, sans en recréer la logique.

## Story

En tant qu'architecte ou porteur, je veux dire en une phrase ce que je veux changer sur un objet (« la priorité est 1 », « mets 500 k de capex et 50 d'opex », « renomme-le en… »), vérifier la reformulation, répondre « oui », et que ce soit enregistré.

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-MOD-01 | **Catalogue des champs modifiables** : une description unique, dans le domaine, de chaque champ saisissable à la main : type, valeurs permises, **commande** qui l'écrit, rôle, états refusés, champs liés. Elle ne remplace pas la liste blanche de `modifiable.ts` : elle la complète des champs qui passent par une commande dédiée (priorité, budget, démarrage, valeur, statut…). Le front, l'API et le chat en dérivent. | RG-ASS-02 |
| RG-MOD-02 | **Carte courte du modèle** dans les instructions du modèle (types, champs, valeurs permises en une ligne chacun), pour qu'il sache de quoi on parle sans outil. Le **détail exact** (champs, valeurs permises, ambiguïtés connues) est lu à la demande par `decrire_type`, **étendu à la modification** (il refuse aujourd'hui les types non créables et ne dit rien des champs modifiables). | RG-ASS-02 |
| RG-MOD-03 | Nouvel outil **`proposer_modification`** : entrée = identifiant de l'objet, liste de changements `{champ, valeur}` (valeurs en texte, codes ou références, jamais d'identifiant d'historique, de statut forcé ni de date posée par le code). Il **n'écrit rien** : il valide, calcule l'**avant / après** et affiche la carte de reformulation. | RG-ASS-06, RG-ASS-11 |
| RG-MOD-04 | **Traduction du langage courant** : « 1 », « P1 », « haute » donnent `p1` ; « 500 k » donne 500 000 € ; un trimestre écrit « T3 27 » donne `2027-T3`. Les synonymes admis sont **écrits dans le catalogue** (RG-MOD-01), pas laissés au hasard du modèle. Une valeur qui n'a aucune correspondance **n'est ni devinée ni ignorée** : F04. | RG-ASS-04 |
| RG-MOD-05 | **Questions seulement si nécessaire** (`poser_question`, une à la fois, choix cliquables) : champ ambigu ou valeur manquante. Exemples du budget : capex **interne ou externe** (sous-enveloppe `interne` / `externe`) ; les 50 k d'opex sont-ils de l'**opex de projet** (une sous-enveloppe de nature `opex`) ou du **run annuel** (`definirRunInitiative`) ? Le catalogue porte ces ambiguïtés par champ. | RG-ASS-05 |
| RG-MOD-06 | **Reformulation** par une carte du code : objet nommé (identifiant et titre), une ligne par champ « avant → après », alertes, et deux gestes : **Oui** et **Corriger** (retour au chat : l'utilisateur dit ce qui change ; pas de formulaire). Une reformulation en phrase accompagne la carte (« Je passe INI-132 Mobile App MVP en P1. Je confirme ? »). | RG-ASS-06 |
| RG-MOD-07 | **Droits** : à la proposition, le code vérifie que l'utilisateur peut écrire **chaque champ** (rôle de la commande, rôle sur l'objet, statut) ; à la confirmation, il **revérifie** et appelle la commande. Une demande refusée dit pourquoi, en clair (rôle, état, exercice clos). Le chat ne court-circuite jamais une commande. | RG-ASS-01 |
| RG-MOD-08 | **Alertes** : la carte reprend les alertes que l'écran montre pour la même saisie, calculées par les mêmes fonctions du domaine (ex. `etatPlafond` : « le plafond de P1 du portefeuille Digital (5) serait dépassé : 6 P1 »), sans bloquer ni plus ni moins que la saisie à la main. | RG-ASS-07 |
| RG-MOD-09 | **Plusieurs champs, plusieurs commandes** : une consigne qui touche des champs de commandes différentes (priorité et budget) forme **une seule carte, un seul « oui »** ; le code applique les commandes dans l'ordre. Si l'une échoue, les autres déjà appliquées sont **dites** dans le résultat (pas d'écriture silencieuse), et la carte indique ce qui reste à faire. | RG-ASS-06 |
| RG-MOD-10 | **Suppressions et changements de statut** : même confirmation simple, mention en clair dans la reformulation (décision P1 de l'EPIC). Seuls les changements que l'utilisateur ferait à la main existent (`changerStatut` : architecte ; les décisions d'un ADR restent au décideur par son geste). | P1, RG-ASS-01 |
| RG-MOD-11 | **Une proposition à la fois par objet** : une nouvelle demande sur le même objet remplace la proposition en attente (statut `remplacee`), comme pour la création. Validité 30 minutes, jeton non rendu au modèle. | `chat/outils-creation.ts` |
| RG-MOD-12 | **Concurrence** : la carte garde l'**empreinte** de l'objet lue à la proposition ; si l'objet a changé entre-temps, la confirmation est refusée (`conflit_modification`) et l'assistant le dit. | `commandes/modifier-objet.ts` |
| RG-MOD-13 | **Droits du chat** : les outils de modification sont offerts à tout rôle qui peut écrire au moins un champ ; la matrice du chat reçoit une action propre à la modification, et le contrôle fin est fait **par commande** (un décideur n'a pas aujourd'hui les outils de création du chat parce que `confirmerProposition` est réservée à l'architecte et au porteur). | EPIC, question 4 |
| RG-MOD-14 | **Vocabulaire** : les descriptions d'outils parlent de `decision` et `instance` (types réels), plus d'« adr » ni de « revue » comme types ; `lire_fiche` cite des identifiants réels (`DEC-…`, `INS-…`). Une décision de type `adr` se nomme « ADR » à l'écran. | EPIC, état actuel |

## Critères d'acceptation

- [ ] Étant donné la fiche INI-132 ouverte et un architecte, quand il écrit « la priorité est 1 », alors l'assistant affiche « Je passe INI-132 Mobile App MVP en P1. Je confirme ? », une carte « Priorité : P3 → P1 », et rien n'est écrit.
- [ ] Étant donné cette carte, quand l'utilisateur répond « oui », alors `definirPriorite` est appelée, la fiche affiche P1, et l'historique montre une version (F03).
- [ ] Étant donné un portefeuille à 5 P1 sur 5 de plafond, quand l'utilisateur demande une sixième P1, alors la carte montre l'alerte de plafond et le « oui » enregistre quand même.
- [ ] Étant donné « l'initiative INI-001, 500 k de capex et 50 d'opex », quand l'assistant ne sait pas la source du capex et la nature de l'opex, alors il pose ces deux questions, une à la fois, avec des choix, puis reformule : sous-enveloppes ou run, avec montants en euros.
- [ ] Étant donné un porteur sur une initiative qui n'est pas la sienne, quand il demande une modification, alors l'assistant refuse en disant pourquoi et ne propose aucune carte.
- [ ] Étant donné une initiative close, quand un architecte demande de la modifier, alors la demande est refusée avec la raison « statut final », comme à la main.
- [ ] Étant donné « la priorité est élevée » et un catalogue sans synonyme « élevée », quand l'assistant ne trouve aucun code, alors il ne propose pas P1 de lui-même : il pose la question (F04 pour la forme).
- [ ] Étant donné une carte en attente puis une modification de la fiche par un collègue, quand l'utilisateur répond « oui », alors la confirmation est refusée avec `conflit_modification` et l'assistant propose de reformuler.
- [ ] Étant donné « passe le gap G-03 en priorité haute », quand la demande vise un gap, alors la valeur est cherchée parmi celles du gap (`basse`, `moyenne`, `haute`) et non parmi P1 à P3 de l'initiative ; la carte dit « Priorité : moyenne → haute ».
- [ ] Étant donné un décideur, quand il demande de passer le statut budget d'une initiative à « engagée », alors la demande aboutit s'il a ce droit à la main (`definirStatutBudget`).

## Cas limites

- Valeur identique à l'actuelle : l'assistant le dit (« déjà en P1 »), aucune carte, rien n'est écrit (comme `modifierObjet` sans changement réel).
- Champ non modifiable (identifiant, statut libre, liens, historique, dates posées par le code) : refusé avec le motif ; pour un statut, l'assistant propose la transition permise si elle existe.
- Objet introuvable ou identifiant mal écrit : l'assistant cherche (`chercher_references`) et propose les candidats ; il n'invente jamais un identifiant.
- Extension inactive (Budget, Capacité, Architecture) : les champs de cette extension n'existent pas pour le modèle (comme « aucune trace » pour l'écran).
- Texte long (`corps`) : la carte montre un extrait et la longueur ; le texte complet reste visible à la demande.
- Une décision décidée : seuls titre, étiquettes et texte sont modifiables ; le reste est refusé.
- Mode dégradé : les outils ne sont pas offerts ; la saisie à la main reste entière.

## Questions ouvertes

1. Un champ qui ne passe aujourd'hui que par un geste de l'écran (par exemple le report d'une campagne) est-il dans le catalogue ? Proposition : oui s'il a une commande, non s'il n'a qu'un écran.
2. Modifier un lot d'initiative : dans F02 (question 3 de l'EPIC).
3. Faut-il une alerte propre à l'assistant quand l'objet est « fraîchement modifié par quelqu'un d'autre » ? Proposition : non, l'empreinte suffit.

## Fichiers touchés (indicatif)

`packages/domaine/src/modifiable.ts` (catalogue étendu) ; `packages/application/src/chat/outils-creation.ts` (`decrire_type`), nouveau `chat/outils-modification.ts`, `commandes/chat-proposition.ts`, `securite/permissions.ts` ; `packages/api` ; `packages/front/components/chat/CarteSynthese.vue` et nouvelle carte de modification ; `docs/conventions/ia.md`.

## Tests

Domaine : catalogue (chaque champ a une commande, un rôle, des valeurs), traduction des synonymes. Application : proposition sans écriture, confirmation par commande, droits à la proposition et à la confirmation, alertes de plafond, conflit d'empreinte, extension inactive. Front : carte avant / après, « Oui » et « Corriger », accessibilité clavier.
