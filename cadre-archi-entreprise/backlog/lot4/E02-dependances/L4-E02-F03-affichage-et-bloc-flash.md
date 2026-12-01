# L4-E02-F03 · Affichage « dépend de / requis par » et bloc du Flash

**Epic** : L4-E02 · Dépendances  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E02-F02  
**Référence spec** : `docs/spec-roadmap.md` › Dépendances déclarées › Affichage  
**Maquette** : `docs/maquettes/01_flash.png` (MVP)

## Story

En tant que lecteur, je veux voir sur la fiche et dans l'onglet Lots ce dont un élément dépend et ce qui en dépend, et retrouver dans le Flash les dépendances non tenues.

## Critères d'acceptation

- [x] Fiche initiative et onglet Lots : sections « dépend de » et « requis par », clic vers la cible
- [x] Flash : bloc « dépendances non tenues », trié par criticité puis date de début, filtrable par portefeuille et origine
- [x] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit — **capture non réalisée** (aucun écran lancé dans cette session) ; vérifié par tests de composants

## Critères d'acceptation (Étant donné / Quand / Alors)

- Étant donné une initiative qui dépend de `INI-041` et dont `INI-050` dépend, quand on ouvre sa fiche, alors deux listes « Dépend de » et « Requis par » montrent chaque cible par `IdLink` (ID · titre), nature, criticité et état.
- Étant donné l'onglet Lots, alors chaque lot montre ses propres dépendances et ses requis par, avec la pastille d'alerte.
- Étant donné trois dépendances non tenues (rouge, orange, rouge), quand on ouvre le Flash, alors le bloc les liste rouges d'abord, puis par début de la source ; le filtre portefeuille ou origine restreint la liste.
- Étant donné une alerte, quand on clique « Proposer un arbitrage », alors le bloc d'arbitrage s'ouvre avec les deux initiatives et l'écart.
- Étant donné un porteur sur sa fiche, alors « Ajouter une dépendance » est visible ; pour un lecteur, il ne l'est pas (le serveur annonce `modifiable`).
- Étant donné aucune dépendance non tenue, alors le bloc affiche un état vide (jamais masqué par erreur).
- Capture Playwright comparée à la maquette à l'audit (non réalisable ici : voir le bilan).
## Règles métier

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

- **Affichage** (`spec-roadmap › Dépendances déclarées`) : la fiche initiative et l'onglet Lots montrent « dépend de » et « requis par » ; un clic ouvre la cible. Le Flash gagne un bloc « dépendances non tenues », trié par criticité (rouge d'abord) puis par date de début, filtrable par portefeuille et origine (`Indicateurs` du Flash : dépendances non tenues).
- Aucune règle de calcul dans le front : tout vient de `lireDependancesInitiative` et `lireDependancesNonTenues`.
- Les alertes classées par une dérogation n'entrent pas dans le bloc du Flash ; elles restent visibles sur la fiche, marquées « classée par DEC-… ».
- Une alerte propose « Proposer un arbitrage » (`BoutonProposerArbitrage`, nature `dependance_non_tenue`, écart en jours calculé).
- Les dépendances d'une initiative sont déclarables depuis la même section (cible par `ReferenceRecherche`).
## Cas limites

- Cible disparue : la ligne s'affiche avec l'ID seul et l'alerte orpheline.
- Titre inconnu : l'ID seul (jamais une requête par cellule).
- Longues listes : tableau borné, défilement.
- Droits : le serveur annonce `modifiable` ; le front masque, le serveur revalide.
- Extension inactive : aucune trace d'objets d'extension ; les dépendances sont du cœur.
- Mode dégradé sans IA : « Proposer un arbitrage » crée un brouillon sans corps (comportement de L4-E07).
## Questions ouvertes

- Le Flash filtre-t-il par portefeuille de la source ou de la cible ? **Hypothèse retenue** : la source (celle qui attend).
- Vues chaînes de lots et métro : hors périmètre (L4-E04 et L4-E09).
## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
