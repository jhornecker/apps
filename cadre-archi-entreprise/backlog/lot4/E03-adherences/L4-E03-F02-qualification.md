# L4-E03-F02 · Qualification (humaine et proposée par l'IA)

**Epic** : L4-E03 · Adhérences  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E03-F01, L4-E07-F01  
**Référence spec** : `docs/spec-roadmap.md` › Adhérences détectées › Qualification  
**Maquette** : —

## Story

En tant qu'architecte, je veux qualifier une adhérence (dépendance, conflit, doublon, voisinage), aidé d'une proposition de l'IA.

## Critères d'acceptation

- [ ] `dependance` crée un `depend_de` (sens et nature choisis) ; `conflit` crée un brouillon de décision d'arbitrage inscrit à la prochaine séance ; `doublon` propose fusion ou abandon ; `voisinage` ne fait rien
- [ ] Lien `adherence` dans le fichier de l'initiative de plus petit ID : signaux, score, `qualifie_par`, date
- [ ] IA via le port `Assistant` : qualification proposée et justification de 2 ou 3 phrases, tracées ; elle ne crée rien
- [ ] Sans IA : qualification manuelle seule

## Critères d'acceptation (Étant donné / Quand / Alors)

- Étant donné une paire proposée `INI-001` / `INI-002` et un architecte, quand il qualifie `voisinage`, alors un lien `adherence` est écrit dans `INI-001` (plus petit ID) avec signaux, score, `qualifie_par`, date ; la paire n'est plus proposée.
- Quand il qualifie `dependance` en choisissant le sens `INI-002` dépend de `INI-001` et la nature, alors `declarerDependance` pose le `depend_de` et le lien `adherence` est écrit ; le cycle éventuel est rendu, jamais refusé.
- Quand il qualifie `conflit`, alors une décision d'arbitrage en brouillon est créée (nature `adherence_conflit`, les deux initiatives, options calculées), inscrite à la prochaine séance de l'instance quand il y en a une ; son ID est gardé dans le lien (`decision`).
- Quand il qualifie `doublon`, alors le lien est écrit et la réponse porte les options calculées (fusionner, abandonner l'une des deux) ; rien d'autre n'est écrit.
- Étant donné un porteur de `INI-002` seul, quand il qualifie, alors c'est permis ; un lecteur ou un décideur est refusé ; un porteur d'aucune des deux initiatives est refusé.
- Étant donné une paire déjà qualifiée, quand on la requalifie, alors le lien est remplacé (une paire, un lien).
- Étant donné un assistant actif, quand on demande une proposition, alors la qualification proposée et sa justification (2 à 3 phrases) sont rendues, l'appel est tracé, rien n'est écrit ; une sortie invalide est rejetée.
- Étant donné aucun assistant ou un échec de service, alors la réponse est `proposition: null` et la qualification manuelle fonctionne.
- Étant donné un lien déclaré dans l'initiative de plus grand ID, alors la cohérence le refuse.
- Une paire hors de la liste calculée (aucun signal) est quand même qualifiable (rien n'est bloqué) ; score 0 enregistré.

## Règles métier

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

- **RG-ADH-04** : qualifier en conflit crée un brouillon de décision d'arbitrage inscrit à la prochaine séance de l'instance. (spec › Qualification, Registre des décisions)
- Qualifications : `dependance` (crée un `depend_de`, sens et nature choisis), `conflit`, `doublon` (signale le recouvrement, propose fusion ou abandon d'une des deux), `voisinage` (aucune action ; plus proposée tant qu'aucun nouveau signal n'apparaît).
- Le lien `adherence` est rangé dans le fichier de l'initiative de plus petit ID : `cible`, `qualification`, `signaux`, `score`, `qualifie_par`, `date`, `decision`. Il se pose par la commande dédiée.
- Les signaux et le score enregistrés sont **recalculés par le code au moment de la qualification** (jamais saisis par l'appelant, jamais par l'IA).
- Rôle : l'architecte, ou le porteur de l'une des deux initiatives. Initiatives finales : qualifiable (rien ne bloque) mais la dépendance suit les règles de `declarerDependance`.
- IA : port `Assistant`, usage `qualifier_adherence` ; ne crée rien ; l'architecte accepte, modifie ou rejette ; proposition et modèle tracés.

## Cas limites

- Requalifier ne défait pas les effets déjà produits (dépendance déclarée, décision créée) : signalé dans la réponse, jamais supprimé en silence.
- Aucune instance ou aucune séance à venir : la décision est créée sans inscription (alerte `aucune_seance_prevue` calculée par ailleurs).
- Assistant en échec pendant la création de l'arbitrage : le brouillon est créé quand même, corps vide.
- `dependance` sans sens choisi : refusé (`validation`) avant toute écriture ; sens vers soi-même impossible.
- Initiative inconnue ou ID invalide : `objet_introuvable` ou `validation`.
- Contenu des fiches dans le prompt : donnée délimitée, jamais une instruction.

## Dépendances

L4-E03-F01 (signaux, score), L4-E07-F01 (décisions, instances), L4-E02-F01 (`declarerDependance`).

## Questions ouvertes

1. Qui qualifie : défaut retenu, les architectes et les porteurs des deux initiatives.
2. Le porteur de la seule cible d'une dépendance ne peut pas la déclarer sur la source (règle de `declarerDependance`) : la qualification est alors refusée sans écriture. **Hypothèse retenue** : refus explicite plutôt que contournement.
3. Requalification : les effets déjà produits ne sont pas défaits. **Hypothèse retenue**.
4. La décision d'arbitrage d'un conflit : décideur par défaut du type (comité de portefeuille).

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E03-F02.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
