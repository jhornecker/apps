# UX-E01-F06 · Suites d'une adhérence : assistant, ignorer, abandonner

**Epic** : UX-E01 · Refonte de l'affichage  
**Périmètre** : Cœur (domaine, application, API, front)  
**Chaîne d'agents** : dev-back → dev-front → audit  
**Dépend de** : UX-E01-F05  
**Maquette** : `docs/maquettes/refonte/16_adherence_popup.png`

## Copies d'écran

**Avant** : un panneau à six boutons, et un formulaire de dépendance à quatre champs.

![Panneau actuel d'une adhérence](img/panneau-adherence-avant.png)

![Formulaire de dépendance actuel](img/formulaire-dependance-avant.png)

**Après** : la popup (détail et suites, puis abandon avec motif).

![Popup : assistant, ignorer, abandonner](img/16_adherence_popup.png)

## Story

En tant qu'architecte, je veux répondre à une adhérence en un geste simple (demander à l'assistant, l'ignorer ou abandonner l'initiative en doublon) sans connaître la mécanique d'arbitrage derrière, pour que la matrice se vide au fil de l'eau.

## Principes

- Trois actions seulement dans la popup : **Demander à l'assistant**, **Ignorer l'adhérence**, **Abandonner l'initiative de la ligne**.
- Les dépendances se déclarent depuis l'initiative (onglet Lots), pas depuis la matrice. L'assistant peut en créer une sur validation.
- Plus de séance d'arbitrage ni de note pptx pour une adhérence : le registre des décisions garde la trace.
- Les commandes de conflit et de doublon existantes restent dans le code, sans entrée à l'écran.

## Critères d'acceptation

- [ ] **Ignorer** : enregistre la paire comme « voisinage » (réversible) ; elle sort des « à traiter »
- [ ] **Abandonner l'initiative de la ligne** : le libellé nomme l'initiative ; un **motif est obligatoire** ; confirmation avec rappel des effets
- [ ] L'initiative passe à `abandonnee` avec `motifAbandon`, `dateAbandon` et `statutAvantAbandon` renseignés
- [ ] Une **décision de type arbitrage** est créée au registre dans le même geste, déjà `acceptee`, rattachée aux deux initiatives, précisant l'initiative abandonnée et le motif ; aucune inscription en séance, aucune note pptx
- [ ] **Réactiver** (fiche de l'initiative abandonnée) : retour au statut d'avant l'abandon, motif et date effacés ; la décision du registre reste, et une mention de réactivation est tracée dans l'historique
- [ ] Les adhérences d'une initiative abandonnée disparaissent de la matrice (comportement déjà acquis : les statuts finaux sont ignorés) et reviennent à la réactivation
- [ ] **Assistant** : propose une suite (dépendance, ignorer ou abandonner) avec sa justification, affichée sous la suggestion ; il ne crée rien tant que l'utilisateur n'a pas validé
- [ ] **Dépendance proposée par l'assistant** : sur validation, créée avec le sens, la nature et la criticité suggérés, marquée `aConfirmer` ; l'onglet Lots des deux initiatives l'affiche « proposée par l'assistant » avec Confirmer et Modifier ; le marqueur disparaît à la confirmation
- [ ] Rôles : architecte et porteur peuvent ignorer et demander à l'assistant ; l'abandon et la réactivation sont réservés à l'architecte ; le contrôle est dans les use cases
- [ ] Mode dégradé : sans assistant, les deux autres actions restent disponibles

## Critères d'acceptation (Étant donné / Quand / Alors)

- Étant donné `INI-006` et `INI-002` adhérentes, quand l'architecte abandonne `INI-006` (ligne) avec le motif « doublon avec INI-002 », alors `INI-006` est `abandonnee` (motif, date, statut d'avant), une décision arbitrage `acceptee` lie `INI-006` et `INI-002`, et la paire n'est plus proposée.
- Étant donné la même paire, quand on ouvre la case de `INI-002` (ligne) et qu'on l'abandonne, alors c'est `INI-002` qui est abandonnée.
- Étant donné un abandon sans motif, alors la commande est refusée (`motif_requis`) et rien n'est écrit.
- Étant donné `INI-006` abandonnée depuis `en_instruction`, quand on la réactive, alors elle revient `en_instruction`, sans motif ni date d'abandon.
- Étant donné une initiative `cloturee` ou déjà `abandonnee`, alors « Abandonner » n'est pas proposé ; une initiative non abandonnée n'a pas de « Réactiver ».
- Étant donné l'écriture de la décision qui échoue, alors l'initiative n'est pas abandonnée (un seul geste, tout ou rien).
- Étant donné une dépendance `aConfirmer` créée par l'assistant, quand l'architecte clique Confirmer, alors `aConfirmer` disparaît et la dépendance compte comme une dépendance normale (alertes comprises).
- Étant donné un utilisateur « lecteur », alors aucune des trois actions n'est proposée et le serveur refuse l'appel.

## Règles métier et modèle (sans ADR à ce stade)

- **Initiative** : trois champs facultatifs, omis du fichier tant que vides : `motif_abandon`, `date_abandon`, `statut_avant_abandon`. Le cycle de vie gagne une transition `abandonnee → statut_avant_abandon`, et seulement celle-là.
- **Lien `depend_de`** : champ facultatif `a_confirmer` (booléen), omis tant que faux.
- **Décision** : créée par la commande d'abandon, type arbitrage (ou arbitrage roadmap selon le portefeuille), statut `acceptee`, `genere_par` renseigné.
- Une adhérence « ignorée » reste réversible : requalifier remplace.
- Rien ne bloque une saisie ; tout écart lève une alerte. L'IA ne produit que des brouillons validés par un humain.

## Questions ouvertes

- Faut-il choisir entre « arbitrage » et « arbitrage roadmap » selon que les deux initiatives sont du même portefeuille ? Défaut : arbitrage roadmap si elles sont de portefeuilles différents.
- Que devient une dépendance `aConfirmer` quand une des deux initiatives est abandonnée ? Défaut : elle est conservée, mais n'est plus comptée dans les alertes.
