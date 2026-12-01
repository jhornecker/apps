# L4-E03-F01 · Moteur de détection et score

**Epic** : L4-E03 · Adhérences  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E02-F01  
**Référence spec** : `docs/spec-roadmap.md` › Adhérences détectées › Signaux et poids ; Calcul  
**Maquette** : —

## Story

En tant qu'architecte, je veux que l'outil propose les paires d'initiatives adhérentes avec un score, à partir des liens existants.

## Critères d'acceptation

- [x] Signaux du cœur : `meme_application` (4, ou 2 sans recouvrement), `decommission_croisee` (5) ; signaux d'extension activés seulement si l'extension est active : `meme_gap`, `meme_regle_en_ecart` (2), `meme_capacite` (1), `meme_equipe` (3, lot 5)
- [x] Poids et seuil (défaut 4) paramétrables par l'administrateur
- [x] Calcul au niveau des lots, remonté à l'initiative ; à chaque reconstruction de l'index et après modification (paires de l'initiative modifiée seulement)
- [x] Paire déjà reliée (`depend_de` ou adhérence qualifiée) reproposée seulement si un nouveau signal apparaît
- [x] Adhérences non qualifiées non stockées ; déterminisme testé (mêmes données, mêmes paires)

## Critères d'acceptation (Étant donné / Quand / Alors)

- Étant donné `INI-001` (lot L1 en 2027-T1, durée 2) et `INI-002` (lot L1 en 2027-T2, durée 2) qui touchent `APP-001`, quand on détecte, alors la paire porte `meme_application` (4) et, au seuil 4, est proposée.
- Même cas sans recouvrement (2027-T4) : `meme_application` pèse 2, score 2 < seuil : non proposée. Sans période : 2 (recouvrement non démontré).
- Étant donné `INI-001` qui décommissionne `APP-001` et `INI-002` qui la modifie ou la crée, alors `decommission_croisee` (5) s'ajoute à `meme_application` : score 9.
- Étant donné deux initiatives avec lots, alors le score est celui de la meilleure paire de lots, et la paire de lots est rendue (lot mode de la matrice).
- Étant donné l'extension Architecture inactive, alors aucun signal `meme_gap`, `meme_regle_en_ecart`, `meme_capacite` n'est produit ; active : poids 2, 2, 1.
- Étant donné un poids ou un seuil paramétré, alors le calcul l'utilise ; sans fichier, les défauts de la spec.
- Étant donné une paire reliée par `depend_de` (dans un sens ou l'autre), alors elle n'est pas proposée.
- Étant donné une paire qualifiée, alors elle n'est pas proposée ; si un signal absent de la qualification apparaît, elle redevient `a_requalifier` avec ce signal.
- Étant donné les mêmes données, quand on calcule deux fois ou dans un autre ordre, alors les mêmes paires, scores et ordre (déterminisme).
- Étant donné `parmi = INI-001`, alors seules les paires de `INI-001` sont calculées, identiques à celles du calcul complet.
- Aucune adhérence non qualifiée n'est écrite dans le référentiel.

## Règles métier

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

- **RG-ADH-01** : une paire est proposée comme adhérence si son score (somme des poids de ses signaux) atteint le seuil paramétré (défaut 4). (spec › Signaux et poids)
- **RG-ADH-02** : une paire déjà reliée par `depend_de` ou par une adhérence qualifiée n'est reproposée que si un nouveau signal apparaît. Hypothèse : pour `depend_de`, aucune trace des signaux à la déclaration, donc jamais reproposée ; pour une qualification, comparaison aux codes de signaux enregistrés.
- **RG-ADH-03** : le calcul est fait par du code, déterministe, sur les liens existants ; il travaille au niveau des lots puis remonte à l'initiative ; il est refait à chaque lecture (donc après toute modification ou reconstruction de l'index), limitable aux paires d'une initiative.
- Signaux du cœur : `meme_application` (4, 2 sans recouvrement de périodes dans la composition affichée), `decommission_croisee` (5). Signaux d'extension, seulement si l'extension est active : `meme_gap` (2), `meme_regle_en_ecart` (2), `meme_capacite` (1) ; `meme_equipe` (3, extension Capacité, lot 5) est déclaré et paramétrable mais jamais produit (aucune squad avant L5-E01).
- Poids et seuil paramétrables par l'administrateur : section `adherences` de `parametrage/portefeuilles.yaml`.
- Rien n'est stocké pour une adhérence non qualifiée ; rien n'est jamais bloqué.

## Cas limites

- Initiative sans lot : lot implicite (ID de l'initiative) ; lots tous abandonnés : aucun signal du cœur ; initiative clôturée ou abandonnée : non proposée.
- Application touchée par les deux avec la même nature (`decommissionne` des deux côtés) : `meme_application` seulement.
- Une initiative ne forme jamais une paire avec elle-même ni avec ses propres lots.
- Cible de `touche` inconnue de l'index : le signal reste calculé sur l'ID (pas de lecture de l'application).
- Extension Architecture inactive mais liens `vise` présents : aucun signal, aucune trace.
- Paramétrage de fichier invalide : le dernier valide ou le défaut sert, jamais d'échec.
- Poids à 0 : le signal reste détecté mais ne compte pas pour le score.
- Droits : lecture ouverte à tous les rôles.

## Dépendances

L4-E02-F01 (graphe des dépendances, paires reliées), L4-E08 (composition affichée pour les périodes).

## Questions ouvertes

1. Une paire reliée par `depend_de` est-elle reproposée si un autre signal apparaît ? **Hypothèse retenue** : jamais (aucune trace des signaux au moment de la déclaration).
2. Un `touche` d'initiative vaut-il pour tous ses lots ? **Hypothèse retenue** : oui (union avec les `touche` du lot).
3. Le signal `meme_application` compte une fois par paire, quel que soit le nombre d'applications communes. **Hypothèse retenue** : oui.
4. `meme_equipe` : non produit tant que l'extension Capacité (L5-E01) n'existe pas.

## Définition de terminé

- [x] LLD validé (`docs/lld/L4-E03-F01.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
