# Synthèse — Cadre, un outil d'animation de l'architecture

Synthèse des échanges du 28 au 29 novembre 2026. La spécification détaillée est dans `docs/spec.md`.

## 1. L'idée

Transformer le corpus d'architecture (SDSI, règles, stratégie API, stratégie événementielle, usine logicielle, ADR) en **référentiel de règles opposable**, puis outiller la démarche pour **accélérer la production d'éléments tangibles** : qualification des initiatives, propositions d'architecture, dossiers de décision, schémas, comptes rendus.

Le positionnement retenu : **une logique d'animation, pas de cartographie**. L'outil fait passer les initiatives, fait trancher en revue d'architecture et trace la trajectoire. La carto n'est pas maintenue pour elle-même.

## 2. Le cadre : TOGAF allégé

- **Conservé** : phases E, G, H de l'ADM (gaps et initiatives, gouvernance, changement par ADR).
- **Allégé** : préliminaire, vision (A), migration (F), gestion des exigences (10 questions), capacités métier (reprises du pptx existant).
- **Écarté** : modélisation par domaine (B, C, D), métamodèle du Content Framework, building blocks, ArchiMate.
- **Ajouté** : ADR légers avec jurisprudence, dette d'architecture explicite (assumée, subie, en résorption), classement TIME, animation (Flash, ordre du jour, alertes), IA intégrée.

## 3. Les principes produit

- La chaîne **enjeu → gap → initiative → règles → non-conformités → ADR → revue** est le cœur du système.
- Une initiative doit montrer un **ROI, quelle qu'en soit la forme**, et peut viser **n'importe quel gap**.
- Une initiative peut aussi **servir directement un enjeu** (sans passer par un gap) ; ses **tags « Famille : valeur »** servent à la classer, et la liste s'exporte en xlsx ou csv.
- Le score de complétude est **indicatif** : l'architecte décide du passage en instruction.
- Les **ADR** sont liés à une initiative et à une revue, avec `requis_avant` et `bloquant` : sans décision, l'initiative n'avance pas, et ça se voit.
- Les **non-conformités** sont un objet ; un écart accepté est une NC acceptée par un ADR, avec une date de revue.
- Les règles sont créées **par un ADR ou directement par un architecte**.
- Les applications sont une **simple liste enrichie** (TIME, technique, fin de support) ; les flux ne sont pas des objets ; C1 et C2 sont générés au cas par cas.
- **Tout le monde accède à l'outil**, selon son rôle.
- Ce que l'IA produit est **toujours un brouillon**, validé par un humain.
- Les **revues d'architecture** pilotent l'agenda ; la transcription (lot 2) ferme la boucle : la revue alimente les décisions sans ressaisie.

## 4. Les choix techniques

| Sujet | Décision |
| --- | --- |
| Architecture | Hexagonale + clean, use cases en commandes et requêtes, CQRS léger |
| Langage | TypeScript partout, Python uniquement pour le rendu pptx/docx |
| Back | API Node (Fastify ou Hono) indépendante du front |
| Front | Nuxt 3 / Vue 3, BFF, thème clair par défaut, gestion de thèmes, i18n dès le départ |
| Stockage | Répertoire de fichiers `.md` (en-tête YAML + corps), historique en copies, **sans Git** |
| Index | SQLite dérivé : `objets` (JSONB) + `liens` (JSONB) + FTS5 ; ~1 000 objets |
| Modèle | Seuls les liens sont modélisés ; les données propres de chaque objet sont en JSONB |
| Commentaires / PJ | Commentaires dans l'objet ; pièces jointes sur disque, référencées par l'objet |
| Sécurité | OIDC + PKCE, BFF, cookie HttpOnly/Secure/SameSite, API non exposée, rôles contrôlés dans les use cases, secrets en vault |
| LLM | Adaptateurs TypeScript directs (compatible OpenAI, dont Ollama ; Anthropic) ; clé du client ; mode dégradé |
| Transcriptions | Port dédié, Teams par défaut, Plaud MCP en option (lot 2) |
| Notifications | Mail paramétrable (Graph ou SMTP) |
| Conversationnel | Chat assistant intégré (L3-E01 : port conversationnel, registre d'outils, le modèle propose et l'humain confirme) ; serveur MCP en lecture seule exposant les mêmes outils sur les initiatives et les ADR (lot 3, L3-E01-F04 réalisé, `docs/mcp.md`), consommable par Copilot ou Claude |
| Livraison | Docker compose, un volume pour le référentiel |

## 5. Le périmètre

- **MVP** : règles, enjeux, gaps, initiatives, applications, ADR, revues, NC manuelles ; import par gabarits xlsx ; pptx de revue et de décision ; IA limitée à la qualification et au brouillon d'ADR ; trois notifications ; **soin visuel exigé**.
- **Lot 2** : capacités et carte, vue TIME, import par IA, C1/C2 et dossier complet, transcription, jurisprudence (réalisé : bilan dans `docs/epics/LOT2-BILAN.md`).
- **Lot 3** : MCP, LeanIX, Confluence/OneDrive, thèmes client, traduction anglaise. Premier epic engagé, **L3-E01 Assistant IA** : un chat ancré en bas de l'application, qui s'appuie sur le LLM (questions sur les données et sur l'appli par des outils de lecture, fichiers déposés, création de n'importe quel objet par conversation avec synthèse puis confirmation humaine : le modèle n'écrit jamais), puis un premier serveur MCP en lecture seule sur les initiatives et les ADR qui réutilise le même registre d'outils (réalisé ; spec : `docs/epics/L3-E01.md`, branchement d'un client : `docs/mcp.md`).

## 6. Le marché

- Cible : ETI et groupes de 2 à 3 Md€ qui ne peuvent pas mettre 100 k€ dans LeanIX.
- Chez un client équipé de LeanIX (Kingfisher), l'outil est **complémentaire** : LeanIX garde le patrimoine (lu via son serveur MCP), Cadre apporte l'animation. Pitch : « vous avez payé LeanIX, Cadre le fait servir à décider ».
- Le marché se dirige vers la gouvernance assistée par IA (LeanIX, Ardoq, Gartner) ; la différence de Cadre est de partir de la décision, pas du référentiel.
- Modèle économique à privilégier au départ : **mission outillée** (forfait de mise en place, TJM plus élevé), puis forfait + licence ; le SaaS pur est un autre métier.
- **Propriété intellectuelle** : construire l'outil sur ton temps et tes outils, avec des données fictives ; ne jamais utiliser l'environnement ou les licences d'un client (Copilot compris).

## 7. Le budget de construction

- Estimation du MVP : 15 000 à 25 000 lignes ; environ 0,6 à 1 million de jetons en sortie et 20 à 50 millions en entrée (en grande partie en cache). Ordre de grandeur, à mesurer après le premier epic.
- Avec Claude Max (100 $/mois) : faisable en **4 à 8 semaines** sur temps libre ; le plafond hebdomadaire sera la contrainte. Les crédits API inclus servent à tester l'IA embarquée.
- GitHub Copilot est désormais facturé à l'usage (crédits) : utile pour la complétion dans l'IDE, moins prévisible pour un gros chantier en mode agent.
- Microsoft 365 Copilot ne convient pas pour coder un projet de cette taille.

## 8. Bonnes pratiques de construction agentique

1. **Cadrer avant de coder** : spec, schémas YAML, maquettes et conventions évitent l'essentiel des allers-retours, donc des jetons.
2. **Le domaine d'abord, en séquence** : types, liens et règles de cohérence forment le contrat commun ; tout le reste en dépend.
3. **Paralléliser seulement ce qui est découplé** : adaptateurs puis écrans, en worktrees, 2 ou 3 agents au plus ; le parallélisme raccourcit le calendrier mais consomme le quota plus vite.
4. **Adapter la chaîne au risque** : pipeline complet pour le domaine et la sécurité ; maquette + schéma comme LLD pour les écrans.
5. **Une source de vérité par type** (zod), ID typés, codes neutres, dates en texte : le compilateur fait une partie de l'audit.
6. **Tests tôt**, adaptateurs en mémoire : ils évitent les longues sessions de débogage, les plus coûteuses.
7. **Sessions courtes**, une feature à la fois, rapports d'agents concis.
8. **Modèle puissant pour le domaine et les LLD**, modèle standard pour le reste.
9. **L'audit bloque la fusion** : vérifications automatiques, conformité au LLD, sécurité.
10. **Mesurer, puis extrapoler** : consommation réelle après l'epic E02, puis ajuster parallélisme et modèle.
