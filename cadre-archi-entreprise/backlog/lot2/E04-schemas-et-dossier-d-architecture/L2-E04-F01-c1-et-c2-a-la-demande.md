# L2-E04-F01 · C1 et C2 à la demande

**Epic** : L2-E04 · Schémas et dossier d'architecture  
**Lot** : Lot 2  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : aucune  
**Référence spec** : Applications › Fiche ; Initiatives › Schémas

## Story

En tant qu'architecte, je veux générer les schémas C1 et C2 d'une initiative en formes PowerPoint natives, stockés avec l'initiative et leur source.

## Critères d'acceptation

- [ ] Le LLM produit une structure JSON, le moteur Python dessine
- [ ] Source conservée, régénération possible

## Règles métier

_Raffinement (L2-E04, spec : Écrans › 3. Initiatives › onglet Schémas ; Applications › Fiche)._

1. Un schéma est généré **à la demande** pour une initiative, à un niveau : C1 (contexte) ou C2 (conteneurs). Rien n'est généré automatiquement.
2. L'assistant ne propose que la **structure** (éléments, relations) ; niveau, titre, origine, date et ID d'application sont posés ou vérifiés par le code (conventions/ia.md : faits injectés).
3. Le moteur Python **dessine** : formes PowerPoint natives (rectangles, connecteurs fléchés), modifiables dans PowerPoint ; il ne reçoit que la disposition calculée par le domaine.
4. Le pptx et la **source** (JSON dans un `.md`) sont joints à l'initiative ; un schéma par niveau, régénérer remplace.
5. La source se modifie ; **régénérer redessine sans IA**.
6. C1 : exactement un système étudié ; C2 : au moins un conteneur. Relations entre éléments existants, sans doublon ni boucle sur soi.
7. Sans assistant : squelette pré-rempli des faits (initiative, applications touchées), signalé dans l'écran (mode dégradé complet, conventions/ia.md).
8. La sortie du modèle est validée par zod et par les règles du domaine, jamais réparée ; une application inconnue invalide toute la sortie. Tout est un brouillon : l'origine est tracée dans la source (`assistant`, `faits`, `manuel`).

## Critères d'acceptation (Étant donné / Quand / Alors)

- Étant donné une initiative et un assistant actif, quand l'architecte génère le C1, alors un pptx de formes natives et sa source sont joints, l'aperçu s'affiche dans l'onglet Schémas et dans la carte « Contexte C1 » de la synthèse.
- Étant donné une réponse de l'assistant citant une application inconnue ou deux systèmes en C1, quand l'architecte génère, alors la demande est refusée (sortie invalide), rien n'est joint.
- Étant donné un schéma généré, quand l'architecte modifie la source puis redessine, alors le pptx est remplacé sans appel à l'assistant, avec l'origine `manuel`.
- Étant donné aucun assistant utilisable, quand l'architecte génère, alors un squelette pré-rempli des faits est dessiné et signalé comme tel.
- Étant donné un porteur, un décideur ou un lecteur, quand il tente de générer, alors l'accès est refusé et journalisé ; il peut lire et télécharger.

## Cas limites

Source modifiée hors application (illisible : refus sans écrasement) ; service de rendu absent (503, aucune pièce) ; `precision` de l'architecte traitée comme donnée délimitée ; clés ou textes piégés (`../`, caractères de contrôle) ; plus de 40 éléments ; relations croisées entre mêmes éléments ; segment qui traverserait une forme (point de passage) ; initiative sans application touchée.

## Dépendances

Aucune feature ; réutilise MVP (rendu pptx, pièces jointes, port `Assistant`). F02 en dépend.

## Questions ouvertes

Traitées en hypothèses 1 à 6 de `docs/epics/L2-E04.md` (rôle architecte seul, un schéma par niveau, source en `.md`, mises en page droites, pas de C3).

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E04-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
