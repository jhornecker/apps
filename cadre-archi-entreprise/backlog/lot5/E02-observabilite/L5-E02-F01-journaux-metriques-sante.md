# L5-E02-F01 · Journaux, métriques, page de santé

**Epic** : L5-E02 · Observabilité  
**Lot** : Lot 5 · Capacité et observabilité  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : oui  
**Dépend de** : MVP  
**Référence spec** : `docs/spec-roadmap.md` › Fonctions transverses › Observabilité  
**Maquette** : —

## Story

En tant qu'administrateur, je veux des journaux structurés, des métriques et une page de santé.

## Critères d'acceptation

- [x] Journaux structurés, erreurs, temps de réponse
- [x] Appels LLM (jetons, durée, modèle), durée des générations pptx, durée de reconstruction de l'index
- [x] Page de santé réservée à l'administrateur

## Règles métier

Source : `docs/spec-roadmap.md` › Fonctions transverses › Observabilité (« journaux structurés, erreurs, temps de réponse, appels LLM (jetons, durée, modèle), durée des générations pptx, durée de reconstruction de l'index ; page de santé pour l'administrateur », lot 5, cœur). La spec ne donne ni maquette ni seuil : les règles ci-dessous précisent le minimum nécessaire ; les choix sont listés en « Hypothèses ».

| ID | Règle | Source |
| --- | --- | --- |
| RG-OBS-01 | Les journaux sont **structurés** : une ligne JSON par événement (instant, niveau, événement, champs plats). Aucun secret, jeton, cookie, contenu de document, de prompt ou de réponse, aucun nom ni courriel ne figure dans une ligne ; un champ de nom sensible ou de forme sensible (jeton, courriel) est masqué avant écriture. | Fonctions transverses › Observabilité ; `securite.md` › Secrets, IA et données |
| RG-OBS-02 | Chaque requête de l'API (hors sonde `/sante`) laisse une mesure : méthode, **route normalisée** (`/objets/:id`, jamais l'URL réelle), statut, durée. Une erreur serveur (5xx) laisse en plus une erreur de code neutre, jamais le message d'une exception. | Fonctions transverses › Observabilité (erreurs, temps de réponse) |
| RG-OBS-03 | Chaque appel à l'assistant laisse une mesure : usage, modèle, jetons en entrée et en sortie, durée, issue. Le contenu n'est jamais mesuré. | idem (appels LLM) ; `ia.md` |
| RG-OBS-04 | Chaque génération de document par le service de rendu laisse une mesure : type de document (diapositive, dossier pptx ou docx, dossier de porte, note d'arbitrage, roadmap, pack de revue, schéma), issue, durée. | idem (génération pptx) |
| RG-OBS-05 | Chaque reconstruction de l'index (démarrage, `Reindexer`) laisse une mesure : nombre d'objets, durée, issue. | idem (reconstruction de l'index) |
| RG-OBS-06 | La **page de santé** est réservée à l'administrateur (le projet n'a pas de rôle distinct : c'est l'architecte, comme RG-TRV-02). Le contrôle est dans le use case. Tout autre rôle reçoit `non_autorise`, journalisé. | idem (page de santé pour l'administrateur) ; `securite.md` › Autorisations |
| RG-OBS-07 | Tout chiffre de la page est **calculé par du code**, déterministe et testé (comptes, moyenne, médiane, 95e centile par rang le plus proche, maximum), à partir des seules mesures conservées. Aucune IA. | Mise en œuvre : « tout chiffre affiché est calculé par du code » |
| RG-OBS-08 | **Rien ne bloque** : un écart (requêtes lentes, erreurs serveur, appels IA ou rendus en échec, index lent ou en échec) lève une **alerte** nommée, avec sa valeur et son seuil ; l'outil continue de fonctionner. Le statut global est `ok`, `degrade` (au moins un avertissement) ou `critique`. | Mise en œuvre : « rien ne bloque une saisie, tout écart lève une alerte » |
| RG-OBS-09 | Une **extension inactive ne laisse aucune trace** dans la page : les routes et usages de l'assistant d'une extension inactive sont écartés des mesures avant tout calcul (comptes compris). | Mise en œuvre : « une extension inactive ne laisse aucune trace à l'écran » |
| RG-OBS-10 | Un assistant non configuré est un **mode dégradé normal**, pas une panne : la page le dit (« assistant inactif »), sans alerte. | `ia.md` (mode dégradé sans IA) |
| RG-OBS-11 | Les mesures vivent **dans le processus** (mémoire bornée, anneaux par type de mesure) : elles repartent de zéro au redémarrage et la page l'indique (« depuis le démarrage », plafond atteint). Rien n'est écrit dans le référentiel. | ADR projet « Observabilité » |

## Critères d'acceptation

- [x] Étant donné une requête traitée par l'API, quand elle se termine, alors une ligne JSON (instant, niveau, route normalisée, statut, durée) est écrite et la mesure compte dans la page de santé ; l'URL réelle, les en-têtes et le corps n'y figurent pas.
- [x] Étant donné une erreur serveur, quand la réponse part, alors le client reçoit `erreur_interne` sans détail, la mesure d'erreur porte un code neutre et l'alerte « erreurs serveur » s'allume au-delà du seuil.
- [x] Étant donné des appels à l'assistant (réussis, en échec, en quota), quand l'administrateur ouvre la page, alors il voit le nombre d'appels, d'échecs, les jetons en entrée et en sortie, la durée (moyenne, médiane, 95e centile) et le détail par modèle.
- [x] Étant donné des générations pptx et docx, quand l'administrateur ouvre la page, alors il voit leur nombre, leurs échecs et leurs durées par type de document.
- [x] Étant donné une reconstruction de l'index (démarrage ou `Reindexer`), quand l'administrateur ouvre la page, alors il voit la date, le nombre d'objets et la durée de la dernière reconstruction.
- [x] Étant donné un utilisateur autre que l'architecte, quand il appelle la lecture de santé, alors il reçoit `non_autorise` (403), le refus est journalisé, et le menu ne propose pas la rubrique.
- [x] Étant donné l'extension Capacité inactive, quand des requêtes de capacité ont été émises, alors aucune route, aucun usage ni aucun compte de capacité n'apparaît dans la page.
- [x] Étant donné une valeur secrète glissée dans un champ de journal (jeton, courriel, en-tête `authorization`), quand la ligne est écrite, alors elle est masquée.
- [x] Étant donné un écart (p95 au-delà du seuil, taux d'erreurs, rendu en échec, index lent), quand la page se charge, alors une alerte nommée apparaît et le statut global passe à `degrade` ou `critique` ; rien n'est bloqué.
- [x] Étant donné l'assistant non configuré, quand la page se charge, alors elle indique « assistant inactif » sans alerte.

## Cas limites

- **Aucune mesure** (démarrage récent, fenêtre vide) : les durées valent 0 avec n = 0, aucune division par zéro, états vides lisibles.
- **Anneau plein** : les plus anciennes mesures sont écartées ; si la fenêtre demandée remonte avant la plus ancienne mesure conservée, une alerte d'information « fenêtre tronquée » le dit.
- **Route inconnue** (404, scan) : la route est notée `inconnue`, jamais l'URL (cardinalité bornée, aucune saisie libre dans les mesures).
- **Échec de la reconstruction de l'index** : mesure en échec puis l'exception remonte comme avant ; alerte critique.
- **Échec d'un décorateur de mesure** : la mesure ne doit jamais faire échouer l'opération mesurée (`enregistrer` n'écrit rien d'exceptionnel ; une exception du journal est avalée).
- **Fenêtre invalide** (`fenetre` hors 15, 60, 1 440 minutes) : erreur de validation.
- **Mesures non configurées** (tests, composition partielle) : le use case répond une vue vide avec `mesuresActives: false`.
- **Appels IA `indisponible`** (assistant non configuré) : comptés à part, jamais comme échecs.
- **Modèle absent** (échec avant réponse) : regroupé sous « modèle inconnu ».
- **Sonde `/sante`** : exclue des mesures et des journaux de requêtes (appelée toutes les 30 s par Docker).

## Dépendances

MVP-E05 (use cases et API), MVP-E09 (assistant et traces), MVP-E10 (rendu), MVP-E03 (index), MVP-E07 (front). Aucune dépendance vers une autre feature de l'epic L5-E02 (une seule feature).

## Questions ouvertes

Toutes tranchées par hypothèse (voir `docs/epics/L5-E02.md`, « Hypothèses »), à confirmer par le métier :
1. Seuils d'alerte (p95 > 2 s, 5xx > 5 % / 20 %, IA en échec > 25 %, reconstruction > 30 s) : la spec n'en donne aucun.
2. Rétention : la spec ne dit pas combien de temps garder les mesures ; hypothèse : mémoire du processus, depuis le démarrage.
3. Export Prometheus / OpenTelemetry (« métriques » au sens d'un outil de supervision) : non demandé par la spec ; reporté.
4. Rôle « administrateur » : hypothèse identique à RG-TRV-02 (l'architecte).

## Définition de terminé

- [x] LLD validé (`docs/lld/L5-E02-F01.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
