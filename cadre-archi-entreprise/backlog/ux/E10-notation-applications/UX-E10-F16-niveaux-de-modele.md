# UX-E10-F16 · Niveaux de modèle de l'assistant

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : port `Assistant` (ajout), adaptateur assistant, configuration de déploiement. Ni domaine, ni stockage, ni API, ni écran.  
**Sources** : demande du porteur du 7 décembre 2026  
**Dépend de** : F12, F13 (usages `noter_application`, `evaluer_regles`) ; UX-E11-L1 (collecte par le chat)  
**LLD** : `docs/lld/UX-E10-F16.md` · **Lot** : UX-E10-L8 · **État** : LLD écrit, à développer

## Contexte

Aujourd'hui, un seul réglage de déploiement, `CADRE_ASSISTANT_MODELE`, fixe le modèle de **tous** les usages de l'assistant (18 usages du port `Assistant` et le chat). Il vaut Haiku. Une demande simple et une analyse complexe partent donc sur le même modèle.

## Story

En tant que porteur, je veux que l'assistant utilise un modèle adapté à chaque cas d'usage (rapide pour une demande simple, plus capable pour orchestrer des chargements, le plus capable pour une analyse complexe), choisi par le code, pour payer le juste prix sans perdre en qualité là où elle compte.

## Règles de gestion

| RG | Règle |
| --- | --- |
| RG-NIV-01 | **Trois niveaux**, codes neutres : `simple` (demande simple, Haiku visé), `orchestration` (chargement et orchestration d'API : chat avec outils, collecte xlsx UX-E11, import de documents ; Sonnet visé), `analyse` (analyse complexe, type roadmap ; Opus visé). |
| RG-NIV-02 | **Le code choisit** : chaque usage a un niveau, fixé une fois dans une table du port (`NIVEAU_USAGE`). L'utilisateur ne choisit rien à l'appel. Un nouvel usage sans niveau ne compile pas. |
| RG-NIV-03 | **Un réglage par niveau** : `CADRE_ASSISTANT_MODELE_SIMPLE`, `CADRE_ASSISTANT_MODELE_ORCHESTRATION`, `CADRE_ASSISTANT_MODELE_ANALYSE`. **Vide ou absent : repli sur `CADRE_ASSISTANT_MODELE`** (le modèle actuel). Tant que rien n'est rempli, Haiku reste partout : aucun changement de comportement. |
| RG-NIV-04 | Le mode dégradé ne change pas : sans `CADRE_ASSISTANT_MODELE`, l'assistant est inactif (`modele_absent`), même si les trois réglages par niveau sont remplis (Q2). |
| RG-NIV-05 | **Toujours des brouillons** : le niveau ne change que le modèle appelé ; prompts, schémas de sortie, vérifications du code, statuts `brouillon` / `propose` et validation humaine sont inchangés (`ia.md`). |
| RG-NIV-06 | **Traçabilité** : la trace de chaque appel garde le modèle réellement servi (déjà le cas) ; le journal de démarrage `assistant_actif` dit le modèle de chaque niveau. Jamais la clé. |

## Répartition des usages (proposition, Q1)

| Niveau | Usages |
| --- | --- |
| `simple` | `brouillon_adr`, `rediger_arbitrage`, `rediger_priorisation`, `rediger_lissage`, `lissage_campagne`, `dossier`, `dossier_porte`, `complexite`, `jurisprudence`, `qualifier_adherence` |
| `orchestration` | `conversation` (chat et ses outils, dont la collecte xlsx UX-E11), `extraction` (import de documents), `transcription` |
| `analyse` | `qualification`, `noter_application`, `evaluer_regles`, `proposer_classement`, `schema` |

## Critères d'acceptation

- [ ] `NIVEAUX_MODELE` et `NIVEAU_USAGE` exportés par le port ; chaque usage a exactement un niveau (vérifié par le type et par un test qui fige la répartition)
- [ ] Les deux fournisseurs (Anthropic, compatible OpenAI), pour le port `Assistant` comme pour le chat, envoient le modèle du niveau de l'usage
- [ ] Réglage de niveau vide ou absent : le modèle de `CADRE_ASSISTANT_MODELE` est envoyé (test par niveau)
- [ ] Sans `CADRE_ASSISTANT_MODELE` : mode dégradé, comme aujourd'hui
- [ ] `assistant_actif` journalise `modeles: { simple, orchestration, analyse }`, sans clé
- [ ] `.env.exemple`, `docker-compose.yml` et `ia.md` à jour
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent

## Impacts modèle et stockage

Aucun : ni schéma d'objet, ni fichier, ni migration, ni sortie d'API. Seul le port `Assistant` gagne deux constantes (ajout, sans changer `DemandeAssistant`).

## Écran

**Aucun écran de réglage du modèle n'existe** : le modèle, comme le fournisseur et la clé, est un réglage de déploiement (variables d'environnement, port `Configuration`). Minimum proposé : trois variables d'environnement de plus, **sans écran ni maquette** (Q3). Un réglage dans l'outil (onglet du Paramétrage) demanderait une maquette validée par le porteur avant tout développement.

## Questions ouvertes (réponse par défaut)

1. **Répartition des usages** : celle du tableau ci-dessus. Points sensibles : `noter_application` en `analyse` (jusqu'à 20 applications par demande, coût Opus ; repli possible en `orchestration`), `schema` en `analyse` plutôt que `simple`, `conversation` entière en `orchestration` (le chat ne sait pas d'avance si l'échange sera simple ; repli possible en `simple`).
2. **`CADRE_ASSISTANT_MODELE` reste obligatoire** : il est le repli commun et la condition d'activation ; pas d'activation par les seuls réglages de niveau.
3. **Pas d'écran** : réglage de déploiement seulement, comme la clé.
4. **Délai, jetons, réflexion communs** aux trois niveaux (`CADRE_ASSISTANT_DELAI_MS`, `_MAX_JETONS`, `_REFLEXION`) ; pas de réglage par niveau tant qu'un besoin n'est pas constaté. À surveiller : un modèle `analyse` plus lent doit tenir dans le délai (240 s par défaut, inférieur au délai des commandes du BFF).
5. **Un seul fournisseur** pour les trois niveaux (pas Anthropic pour l'un et OpenAI pour l'autre).
6. **Pas de champ `niveau` dans la trace d'appel** : le modèle servi suffit.
7. **Calibrage** : `calibrer:notation` utilise le modèle du niveau `analyse` ; à rejouer quand ce réglage est rempli.
