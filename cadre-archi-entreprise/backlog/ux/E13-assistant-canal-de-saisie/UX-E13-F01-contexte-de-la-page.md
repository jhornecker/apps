# UX-E13-F01 · Le panneau connaît la page, l'objet et les filtres affichés

**Epic** : UX-E13 · L'assistant, canal de saisie de données  
**Périmètre** : front (panneau), API (envoi du contexte), application (bloc de contexte du modèle)  
**Sources** : règle RG-ASS-03 ; `docs/spec.md` (Objet et principes : « un panneau assistant contextualisé sur l'objet ouvert » ; Navigation générale : « le panneau assistant s'ouvre à droite sur les fiches ») ; question 1 de l'EPIC  
**Dépend de** : rien (premier lot)  
**LLD** : à écrire (avec F02 et F03, lot L1)

## Contexte

Aujourd'hui le panneau (`front/components/chat/PanneauChat.vue`) ne lit pas la route. Le bloc de contexte du modèle (`application/src/chat/contexte.ts`) ne contient que la date, les rôles et la liste des types créables. L'utilisateur qui est sur la fiche INI-001 doit donc écrire « INI-001 » dans chaque demande, et « ces initiatives » n'a aucun sens pour l'assistant. La spec attendait un panneau « contextualisé sur l'objet ouvert ».

## Story

En tant qu'utilisateur, je veux que l'assistant sache ce que j'ai sous les yeux, pour pouvoir lui dire « la priorité est 1 » sans répéter de quel objet je parle.

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-CTX-01 | À chaque message, le front envoie un **contexte de page** : type de page (fiche, liste, vue de campagne, autre), identifiant de l'objet quand c'est une fiche, onglet ouvert, et, pour une liste, les **filtres actifs** (type, statut, colonnes, recherche). Aucun texte libre de la page n'est envoyé. | RG-ASS-03 |
| RG-CTX-02 | Le serveur **revalide** ce contexte : un identifiant doit exister, être d'un type connu, et être visible par l'utilisateur ; des filtres inconnus sont ignorés et signalés. Le contexte n'est jamais une instruction : il entre dans le bloc de contexte écrit par le code, comme donnée. | RG-ASS-11 |
| RG-CTX-03 | Le **sujet par défaut** est l'objet de la fiche affichée. Sur une liste, « ces initiatives » = les lignes affichées, avec les filtres actifs, et leur **nombre** est connu. Un **objet nommé dans la phrase l'emporte** sur le contexte. | RG-ASS-03 |
| RG-CTX-04 | L'assistant **dit sur quoi il agit** dans la reformulation (« Je passe INI-132 Mobile App MVP en P1 »), même quand l'objet vient du contexte : l'utilisateur voit s'il s'est trompé de fiche. | RG-ASS-06 |
| RG-CTX-05 | Si l'utilisateur change de page pendant qu'une proposition attend, la proposition **reste liée à son objet d'origine** (elle nomme l'objet) ; elle n'est jamais appliquée à la nouvelle page. | RG-ASS-01 |
| RG-CTX-06 | Pas de contexte (page sans objet, par exemple Flash ou Paramétrage) : l'assistant demande l'objet, comme aujourd'hui. | — |
| RG-CTX-07 | Le panneau est un **panneau latéral à droite** (décision par défaut, question 1 de l'EPIC) : il ne cache plus la page et la fiche reste visible pendant la saisie. Raccourci Ctrl+J, focus, Échap et lecture d'écran conservés. | spec, Navigation générale |
| RG-CTX-08 | Le panneau **affiche le contexte courant** (« Fiche INI-001 · onglet Valeur », « Liste Initiatives · 12 affichées, filtre Digital ») pour que l'utilisateur sache ce que l'assistant va utiliser. | RG-ASS-03 |

## Critères d'acceptation

- [ ] Étant donné la fiche INI-001 ouverte, quand l'utilisateur écrit « la priorité est 1 », alors la demande porte sur INI-001 sans qu'il l'ait nommée.
- [ ] Étant donné la fiche INI-001 ouverte, quand l'utilisateur écrit « passe INI-004 en P2 », alors la demande porte sur INI-004 (l'objet nommé l'emporte) et la reformulation nomme INI-004.
- [ ] Étant donné la liste Initiatives filtrée sur le portefeuille Digital (12 lignes), quand l'utilisateur écrit « ces initiatives », alors l'assistant connaît le filtre et le nombre (12), et le dit.
- [ ] Étant donné un contexte envoyé avec un identifiant inexistant ou masqué à l'utilisateur, quand le message arrive, alors le contexte est ignoré, rien ne fuit, et l'assistant demande l'objet.
- [ ] Étant donné une proposition en attente sur INI-001, quand l'utilisateur ouvre la fiche INI-004, alors la carte de la proposition nomme toujours INI-001 et son « oui » s'applique à INI-001.
- [ ] Étant donné une page sans objet, quand l'utilisateur demande « la priorité est 1 », alors l'assistant demande de quelle initiative il s'agit.

## Cas limites

- Fiche d'un objet que l'utilisateur ne peut pas modifier (rôle, statut final) : le contexte est utilisé pour **lire** ; la modification sera refusée par F02 avec la raison.
- Liste sans filtre : « ces initiatives » = toute la liste ; le nombre est annoncé pour que l'utilisateur voie l'ampleur (F08).
- Liste paginée ou tronquée : le contexte porte les **filtres**, pas les lignes ; le code relit la liste complète côté serveur.
- Vue de campagne (Arbitrage) : le contexte porte l'exercice et la campagne affichés ; les lignes viennent des filtres de la grille.
- Mode dégradé sans assistant : le panneau garde son état « non disponible » ; le contexte n'est pas envoyé.
- Écran étroit (390 px) : le panneau passe en plein écran, comme aujourd'hui.

## Questions ouvertes

1. Panneau à droite ou en bas (question 1 de l'EPIC).
2. Quels filtres de chaque liste sont envoyés ? Proposition : tous ceux que l'écran met dans son adresse (même source que la liste).

## Fichiers touchés (indicatif)

`packages/front/components/chat/PanneauChat.vue`, `layouts/default.vue`, `composables/useChat` ; `packages/api` (corps du message) ; `packages/application/src/chat/contexte.ts`, `commandes/chat.ts` ; `docs/conventions/front-nuxt.md`, `ia.md`.

## Tests

Application : bloc de contexte avec fiche, avec liste filtrée, avec identifiant invalide. Front : contexte construit depuis la route, affichage du contexte dans le panneau, panneau à droite au clavier.
