# UX-E02-F05 · Valider le brouillon : scénarios « Roadmap X » et initiatives abandonnées

**Epic** : UX-E02 · Roadmap en brouillon  
**Périmètre** : Cœur (application, domaine)  
**Dépend de** : UX-E02-F01 à F04  
**État** : réalisée (décisions retenues : architecte seul ; validation « tout ou presque » : contrôles avant écriture, scénarios puis abandons, brouillon archivé dans `_historique/BROUILLON-ROADMAP/` ; les post-it sont repris dans le corps de chaque scénario créé ; aucune décision « shadow » pour l'instant)

## Story

En tant qu'architecte, je veux valider le brouillon travaillé en codir pour que la roadmap décidée devienne la base de travail des équipes, sans refaire la saisie.

## Principes retenus

- À la validation, on génère **un scénario par portefeuille touché**, estampillé « Roadmap X » (X = nom du brouillon), en brouillon, placé selon les dates du brouillon, **à retravailler** pour en faire la version de base. La suite suit le circuit des scénarios existants (retravailler, élire par décision).
- Une **initiative annulée** dans le brouillon n'est pas placée dans le scénario ; elle est **marquée « abandonnée » à la validation** (motif automatique « Annulée en codir, roadmap X », date du jour), réactivable.
- La commande d'abandon de l'epic précédent (UX-E01-F06) devient utilisable **sans initiative partenaire** : décision rattachée à l'initiative et au scénario roadmap.
- Les **post-it** (F03) suivent dans la version issue de la validation.
- Un **récapitulatif** précède la confirmation : N scénarios créés, M initiatives abandonnées, K dépendances non tenues dans la roadmap résultante.
- La roadmap peut avoir changé depuis la création du brouillon : **avertissement**, pas de blocage.
- Le brouillon peut casser initiatives et lots : l'adaptation relève du **raffinement des équipes** après la séance.

## Critères d'acceptation (à confirmer)

- [ ] Récapitulatif avant validation (scénarios créés, abandons, dépendances non tenues)
- [ ] Un scénario brouillon « Roadmap X » par portefeuille touché, avec les placements du brouillon
- [ ] Initiatives annulées → `abandonnee` avec motif et date ; décision d'arbitrage au registre ; sans partenaire
- [ ] Avertissement si la roadmap en vigueur a changé depuis le brouillon
- [ ] Le brouillon validé est archivé (il n'en existe plus de « courant ») ; un nouveau peut être créé
- [ ] Droits : architecte seul (à confirmer) ; contrôle dans les use cases
- [ ] Tout ou rien : si un scénario échoue, aucun abandon n'est écrit

## Questions ouvertes

- Qui peut valider ? Quelle décision trace la validation (décision « shadow » plus tard) ?
- Le brouillon validé reste-t-il consultable (historique de séance) ?
