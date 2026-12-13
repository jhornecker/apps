# TECH-E02-F03 · Hotspots Sonar : regex à retour arrière (S5852, 42)

**Epic** : TECH-E02 · Remise d'équerre  
**Priorité** : P1 pour les entrées venant de l'utilisateur ou d'un fichier importé ; P2 pour le reste  
**Chaîne d'agents** : dev-back → audit  
**Source** : `/mnt/project-files/audit/sonar-hotspots-12dec.md` (46 hotspots, 42 « à revoir ». Déjà « safe » : `assistant/src/anthropic.ts:44` et les trois Dockerfile)

## Story

En tant que responsable de la sécurité, je veux qu'aucune expression régulière appliquée à une entrée non maîtrisée ne puisse bloquer le serveur, afin d'éviter un déni de service par une chaîne piégée.

## Constat

Sonar signale 42 regex dont le moteur peut revenir en arrière de façon super-linéaire, par exemple `(\s*,\s*)+`, `.*x.*` ou des quantificateurs imbriqués. Le risque n'est réel que si l'entrée vient de l'extérieur et n'est pas bornée.

## Correction attendue, pour chaque hotspot

1. Qualifier l'entrée : constante, configuration de l'exploitant, sortie de notre code (**de confiance**), ou saisie, chat, fichier importé, jeton, en-tête HTTP (**externe**).
2. Entrée de confiance ou déjà bornée (longueur contrôlée en amont par un schéma zod) : écrire la justification dans le tableau de suivi ci-dessous ; le porteur marque « safe » dans Sonar.
3. Entrée externe non bornée : réécrire sans retour arrière (classes exclusives, découpage par `split`, analyse par boucle) **ou** borner la longueur avant l'appel (`texte.slice(0, N)` ou un refus au-delà de N).
4. Ajouter un test « chaîne piégée » : 50 000 caractères répétés, traités en moins de 50 ms.

## Lot P1 (entrées externes)

- chat et tableau : `application/src/chat/tableau/texte.ts:21`, `:93` ; `chat/tableau/entete-champ.ts:71` ; `chat/tableau/proposition-source.ts:13` ; `chat/source/outil-remplir.ts:32` ; `chat/collecte.ts:62` ; `chat/correspondance.ts:28` ; `chat/modification/construire.ts:304` ; `chat/outils-creation.ts:111` ; `chat/outils-masse.ts:70` ;
- import et fichiers : `application/src/commandes/import.ts:70` ; `adaptateurs/xlsx/src/lecture.ts:89` ; `application/src/transcriptions/format.ts:85` ; `adaptateurs/documents/src/connaissance.ts:30` ;
- frontières HTTP : `front/server/bff/proxy.ts:18` ; `front/server/bff/config.ts:59` ; `mcp/src/outils-ecriture.ts:48` ; `adaptateurs/annuaire/src/hub.ts:86` ; `adaptateurs/identite/src/index.ts:125`, `:127`.

## Lot P2 (probablement de confiance, à justifier)

- `adaptateurs/assistant/src/conversation-anthropic.ts:54`, `conversation-openai.ts:63`, `openai.ts:33` (même motif que `anthropic.ts:44`, déjà « safe ») ;
- `adaptateurs/cycle-de-vie/src/index.ts:97`, `notification/src/configuration.ts:5`, `rendu/src/index.ts:62` ; `api/src/configuration.ts:166` ;
- `application/src/commandes/commun.ts:170`, `referentiel.ts:42`, `trace-decision.ts:35` ; `application/src/notifications/adresse.ts:1` ;
- domaine : `budget-arbitrage.ts:216`, `budget-grille-campagne.ts:78`, `catalogue-saisie.ts:200`, `:202`, `evaluations.ts:142`, `ideation.ts:30`, `observabilite.ts:58`, `ordre-ids.ts:9`, `:10`, `technologies.ts:184` ;
- `front/utils/annuaire.ts:12`.

## Livrable

Un tableau `docs/securite/hotspots-regex.md` : fichier:ligne, origine de l'entrée, décision (réécrite / bornée / sûre), justification, test.

## Avancement (12 déc.)

Fait :
- 17 hotspots réécrits : `numeroFinal`, sans regex ;
- 3 bornés (montant, ligne « ID : valeur », corps d'idée) ;
- le reste justifié « sûr » dans `docs/securite/hotspots-regex.md`.

Reste au porteur : marquer les « sûrs » dans Sonar.

## Test de fin

- [ ] Chaque regex P1 a un test « chaîne piégée » sous 50 ms.
- [ ] Tableau complet ; le porteur a marqué les « safe » ; Sonar : 0 hotspot « à revoir ».
