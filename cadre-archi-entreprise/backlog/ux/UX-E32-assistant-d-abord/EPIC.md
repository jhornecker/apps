# UX-E32 · Assistant d'abord

> **Demandé par le porteur le 14 décembre 2026** (revue d'usabilité, relecture du guide). LLD : `docs/lld/assistant-d-abord.md`. Étape : conception (aucun code).

**Méthode** : pas d'ADR. Données fictives. L'IA propose, l'humain valide, c'est le code qui écrit. Droits appliqués par le serveur. L'avis général reste obligatoire (décision du 14 décembre, 15 h 36).

## Features

| Feature | Titre | Couche | Étapes |
| --- | --- | --- | --- |
| [UX-E32-F01](UX-E32-F01-trois-etats-et-trace.md) | Trois états de champ servis par le serveur, avec auteur et date du « saisi » | domaine, application, front | A2, A4, A6 |
| [UX-E32-F02](UX-E32-F02-qualification-proposee.md) | Qualification proposée depuis un document ou ce que Cadre sait, citée | application, IA | A4, A5 |
| [UX-E32-F03](UX-E32-F03-avis-et-adequation-proposes.md) | Avis général et adéquation proposés d'abord par l'assistant | domaine, IA, front | A1, A2, A5, A6 |
| [UX-E32-F04](UX-E32-F04-montant-porte-b-chiffrage.md) | Montant de la porte B repris du chiffrage | domaine, application, front | A1, A2, A4, A6 |
| [UX-E32-F05](UX-E32-F05-compte-rendu-transcription.md) | Compte rendu de séance tiré de la transcription | application, IA, front | A1, A5, A6 |
| [UX-E32-F06](UX-E32-F06-conversion-traces.md) | Conversion : traces d'avant reconstituées, seeds réécrits | adaptateurs, seeds | A3 |

## Lots

- **L1** (maquette, A1) : F03, F04, F05 côté écran, `etats` et IA simulés et signalés.
- **L2** (A2 à A4) : F01, F04, F06.
- **L3** (A5, A6) : F02, F03, F05, front branché, relecture Opus.

## Questions

Aucune : Q1 à Q6 de la LLD (§ 9) tranchées par le porteur le 14 décembre 2026 (D1 à D6). LLD close.
