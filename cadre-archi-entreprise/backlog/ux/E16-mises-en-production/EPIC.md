# UX-E16 · Mises en production et comité de mise en production

> **Demandé par le porteur le 11 décembre 2026.** PNG validés (« très bien, go »), maquette Vue en simulation (branche `maquette/mises-en-production`). **Le serveur n'est pas écrit** : une LLD Opus courte est exigée avant (nouvel objet release, nouveau type d'instance, lien avec les non-conformités). **0 feature développée sur le serveur** (4 sur 4 en maquette seulement).

**Méthode** : pas d'ADR, décisions écrites ici et dans les features ; maquette validée avant tout serveur ; une idée nouvelle se note en une ligne.
**Maquette** : PNG dans le dossier projet `mise-en-production/` (01 documents de gouvernance, 02 onglet Mises en production, 03 fenêtre d'ajout et carte de lot, 04 séance du comité) ; écrans simulés dans `packages/maquette/src/simule-mep.ts`.

## Décisions du porteur (11 décembre 2026)

| N° | Sujet | Décision |
| --- | --- | --- |
| D1 | Documents de gouvernance | Le **lien vers le HLD** manquait dans la partie architecture de l'initiative, que la design authority valide. On y ajoute le **formulaire sécurité** et le **formulaire de conformité** (RGPD, etc.) : trois liens vers des documents externes. |
| D2 | Release | Une **release** est nommée par sa version (v1.0, v1.1…). Elle est rattachée **soit à un lot, soit à l'initiative entière** ; une initiative ou un lot en a **plusieurs**. Elle a une date de mise en production **prévue** puis **réelle**. |
| D3 | Comité | Il existe une **instance « comité de mise en production »** : on **inscrit une release à une séance** (comme un sujet à une revue), le comité décide. Le « CAB » du premier jet est remplacé par cette instance. |
| D4 | Pas de champ risques | Pas de champ « risques » ou « plan de retour arrière » : les problèmes sont **enregistrés comme non-conformités** (objet existant). |
| D5 | Rejet | Un **rejet** enregistre une non-conformité associée à l'initiative, **à lever avant la prochaine mise en production**, qualifiée **bloquante ou non bloquante**. |
| D6 | Bloquante | Une non-conformité **bloquante bloque l'inscription** de la mise en production suivante de l'initiative ; une **non bloquante laisse passer** (alerte). On peut **requalifier** une non-conformité (bloquante ↔ non bloquante). |

## Questions ouvertes

- Q1 : ce que la **Roadmap** et le **Flash** montrent des mises en production (jalon par release ? échéance de séance à J+7 dans le Flash ?). À décider avant la LLD.
- Q2 : qui peut décider au comité (rôle décideur ? membres de l'instance ?) et qui peut lever ou requalifier une non-conformité. **Provisoire en maquette** (`simule-mep.ts`, refus 403 `non_autorise`) : documents et releases par l'architecte ou le porteur ; inscription, décision, requalification et levée par l'architecte ou le décideur ; le lecteur lit seulement. Les gestes sont servis, le front ne fait que masquer.
- Q3 : les trois documents sont-ils **requis** pour inscrire une release (aujourd'hui : signalés, non bloquants) ?

## Lotissement

| Lot | Features | Contenu | État |
| --- | --- | --- | --- |
| L1 | F01 à F04 | Maquette (PNG puis Vue en simulation) | **livré en maquette**, à revoir par le porteur |
| L2 | — | LLD Opus courte (objet release, instance, lien NC, droits) : `docs/lld/mises-en-production.md` | **close** le 11 décembre 2026 (Q1 onglet Instances, Q2 rien en V1, Q3 rôle responsable de la production, Q4 rien de bloquant, NC « documents manquants ») |
| L3 | F01 à F04 | Serveur et retrait de la simulation | après la LLD |

## Fichiers touchés (maquette)

`packages/maquette/src/simule-mep.ts`, `serveur.ts` ; `packages/front/components/mep/`, `pages/comite-mep.vue` (404 hors maquette), `utils/mep.ts`, `utils/mep-erreur.ts`, `utils/menu.ts`, `utils/fiches/onglets.ts`, `locales/fr/mep.json` ; tests `packages/maquette/tests/mep-simule.test.ts`, `packages/front/tests/socle/mep.test.ts`. Disjoint de `packages/mcp`, `application/src/saisie-lot` et `infrastructure/`.
