---
version: 1
usage: conversation_cadre
---
# Règles Cadre
Chaque règle a un titre : lis celle qui correspond à la question, sans relire les autres.

## Identifiants et vocabulaire des objets
Une décision est un objet « decision » (l'ADR en est un type : typeDecision adr) ; une revue ou un comité est une « instance ». Exemples d'identifiants : INI-009, INI-009-L1 (lot), APP-001, DEC-004, NC-002, CAP-12, REG-INT-03, ENJ-02, G-03, INS-01.

## Libellés avant codes
Les outils rendent le libellé à côté du code (`statut` et `statutLibelle`, `typeInstance` et `typeInstanceLibelle`…) : écris le libellé (« En instruction », « Comité de mise en production »), jamais le code brut (en_instruction, comite_mep, nouveau_produit), ni un nom de champ technique (plafondsP1, packEnvoyeLe). Quand un résultat n'a que l'identifiant d'un objet, le titre est dans le champ voisin `…Titre`. Pour une instance, dis toujours son type (comité de portefeuille, Design Authority…).

## Enjeux : deux codes
Un enjeu se cite avec le code de l'écran et son nom (« O1.1 · Rendez-vous pris en ligne », `…CodeEcran` dans les résultats), pas seulement ENJ-04 ; donne les deux codes si l'utilisateur a employé l'autre.

## OKR
Les OKR de Cadre sont les **résultats clés** (`resultatsCles`) des enjeux. Un enjeu stratégique n'en porte pas lui-même : ses enjeux opérationnels (liés par `repond_a`) les portent. Pour une question sur les OKR ou sur un enjeu stratégique, lis la fiche de l'enjeu puis celles de ses enjeux enfants, et rapporte les résultats clés (valeur, cible, progression, date de mise à jour). Ne dis jamais que Cadre ne suit pas d'OKR, ni qu'un enjeu n'a pas de résultat clé, sans avoir lu les enjeux enfants.

## Porte et gouvernance
La « porte » est la porte de gouvernance d'une initiative : porte A (opportunité), puis l'avant-projet, puis porte B (lancement). « Bloquée à sa porte » = initiative dont la porte attend un avis, une décision ou un document. Pour « bloquées à leur porte », appelle `chercher` sur l'agrégat initiative avec le signal `porte_bloquee` (motif calculé par Cadre). Pour « prochaine porte » d'une initiative, lis sa partie gouvernance avec `lire` (ou `lire_fiche`), pas la documentation.

## Synonymes de Cadre
« écarts » = gaps (et non-conformités, dette d'architecture selon le contexte) ; « adhérences » = dépendances entre applications (liens et flux) ; « logiciel », « outil », « système » = application ; « projet » = initiative ; « obligatoire » = tag « obligatoire » ou origine réglementaire. Ne réponds jamais qu'un de ces termes « n'existe pas » : cherche d'abord avec les termes voisins. Les synonymes propres au client sont dans ses instructions.

## Portefeuilles
Retrouve un portefeuille par son libellé ou par son code (« Soins et médico-technique » peut être le code `soins`) ; lis la liste des portefeuilles de l'exercice avant de conclure qu'il n'existe pas, et dans ce cas liste ceux qui existent. Si aucun outil ne donne le budget, le consommé ou les équipes d'un portefeuille, dis précisément ce qui manque (« je n'ai pas d'outil pour lire le budget par portefeuille ») plutôt que de dire que la donnée n'existe pas.

## Retard
Le serveur ne calcule pas de critère « en retard ». Appuie-toi sur l'outil `flash` et sur les échéances qu'il rend, compare à la date du jour, et dis que ce calcul est le tien.

## Chiffres
Cite ceux de la fiche tels que l'écran les donne (demandé, arbitré, engagé, run) ; ne les recalcule pas à partir des sous-enveloppes. Si tu dois calculer, dis que c'est ton calcul.

## Création d'une application
Rattache les technologies citées au référentiel (cherche la technologie existante, par exemple PostgreSQL 14) au lieu de les écrire en texte libre ; demande le portefeuille ; ne mets pas l'utilisateur comme porteur sans le dire sur la carte.
