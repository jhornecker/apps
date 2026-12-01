# L5-E01-F06 · Équipes transverses, règles par complexité, bande « Ressources transverses »

**Epic** : L5-E01 · Capacité (extension)  
**Lot** : Lot 5 · Capacité et observabilité  
**Périmètre** : Extension Capacité  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L5-E01-F02, L4-E10-F01  
**Référence spec** : `docs/spec-roadmap.md` › Capacitaire macro › Complexité et ressources transverses  
**Maquette** : `docs/maquettes/roadmap/04_planification_capacitaire.png`, `docs/maquettes/roadmap/09_roadmap_capacitaire.png`

## Story

En tant que DSI, je veux voir la tension sur l'architecture, la sécurité ou la data par trimestre.

## Critères d'acceptation

- [x] Équipes transverses paramétrées (capacité en jours par trimestre, mode % ou forfait par complexité)
- [x] Forfait réparti uniformément sur sa période (avant-projet = entre A et B) ; surcharge par initiative avec justification
- [x] Occupation : vert, orange > 85 %, rouge > 100 % ; pas d'engagement minimum
- [x] Bande « Ressources transverses » (écran Capacité ; point d'accroche des vues capacitaires reportées) ; insights nommant trimestre et initiatives
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit — **reporté** avec les vues capacitaires de la planification et de la roadmap (les maquettes 04 et 09 les décrivent) ; l'écran livré est vérifié en réel dans Chrome (voir le bilan)

## Règles métier

- RG-TRV-03 : besoin d'une équipe transverse calculé par trimestre à partir de la complexité (% de la charge ou forfait en jours) ; aucune règle d'engagement minimum ; on montre la tension, on ne dimensionne pas.
- RG-TRV-04 : la complexité proposée par l'IA n'est prise en compte qu'après validation humaine ; une surcharge des valeurs demande une justification (alerte à défaut, rien ne bloque).
- Forfait réparti uniformément sur sa période (avant-projet : entre les portes A et B ; construction : placement) ; pourcentage réparti sur la durée du lot.
- Occupation : vert, orange au-delà de 85 %, rouge au-delà de 100 %. Insights : « T1 2027 : architecture à 140 %, 4 initiatives démarrent » avec les initiatives en cause.

## Cas limites

- Complexité non validée (initiative exclue, alerte) ; période d'avant-projet inconnue (forfait d'avant-projet exclu, alerte) ; surcharge sans justification (alerte) ; capacité nulle ; aucune équipe paramétrée.

## Questions ouvertes

- **Bande dans les vues capacitaires de la planification et de la roadmap : reportée** avec ces vues (L4-E04-F03, L4-E09-F03). La bande est livrée dans l'écran Capacité ; `lireTransverse` en est le point d'accroche.
- **Écran fidèle à la maquette** : les maquettes 04 et 09 décrivent les vues capacitaires de la planification et de la roadmap, qui ne sont pas dans cet epic ; l'écran livré est cohérent avec les écrans du dépôt et sa vérification visuelle est décrite dans le bilan.
- **Surcharge en forfait** : remplace les jours de construction ; l'avant-projet garde la valeur de la complexité.
- **Justification** : alerte plutôt que refus (principe « rien ne bloque une saisie »).

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
