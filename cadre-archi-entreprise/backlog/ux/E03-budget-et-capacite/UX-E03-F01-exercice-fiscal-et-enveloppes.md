# UX-E03-F01 · Exercice fiscal et enveloppes (paramétrage)

**Epic** : UX-E03 · Budget et capacité de la roadmap  
**Périmètre** : Cœur (domaine, application, API, front)  
**Dépend de** : aucune  
**Maquette** : écran de paramétrage à dessiner (non maquetté) ; effets visibles dans `21_budget_roadmap` et `22_budget_portefeuille`

## Story

En tant qu'architecte, je veux définir mon exercice fiscal et les enveloppes budgétaires (capex, opex, revex), par portefeuille ou globalement, pour que tous les écrans comparent le planifié à ce qui est autorisé.

## Critères d'acceptation

- [ ] Un paramètre **mois de début d'exercice** (1 à 12, défaut 1) ; les périodes s'affichent « FY2027 », « T1 FY27 » à partir de lui
- [ ] Par exercice : enveloppes **capex** et **opex** par portefeuille, et **capex, opex et revex** globaux ; chaque montant est facultatif
- [ ] Un **coût journalier de squad** (`coutJourSquad`, 700 € par défaut, remplace le coût du j·h de 300 €, F06) par portefeuille (défaut global), utilisé pour valoriser la charge des lots ; l'ancienne clé `cout_jh` reste lue
- [ ] Les **seuils de la vue capacitaire** (trimestres au-dessus avant « allonger » : 1 ; avant « staffer ou supprimer » : 3) sont paramétrables
- [ ] Le revex est saisi **globalement** uniquement, jamais par portefeuille
- [ ] Lecture **pour tous les rôles aujourd'hui** : la lecture passe par une permission dédiée (`lireBudget`) accordée à tous, pour pouvoir la restreindre plus tard sans toucher au code ; écriture réservée à l'architecte ; validation zod, un paramètre invalide garde le dernier paramétrage valide (comme L4-E01)
- [ ] Champs facultatifs **omis du fichier** tant qu'ils sont vides ; aucune migration
- [ ] Un écran de paramétrage permet d'éditer exercice, enveloppes, coût moyen et seuils

## Critères Étant donné / Quand / Alors

- Étant donné un exercice commençant en avril, alors « FY2027 » désigne avril 2027 à mars 2028 et les trimestres se décalent.
- Étant donné aucune enveloppe saisie, alors les jauges et dépassements ne s'affichent pas (aucune trace).
- Étant donné un revex saisi sur un portefeuille, alors la saisie est refusée.
