# UX-E19-F01 · Contrat du chargement

**Epic** : UX-E19 · **Périmètre** : domaine (`chargement.ts`, `export.ts`, `erreur.ts`), application (ports) · **LLD** : §§ 3, 4, 6 · **Dépend de** : —

## Story
En tant que développeur, je veux le contrat du chargement (types, règles pures, ports), pour que les adaptateurs et les use cases se construisent en parallèle.

## Critères d'acceptation
- [ ] `Manifeste` porte `versionModele` ; l'export l'écrit.
- [ ] `TraceExport.nature` accepte `avant_chargement`.
- [ ] RG-CHG-01 à 09 sont des fonctions pures testées.
- [ ] Permission `chargerJeuDonnees` : architecte seul.
