# Spec d'epic — MVP-E10 · Sorties pptx

**Branche d'epic** : `epic/MVP-E10-sorties-pptx` (depuis `develop-cadre`)

**Objectif** : produire en pptx, à partir de gabarits et **sans IA**, le pack d'une revue (ordre du jour + une slide par ADR) et la slide de décision d'un ADR. Le service Python de rendu ne connaît ni le référentiel ni les rôles : il reçoit un JSON de faits déjà rassemblés par l'API et rend un fichier.
**Chaîne** : F01 LLD court (cette spec) → dev-back → audit ; F02 et F03 : dev-back → audit. Un seul lot (les deux sorties partagent le port, le constructeur de slide d'ADR et le dépôt en pièce jointe) ; audit en fin de lot.

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | `lot/MVP-E10-L1` | F01 Port RenduDocuments et service Python · F02 Pack de revue · F03 Slide de décision | Le pack réutilise la slide d'ADR de F03 ; même port, même dépôt en pièce jointe |

## Décisions techniques

| Sujet | Choix |
| --- | --- |
| Port | `RenduDocuments` (`application/src/ports/rendu-documents.ts`) : `slideDecision(donnees)` et `packRevue(donnees)` → `Result<Uint8Array, ErreurRendu>`. Erreurs : `rendu_indisponible` (réseau, délai, service absent), `rendu_refuse` (entrée refusée ou erreur du service). Les données sont des types TS **sans objet du domaine** : textes, libellés en codes neutres, dates `AAAA-MM-JJ` |
| Service | `services/rendu-python` (FastAPI, `python-pptx`). `POST /rendu/slide-decision` et `POST /rendu/pack-revue`, corps JSON validé par pydantic (`extra=forbid`, longueurs et nombres bornés), réponse `application/vnd.openxmlformats-officedocument.presentationml.presentation`. Réseau interne seulement, aucun accès au référentiel, aucune écriture disque |
| Gabarits | `rendu/gabarits/<langue>/<client>/gabarit.pptx`, repli sur `<langue>/defaut/`, puis sur un gabarit **embarqué** (16:9, palette neutre). `langue` et `client` : `^[a-z0-9_-]{1,32}$` (aucun chemin libre). Le gabarit fournit sa mise en page « titre seul » (par son nom `Cadre titre seul`, à défaut la mise en page n° 5) : la charte du client est dans le pptx, le code ne pose que des zones de texte |
| Libellés | Les codes neutres (`propose`, `design_authority`…) sont traduits **dans le service**, par langue (`rendu/libelles/<langue>.py`) ; seul `fr` au MVP. Un code inconnu est affiché tel quel |
| Contenu d'une slide d'ADR | Bandeau (ID, statut, décideur, initiative), quatre blocs **Contexte · Options · Décision proposée · Conséquences** (sections `## …` du corps de l'ADR), pied « Règles en écart » (ID et titre). Un texte trop long est coupé avec « … » (limite par bloc) ; le markdown est réduit en texte et puces |
| Pack de revue | Slide de titre (instance, date, durée, membres), slide d'ordre du jour (rang, sujet, type, durée, porteur/décideur, état), puis une slide par ADR inscrit dans l'ordre. Les initiatives inscrites figurent à l'ordre du jour, sans slide propre |
| Commandes | `GenererPackRevue { revue }` et `GenererSlideDecision { adr }` (architecte). Le **use case rassemble les faits** (ordre du jour = ADR portant `inscrit_a` vers la revue, et initiatives `traite`, triés par `ordre` ; règles en écart = liens `evaluee_sur` à `ecart` de l'initiative liée), appelle le port, puis **joint le fichier** à l'objet (revue ou ADR) comme pièce jointe `pptx` et retourne la `PieceJointe`. Téléchargement par la route existante des pièces jointes |
| Régénération | Une pièce jointe de même nom (`pack-<REV>.pptx`, `decision-<ADR>.pptx`) est **remplacée** (ancien fichier supprimé après écriture réussie) : un seul pack à jour par revue, une seule slide par ADR |
| Pas d'écriture si échec | Rendu indisponible ou refusé : aucune pièce jointe, erreur traduite (503 `rendu_indisponible`, 502 `rendu_refuse`). Pas de mode dégradé : la sortie sans IA est ou n'est pas produite |
| Adaptateur | `RenduDocumentsHttp` (`adaptateurs/rendu`) : `fetch` injecté, délai maximal (`AbortSignal.timeout`), URL lue par le port `Configuration` (`CADRE_RENDU_URL`, `CADRE_RENDU_DELAI_MS`, `CADRE_RENDU_LANGUE` = `fr`, `CADRE_RENDU_CLIENT` = `defaut`) ; taille de réponse bornée. Pas de nouvelle dépendance TS |
| Routes et écrans | `POST /commandes/genererPackRevue`, `POST /commandes/genererSlideDecision` ; action « Générer le pack de la séance » sur la fiche revue, « Générer la slide de décision » sur la fiche ADR ; le fichier apparaît dans les pièces jointes de la fiche |
| Rôles | Matrice `permissions.ts` : `genererPackRevue` et `genererSlideDecision` : architecte |
| Hors périmètre | Flash pptx, compte rendu pptx/Word, docx, C1/C2 (spec : `RenduDocuments`), envoi du pack aux membres (`packEnvoyeLe` reste inchangé), publication Confluence |

## Hypothèses à valider

1. **Pas de gabarit client réel** : le gabarit embarqué est neutre ; la charte se pose en déposant un `gabarit.pptx` (mise en page « Cadre titre seul ») dans le dossier du client. Le gabarit réel n'existe pas : le rendu n'a été éprouvé que sur le gabarit embarqué.
2. **Une langue** : `fr` seulement ; l'ajout d'une langue = un fichier de libellés et un dossier de gabarit.
3. **Texte coupé, pas de mise en page adaptative** : un ADR très long perd sa fin à l'écran de la slide ; le texte complet reste dans la fiche. Pas de slide de suite.
4. **Complétude** : la spec cite la complétude des dossiers dans la fiche séance ; le pack indique l'état de préparation de l'ADR (statut), pas un score.
5. **Pas de rendu en pdf ni de prévisualisation** : le fichier se télécharge.
6. **Taille** : la pièce jointe suit le plafond de `joindreDocument` (20 Mo par défaut) ; un pack de 50 ADR reste très en deçà.

## Critères de sortie de l'epic
- [x] `pnpm verifier` passe ; `pytest` du service passe et ouvre les pptx générés
- [x] Aucun appel au service hors du port `RenduDocuments`
- [x] Pack généré depuis la fiche séance et joint à la revue ; slide générée depuis la fiche ADR et jointe à l'ADR
- [x] Contexte, options, décision proposée, conséquences et règles en écart présents sur la slide
- [x] Service indisponible : erreur claire, aucune pièce jointe écrite ; `langue` et `client` ne permettent aucun chemin libre

## Bilan
- `pnpm verifier` : 1 081 tests, 0 violation dependency-cruiser ; pytest : 9 tests (ouvrent les pptx générés). Livré en un lot (L1) : port `RenduDocuments` + `RenduFactice`, adaptateur `RenduDocumentsHttp`, service Python (`/rendu/slide-decision`, `/rendu/pack-revue`, gabarit embarqué, libellés `fr`), commandes `GenererSlideDecision` et `GenererPackRevue`, deux routes, deux actions de fiche (ADR, revue), erreurs `rendu_indisponible` (503) et `rendu_refuse` (502).
- **Audit indépendant fait** : fusion possible après corrections, appliquées : l'adaptateur coupe aux bornes du service (titre 300, texte 20 000, listes 100, règles 50) au lieu de provoquer un 422 opaque ; blocs d'ADR bornés aussi en hauteur (8 lignes) et titre de slide repositionné en 24 pt ; redirections refusées ; plafond de taille contrôlé sur `content-length` avant lecture ; `CADRE_RENDU_URL` validée (http(s), sans identifiants) ; tests ajoutés (503/502 de route pour slide et pack, bornes, délai et non-fuite, pagination de l'ordre du jour, ADR sans initiative). Restent : rendu jamais vu en image (PowerPoint ou LibreOffice), plafond de 20 Mo non appliqué à la jointure, remplacement par nom écrasant un fichier déposé à la main, règles en écart coupées à 400 caractères, test de l'échec d'écriture après dépôt.
- **Dette / écarts assumés**
  1. Gabarit client réel absent (hypothèse 1) : rendu non éprouvé sur une charte ; le pptx n'a pas été ouvert dans PowerPoint ni rendu en image (seulement relu par python-pptx).
  2. Mise en page fixe : texte coupé à 700 caractères par bloc, 14 sujets par slide d'ordre du jour.
  3. Le pack et la slide n'ont pas de test de parcours Playwright ; l'action de revue est dans la liste d'actions de la fiche, pas dans l'onglet Séance.
  4. `packEnvoyeLe` non renseigné (l'envoi aux membres n'existe pas).
  5. Branche dérivée de `develop-cadre` : E09 (non fusionnée) touche aussi `routes.ts`, `composition.ts` et `permissions.ts` ; conflit de fusion trivial attendu.
