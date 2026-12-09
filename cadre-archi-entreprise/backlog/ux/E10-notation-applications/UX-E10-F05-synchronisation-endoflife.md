# UX-E10-F05 · Synchronisation avec endoflife.date

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : cœur ; port, adaptateur, application, API, planificateur (écran : F10)  
**Sources** : décision N9 ; maquette validée le 6 décembre 2026, `07_referentiel_techno.html` (« Source des dates de fin », « Synchroniser avec endoflife.date », « Dernière synchronisation : 3 changements ») ; `08_parametrage_notation.html` (interrupteur de la synchronisation automatique). « Importer un fichier (hors ligne) » de la maquette 07 est abandonné (Q4)  
**Dépend de** : F04, F03  
**LLD** : `docs/lld/UX-E10-F05.md` · **État** : développé (lot UX-E10-L2, sans écran : F10) ; sans import hors ligne (Q4)

## Contexte

N9 : les versions et dates de fin de support viennent d'une source externe, **endoflife.date** (site public, API gratuite, par produit et par version : sortie, fin du support actif, fin de sécurité, support étendu, LTS, dernière version). Cadre n'appelle aujourd'hui l'extérieur que par des adaptateurs dédiés (assistant, transcriptions, notification, identité). L'outil installé chez un client peut ne pas avoir le droit de sortir sur Internet : la synchronisation est alors désactivée et les dates se saisissent à la main (~~import de fichier~~, abandonné, Q4).

## Story

En tant qu'architecte, je veux que les dates de fin de support se mettent à jour seules chaque semaine ou à ma demande, pouvoir couper ces appels sortants depuis l'outil, et voir ce qui a changé et quelles applications sont touchées.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-EOL-01 | **Port** `SourceCycleDeVie` (application) : `lireProduit(produit)` → versions (cycle, sortie, fin du support actif, fin de sécurité, support étendu, LTS, dernière version) ou erreur (`indisponible`, `produit_inconnu`, `reponse_invalide`, `desactive`). Adaptateurs : `endoflife` (HTTP), `aucun` (désactivé), `memoire` (tests). | `architecture.md` (ports sortants) |
| RG-EOL-02 | **Désactivable à deux niveaux** (LLD N5-1, Q1 tranchée) : le **réglage de l'outil** `synchronisationAuto` (maquette 08, `parametrage/notation.yaml`, **activé par défaut**, modifié par l'architecte via `modifierSeuilsNotation`, tracé) et le **verrou de déploiement** `CADRE_ENDOFLIFE` (`actif` ou `inactif`, `actif` par défaut ; `inactif` : interrupteur annoncé verrouillé). Active seulement si les deux le permettent. Désactivée : **aucun appel ne part**, ni planifié ni à la demande (refus `synchronisation_desactivee`, ou `desactive` sous verrou) ; la saisie à la main reste possible. URL de base configurable (miroir interne). | N9, maquette 08, `securite.md` |
| RG-EOL-03 | **Ce qui part** : seulement le nom de produit public (`nodejs`), en lecture (GET), sans cookie ni jeton, sans aucune donnée du référentiel (ni application, ni client). Délai d'attente court, taille de réponse bornée, réponse validée par zod ; une réponse invalide est rejetée entière pour ce produit. | `securite.md` |
| RG-EOL-04 | **Synchronisation** : pour chaque technologie dont le produit est confirmé (F04), lire la source et mettre à jour les versions de source `endoflife`, **jamais** les valeurs corrigées à la main (elles gardent la valeur de la source à côté, pour comparaison). Une version nouvelle de la source n'est **pas** ajoutée d'office au catalogue (Q3). | N9, maquette 07 |
| RG-EOL-05 | **Quand** : chaque semaine par le planificateur existant (`api/src/planificateur.ts`, identité système) et à la demande (commande `synchroniserTechnologies`, architecte). Idempotente : deux passages sans changement n'écrivent rien. | maquette 07 (« automatique chaque semaine ») |
| RG-EOL-06 | **Journal de synchronisation** : date, auteur (`systeme` pour le planificateur), produits lus, en erreur, et la liste des **changements** (technologie, version, champ, avant, après) avec les applications concernées. Le dernier journal se lit dans l'écran (« 3 changements »). | maquette 07 |
| RG-EOL-07 | Un changement de date de fin de sécurité ou de support actif pose le signal `referentiel_techno` (F03) sur les applications qui utilisent la version ; un changement de dernière version mineure n'en pose pas (« aucun effet sur les notes »). | N5, maquette 07 |
| ~~RG-EOL-08~~ | ~~**Hors ligne** : import d'un fichier JSON au format de l'API publique.~~ **Abandonnée** (porteur, 6 décembre 2026, Q4) : sans Internet, synchronisation désactivée et saisie à la main. | N9 |
| RG-EOL-09 | **Correspondance** technologie → produit endoflife.date : proposée automatiquement (nom normalisé : « Node.js » → `nodejs`) depuis le nom de la technologie, **à confirmer une fois** ; non confirmée, la technologie n'est pas synchronisée. | maquette 07 (« À valider ») |
| RG-EOL-10 | Une technologie sans produit (progiciel, socle maison) reste saisie à la main ; elle apparaît dans « Dates saisies à la main ». | N9 |

## Critères d'acceptation

- [ ] Port `SourceCycleDeVie` et adaptateurs `endoflife`, `aucun`, `memoire` ; même suite de contrat
- [ ] Paramètres de configuration (activation, URL de base, délai) lus par `Configuration` ; aucun secret (API publique)
- [ ] Commande `synchroniserTechnologies` ; ~~`importerCycleDeVie`~~ (abandonnée, Q4) ; passage hebdomadaire dans le planificateur, qui relit le réglage à chaque vérification
- [ ] Réglage `synchronisationAuto` (maquette 08) et verrou `CADRE_ENDOFLIFE` ; état effectif et verrou lus par `lireSynchronisationTechnologies`
- [ ] Journal des changements et requête « dernière synchronisation »
- [ ] Signaux `referentiel_techno` posés selon RG-EOL-07
- [ ] Tests sans réseau : jeu de réponses **fictives** au format de l'API dans les fixtures (aucun appel réel en CI)

## Critères Étant donné / Quand / Alors

Réponses fictives de la source.

- Étant donné Node.js 22 avec fin de sécurité avril 2027 inchangée et fin du support actif passée, quand je synchronise, alors 1 changement, APP-002 et APP-009 à revoir.
- Étant donné PostgreSQL 17 dont la dernière version passe à 17.2, alors 1 changement, aucun signal.
- Étant donné Node.js 22 corrigé à la main, quand la source change sa date, alors la valeur manuelle reste, la valeur de la source est mise à jour à côté et l'écart est montré.
- Étant donné le déploiement sans accès Internet (`CADRE_ENDOFLIFE=inactif`), quand je lance la synchronisation, alors refus `desactive` ; la saisie à la main fonctionne.
- Étant donné le réglage de l'outil désactivé, quand je lance la synchronisation, alors refus `synchronisation_desactivee` et aucun appel ne part.
- Étant donné une version dont la source dit `eol: true`, alors elle est hors support, sans date de fin inventée.
- Étant donné une réponse dont une date est mal formée, alors ce produit est en erreur, les autres sont traités.

## Impacts modèle et stockage (existant → cible)

- Nouveau port `application/src/ports/source-cycle-de-vie.ts`, nouvel adaptateur `packages/adaptateurs/cycle-de-vie/` (règle `adaptateurs-isoles`).
- Versions de technologie (F04) : champs `valeurSource` (dates lues de la source quand la version est corrigée à la main), `synchroniseeLe`.
- Journal : `parametrage/synchronisation-technologies.yaml` (LLD N5-6) ; exclu de l'index.
- Réglage : clé `synchronisation_auto` de `parametrage/notation.yaml`, sœur des seuils.
- Versions : `fin_atteinte`, `support_actif_termine`, `support_etendu_termine` (booléens de la source, omis quand faux).
- **Aucune migration**.
- Conventions à mettre à jour lors du dev : `architecture.md` (port et adaptateur dans le tableau des ports sortants), `securite.md` (appel sortant vers une API publique : ce qui part, désactivation, validation), `stockage.md` (journal de synchronisation).

## Maquette de référence

`07_referentiel_techno.html` : en-tête (« synchronisées le 06/12/2026 à 06:00 »), bouton « Synchroniser avec endoflife.date » (~~« Importer un fichier (hors ligne) »~~, abandonné), encadré « Source des dates de fin », « Dernière synchronisation : 3 changements ». Écran : F10.

## Tests

- Domaine : comparaison avant / après, changements qui posent un signal ou non, correction manuelle préservée.
- Application : synchronisation avec l'adaptateur en mémoire ; idempotence ; réglage désactivé et verrou ; ~~import de fichier~~ ; refus hors rôle.
- Adaptateur : réponses fictives (valide, champ manquant, booléens `true` / `false`, taille excessive, délai dépassé).

## Questions ouvertes

1. ~~**Activée par défaut**~~ **Tranché (porteur, 6 décembre 2026)** : **activée par défaut**. Sans accès Internet, l'administrateur la désactive ; la **saisie à la main** des dates de fin de support reste toujours possible. Après audit : c'est un **réglage de l'outil** (maquette 08, `synchronisationAuto`), doublé d'un verrou de déploiement (`CADRE_ENDOFLIFE=inactif`) ; réglage désactivé = aucun appel sortant, pas même à la demande (LLD N5-1).
2. ~~**Fréquence**~~ **Tranché (fidèle à la maquette, 6 décembre 2026)** : chaque semaine, au fil du planificateur.
3. ~~**Nouvelle version majeure**~~ **Tranché (porteur, 6 décembre 2026)** : **signalée seulement**, jamais ajoutée d'office. Le catalogue est aligné sur les technologies réellement utilisées : l'architecte ajoute une version quand on l'utilise.
4. ~~**Fichier hors ligne**~~ **Tranché (porteur, 6 décembre 2026)** : pas de fichier hors ligne dans cet epic ; sans Internet, la synchronisation est désactivée et les dates se saisissent à la main.
5. ~~**Valeurs `true` / `false`**~~ **Tranché au LLD (N5-5, corrigé après audit)** : aucune date n'est fabriquée. `eol: true` = **fin atteinte, date inconnue** (`finAtteinte`) : hors support ; `eol: false` = pas de fin annoncée (« sans calendrier »). `support` et `extendedSupport` : `true` = en cours sans date de fin ; `false` = terminé, date inconnue (`supportActifTermine`, `supportEtenduTermine`). `lts` daté vaut vrai.
