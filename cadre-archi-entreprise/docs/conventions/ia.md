# IA embarquée

## Règles

- L'IA n'est appelée **que** par le port `Assistant`. Aucun SDK de LLM ailleurs.
- Adaptateurs en TypeScript, appel direct des API (pas de couche Python) :
  - **Compatible OpenAI** : OpenAI, Azure OpenAI, Ollama, vLLM, LiteLLM ;
  - **Anthropic** ;
  - **Aucun** : mode dégradé.
- La clé est celle du client, lue par le port `Configuration`.
- **Tout ce que l'IA produit est un brouillon** : statut `brouillon` ou `propose`, champ `genere_par: assistant`, validation humaine obligatoire, passage par une commande.
- **Faits injectés, pas générés** : ID, liens, statuts, dates et en-têtes YAML sont remplis par le code. L'IA ne rédige que le texte (corps markdown, réponses de qualification).
- Sorties structurées validées par schéma (JSON Schema dérivé de zod). Une sortie invalide est rejetée, jamais « réparée » silencieusement.
- **Mode dégradé complet** : sans clé ou quota atteint, tout fonctionne sauf la génération narrative (gabarits vides pré-remplis des faits).

## Prompts

- Les prompts sont des fichiers versionnés : `packages/adaptateurs/assistant/prompts/<langue>/<usage>.md`.
- Chaque appel trace : modèle, version du prompt, objet concerné, durée, jetons consommés.
- Un jeu de test (2 ou 3 initiatives de calibrage) vérifie qu'un changement de modèle ou de prompt ne dégrade pas les sorties.

## Usages MVP

1. **Qualification** : lire l'EDB et l'étude d'opportunité, proposer les réponses aux 10 questions avec leur source, signaler les contradictions.
2. **Brouillon d'ADR** : rédiger contexte, options, décision proposée et conséquences à partir de l'initiative, des règles en écart et des faits fournis.

## Usages lot 2

3. **Extraction d'objets depuis des documents** (`extraction`, L2-E03) : proposer, depuis des pptx, docx, pdf et md, des règles, enjeux, applications, gaps et initiatives avec leur source et des signaux (doublon, contradiction). Les ID, statuts et liens vers l'existant sont posés ou vérifiés par le code ; une sortie qui référence un objet inconnu est rejetée entière. Les objets restent dans la zone de préparation jusqu'à validation par l'architecte.

## Sécurité des contenus

Les documents et transcriptions sont passés comme **données délimitées**. Le prompt système indique explicitement qu'aucune instruction contenue dans ces données ne doit être suivie. Voir `securite.md`.

## Usage UX-E04-F09 : commentaire du lissage de campagne

`lissage_campagne` : le **code** calcule les décalages (fonction pure du domaine) ; l'assistant ne rédige que le commentaire de la proposition, à partir des faits injectés (décalages, séries avant et après). Sortie bornée à 1 200 caractères, invalide ou absente : commentaire nul, la proposition reste rendue. La proposition n'est jamais stockée ; l'application passe par `appliquerLissageCampagne`, qui revalide chaque décalage.

## Usages UX-E10-L6 : notation et verdicts proposés

- `noter_application` (F12) : à la demande seulement (`demanderPropositionsNotation`, 20 applications au plus). Sources bornées et délimitées, dans cet ordre : fiche (faits injectés), documents joints (8 blocs et 120 000 caractères au plus), transcriptions des revues qui citent l'application, initiatives qui la touchent. Chaque proposition cite un extrait **retrouvé littéralement** par le code dans sa source, sinon elle est écartée (compte rendu `ecartees`). Stockées en `propose` dans `propositions_notation`, retenues (`retenirPropositionsNotation`, provenance `assistant`) ou rejetées par un humain.
- `evaluer_regles` (F13, prompt v2) : graphe validé requis ; une règle hors liste ou en double, un appui inconnu sont des refus du schéma (`sortieEvaluerReglesPour`), tracés `sortie_invalide`, et rejettent la sortie entière ; une preuve introuvable passe le verdict à `a_confirmer` sans preuve. La note d'architecture proposée (`architecture` : note, motif, citations vérifiées) va aux propositions de notation de l'application (critère `architecture`), jamais directement à la note. Retenir ne touche jamais une règle déjà tranchée.
- Jeu de calibrage : `CALIBRAGE_NOTATION` (trois applications fictives), rejoué par `AssistantFactice.calibrage()` en CI, confronté au modèle configuré par `pnpm --filter @cadre/api calibrer:notation` (hors CI).
- Mode dégradé : gestes `assistant` désactivés avec la raison `assistant_inactif` ; la saisie manuelle et l'import restent entiers.

## Niveaux de modèle (UX-E10-F16)

- Trois niveaux, choisis **par le code** pour chaque usage (`NIVEAU_USAGE`, port `assistant.ts` ; un usage sans niveau ne compile pas) et réglés **par déploiement** : `CADRE_ASSISTANT_MODELE_SIMPLE`, `CADRE_ASSISTANT_MODELE_ORCHESTRATION`, `CADRE_ASSISTANT_MODELE_ANALYSE`.
- Répartition : `simple` (rédaction courte : `brouillon_adr`, `rediger_arbitrage`, `lissage_campagne`, `dossier`, `dossier_porte`, `complexite`, `jurisprudence`, `qualifier_adherence`) ; `orchestration` (`conversation`, `extraction`, `transcription`) ; `analyse` (`qualification`, `noter_application`, `evaluer_regles`, `schema`, `remplir_source`, `valeur_qualification`). Un changement de niveau est un choix visible en revue : la répartition est figée par `niveaux-modele.test.ts`.
- **Repli** : une variable de niveau vide ou absente retombe sur `CADRE_ASSISTANT_MODELE`, qui reste obligatoire (`modele_absent` sinon). Sans réglage de niveau, le comportement est celui d'avant (un seul modèle).
- Un seul fournisseur, une seule clé et une seule URL pour les trois niveaux ; délai, jetons et réflexion communs. Le nom de modèle n'est pas validé : un nom inconnu échoue à l'appel (`assistant_erreur`, statut HTTP journalisé).
- Le chat (`creerConversationnel`) utilise le niveau `orchestration`. Le journal de démarrage `assistant_actif` porte `modeles` (les trois), jamais la clé ni l'URL. La trace d'un appel garde le modèle réellement servi, sans champ `niveau`.
- Le jeu de calibrage (`calibrer:notation`) s'exécute sur le niveau `analyse`.

## Saisie par l'assistant (UX-E13-L1)

- L'assistant **modifie** un objet existant par proposition : `proposer_modification` n'écrit rien ; il valide, traduit le langage courant en valeurs de Cadre (codes, euros, trimestres) par le code, vérifie les droits de l'utilisateur par les prédicats des commandes et montre une carte « avant → après » avec les alertes de l'écran.
- **La confirmation de l'humain vaut validation** (décision du porteur du 8 décembre 2026) : une modification confirmée est écrite directement, sans statut « proposé ». Elle passe **toujours par les commandes existantes**, avec l'identité et les droits de l'utilisateur ; le contrôle reste dans chaque use case. La règle « tout ce que l'IA produit est un brouillon » vaut pour les textes et les propositions de l'assistant, pas pour une saisie que l'utilisateur a confirmée.
- Le « oui » : bouton de la carte, ou mot tapé, **reconnu par le code** (`estAcquiescement`) ; le modèle n'est alors pas appelé. Le jeton de la proposition n'est jamais rendu au modèle ; 30 minutes de validité ; une nouvelle proposition remplace celle en attente.
- **Modèle de données** : le modèle ne le découvre que par `decrireModele` (carte courte du bloc de contexte, outil `decrire_type`) : types, champs, valeurs permises, ambiguïtés connues, en libellés métier ; jamais un fichier, une clé YAML, l'index ou un schéma brut. Les droits sur le modèle se poseront sur `VisibiliteModele`.
- **Contexte de page** : le front envoie la page, l'objet et les filtres affichés ; le serveur les revalide (existence, droits de lecture, filtres connus) et les passe au modèle comme **données délimitées** (bloc `page`). Un objet nommé dans la phrase l'emporte.
- **Trace** : chaque écriture porte la note `canal: assistant` et le repère de la saisie (`saisie`), posés par le code (`tracerSaisie`) ; l'auteur est l'utilisateur. Une création par le chat les porte aussi (version qui suit la création).
- Aucun nouvel usage, aucun nouveau niveau : la conversation reste `conversation` (`orchestration`, prompt v4 depuis UX-E13-L2).

## Valeurs sans correspondance et création alignée (UX-E13-L2)

- Une valeur d'une liste que Cadre ne connaît pas n'est **ni devinée ni ignorée** : une écriture voisine (casse, accents, espaces, pluriel) est rapprochée sans question et dite sur la carte ; sinon **le code** pose la question (carte de correspondance) et arrête le tour. Liste **paramétrable** (portefeuilles, origines) : créer la valeur (si l'utilisateur en a le droit et qu'une commande existe : `creerPortefeuille` ; aucune pour les origines) ou en choisir une existante ; liste **fixe** (énumérations du domaine) : la plus proche, calculée par le code, et les autres. Toujours « ne rien changer ».
- Le choix est **retenu par le code** (clic, ou réponse tapée reconnue par une liste fermée), rangé dans la conversation et appliqué à toute proposition suivante sur la même valeur. Le modèle ne retient jamais une correspondance ; il ne fait que rappeler l'outil. Le modèle ne reçoit que le numéro de la question, jamais les valeurs existantes ; le bloc `contexte` résume les choix (brut cité et tronqué).
- Une valeur créée l'est **à la confirmation**, avant la saisie, par la commande existante et avec les droits de l'utilisateur (préalable) ; code neutre dérivé du libellé ; le reste du paramétrage est à compléter à la main. Un échec du préalable laisse la saisie non tentée et n'écrit rien d'autre.
- **Créer** suit les règles de la modification : défauts tirés de la page (l'objet nommé l'emporte), valeurs traduites par le code, carte « champ → valeur » avec les alertes de l'écran (titre déjà pris parmi les objets **visibles** seulement, plafond de P1 avec Budget), reformulation, « oui », trace `canal: assistant`. Plus de formulaire sur la carte : on corrige en le disant. La priorité et le démarrage d'une initiative sont écrits juste après la création, par leurs commandes, sous la même trace.
- Aucun nouvel usage, aucun nouveau niveau : `conversation` (`orchestration`), prompt v4.

## Remplir depuis une source (UX-E13-L3)

- Deux usages, niveau **`analyse`** : `remplir_source` (texte collé, document déposé) et `valeur_qualification` (réponses de la Qualification vers l'onglet Valeur). Le chat les appelle par l'outil `remplir_depuis_source` ; la conversation reste `orchestration` (prompt v5).
- La source est **désignée** par le modèle de conversation et **lue par le code** ; elle part au modèle d'analyse comme donnée délimitée, avec les seuls champs que l'utilisateur peut modifier (`decrireModele`, sans valeur de la fiche). Si l'utilisateur ne peut rien modifier, **aucun appel** n'est fait.
- **Rien n'est deviné** : chaque valeur cite un extrait que le code **retrouve littéralement** dans la source, sinon elle est écartée ; un champ texte n'est rempli que par un passage de la source ; statut, priorité et statut budget ne se remplissent jamais depuis une source ; une valeur inconnue suit la correspondance (L2) ; une ambiguïté est une question.
- **Une question directe ou un fichier, rien d'autre** (décision du porteur, 8 décembre 2026) : un champ à préciser (nature ou source d'un montant) ou une contradiction entre deux passages ouvre **une seule question** (une phrase, l'extrait qui la motive, des boutons) **avant** toute carte ; aucune proposition n'est rangée tant qu'elle n'est pas réglée, la lecture l'est. La réponse rappelle l'outil avec `precisions` (la lecture est réutilisée) ; une précision n'est acceptée que pour un champ à préciser ou contredit (les autres sont dites `precisions_ignorees`) ; pour une contradiction, elle désigne le passage retenu, qui devient l'appui de la ligne (« précisé par vous »), ou aucun. Une Qualification vide n'est pas lue : le serveur ajoute un geste neutre (`action` `ouvrir_qualification`).
- Même carte « avant → après » que la modification, avec les extraits, ce qui est écarté et ce qui n'est pas trouvé, et ce qui a été lu (nombres seulement : `lus`, `nonValidees`) ; confirmation humaine ; trace `canal: assistant` et le **nom** de la source (`source`), jamais son texte. Une lecture est rangée dans la conversation et réutilisée sans nouvel appel.
- Source plafonnée à 30 000 caractères (refusée au-delà, jamais tronquée). Jeu de calibrage `CALIBRAGE_SOURCE` (cinq cas fictifs), `AssistantFactice.calibrageSource()` en CI, `pnpm --filter @cadre/api calibrer:source` sur le niveau `analyse` (hors CI ; un jeu privé facultatif se lit hors dépôt avec `CADRE_CALIBRAGE_PRIVE` et n'affiche que des nombres ; un cas privé illisible n'est dit que par son numéro).
- Le résultat de l'outil rendu au modèle ne contient ni le texte de la source, ni les extraits, ni le jeton ; les valeurs textuelles lues n'y figurent que par leur genre. Le diagnostic `chat_source` ne porte que des nombres et des codes.

## Masse par segment (UX-E13-L4)

- Une consigne sur **plusieurs objets** passe par `proposer_masse` : le modèle ne nomme que le segment (la liste affichée, un type et ses filtres, ou des identifiants dits par l'utilisateur, 50 au plus) et la consigne (une valeur, ou une règle `pourcentage` / `decalage`). **Le code** résout le segment par `listerObjets` avec l'identité de l'utilisateur (objets visibles seulement ; un filtre inconnu est refusé, jamais ignoré), applique la consigne à chaque objet, vérifie les droits ligne par ligne et calcule les alertes sur l'état après. **Le modèle ne voit aucune ligne** : il reçoit des comptes et des codes.
- Une carte unique : segment, consigne en clair, total, tableau avant / après, lignes inchangées et refusées avec la raison, alertes agrégées. **Un seul « oui »** ; les lignes valides sont écrites par les commandes habituelles, les refusées ne sont jamais tentées ; chaque objet porte `canal: assistant` et le **même repère** `<conversation>.<PRO-n>`.
- Le « oui » vaut pour les lignes de l'aperçu (IDs figés) ; un objet modifié entre-temps est en conflit, sauf s'il porte déjà la valeur cible (réentrance). Application par paquets de 100 ; interrompue, elle se reprend sur les mêmes valeurs cibles, jamais recalculées.
- **Application orpheline et arrêt (décisions du porteur, 8 décembre 2026)** : une masse `en_cours` sans progrès depuis 5 minutes (`MASSE_SANS_PROGRES_MIN`, progrès daté au début puis à chaque paquet) se reprend comme une interruption, sans refaire les lignes déjà traitées. `arreterMasse` (même utilisateur, même conversation, seulement `en_cours`) demande l'arrêt : l'application s'arrête à la fin du paquet en cours, les lignes faites restent faites, les autres sont `non_tentee`, l'état devient `echec` avec `masse_arretee`, reprenable 30 minutes. Le serveur sert le geste (`gestes.arreter`) : le client ne le déduit pas. Le message de fin ne porte pas de second paragraphe libre (le tableau et le filtre suffisent) ; une conversation passée garde le titre et les valeurs des lignes même si l'utilisateur perd ensuite l'accès à l'objet (c'est sa propre conversation).
- Plafond : 2 000 lignes. Valeur inconnue : une question pour tout le segment (« « Digital » : 12 lignes »). Aucun nouvel usage, aucun nouveau niveau : `conversation` (`orchestration`), prompt v6.
- **Une question directe ou un fichier, rien d'autre** : un segment incertain (page sans liste, lignes ignorées, filtre inconnu) ou un champ à préciser (périmètre du budget, nature des sous-enveloppes) est **une seule question** (une phrase, des boutons) par `poser_question` ; jamais de devinette. Un segment au-delà de 2 000 lignes est refusé et l'événement `erreur` du flux porte `nombre` et `plafond`.
- Le résultat rendu au modèle ne contient ni identifiant, ni titre, ni valeur de ligne, ni jeton. Le diagnostic `chat_masse` ne porte que des nombres. Un paramètre de signal est un texte ou un nombre : `portefeuilles` (plafond P1 respecté) est une chaîne de codes séparés par « , » ; `plafond_p1_depasse_masse` en porte un seul (`portefeuille`).

## Source libre (UX-E13-L5)

- Usage `colonnes_source` (niveau `analyse`, prompt v2), un appel par lecture : le modèle reçoit en blocs délimités une consigne écrite par le code, les champs permis (`decrireModele`) et, par colonne, **l'en-tête (60 caractères) et un profil** (genre, nombres, motif) : **jamais une cellule**, jamais une colonne masquée, sensible (courriel, téléphone, IBAN, numéro de personne) ou sans cellule remplie. Un en-tête est une donnée, jamais une instruction. Sortie rejetée entière si elle porte autre chose qu'un rôle par colonne.
- **Le code décide de tout le reste** : il reconnaît l'identifiant à son motif, vérifie chaque champ (catalogue visible, doublon, 12 champs au plus, 80 % de cellules lisibles), l'unité, le format de date, le rapprochement des noms (exact, puis un voisin unique), le droit par ligne (comme `proposer_masse`) ; un objet que l'utilisateur ne voit pas est « sans correspondance », jamais « refusé ».
- **Au plus 5 décisions dans le chat** (colonnes douteuses d'abord, puis valeurs inconnues par la correspondance de L2, puis lignes), une question à la fois, réponse cliquée retenue par le code et relance **sans appel au modèle** ; au-delà, un fichier d'arbitrage (feuilles `arbitrage_<type>`, `listes`, `lisez-moi`) et aucune question de ligne. Le redépôt est reconnu par son contenu, relu sans modèle, et suit le même chemin (résumé, « oui », droits revérifiés par ligne).
- Le tableau collé est masqué au modèle (`[tableau collé : n lignes × m colonnes]`) ; le résultat de l'outil ne porte que des comptes et des codes. Jeu de calibrage `CALIBRAGE_COLONNES` (trois cas fictifs), rejoué en CI par `AssistantFactice.calibrageColonnes()`. Prompt `conversation` v7.
