# Retours de revue du porteur, 6 décembre 2026 (branche à valider)

Notés au fil de la revue, **non traités** : on les traite après la revue, un par un, sur décision du porteur.

| # | Retour | Statut |
| --- | --- | --- |
| RV1 | **Durée de campagne et base de travail** : une campagne (ex. T1 2027) a une durée ; on lui alloue le reste disponible de l'exercice (hors run, structure, reliquats) au prorata de cette durée. Exemple du porteur : 10 M€ restants, 5 M€ pour la campagne. Ce n'est pas ferme : on peut dépasser, c'est la base de travail. | **validé le 6 décembre** (« ok sur ces corrections ») : en cours sur `lot/UX-E05-L4`, réponses par défaut aux questions de la maquette ci-dessous |
| RV2 | Bouton « Arbitrage » toujours présent, sans effet. | à préciser : quel bouton (ordre « Arbitrage » de la grille, colonne « Arbitrage » des correspondances de la Roadmap, entrée de menu) ? |
| RV3 | Ouvrir un exercice « T1 2027 » est impossible quand l'exercice 2027 existe : bloqué. La gestion prévisionnelle du trimestre n'est pas claire. Lié à RV1 : la maquette propose une campagne (trimestre, semestre) à l'intérieur de l'exercice annuel, pas un second exercice. | traité avec RV1 : une campagne est une période de l'exercice, pas un second exercice |

## Décisions prises sur RV1 (réponses par défaut de la maquette, réversibles)

1. Base de travail = reste disponible à l'ouverture × durée de la campagne ÷ durée restante de l'exercice (3 mois en T1 : 2,5 M€ sur 10 M€ ; 6 mois : 5 M€).
2. Prorata sur le temps restant : la base se recalcule à chaque campagne ; un dépassement ou un reliquat se répercute sur les suivantes.
3. Consomme la base : le build de l'exercice des initiatives retenues pendant la campagne.
4. Même prorata par enveloppe de portefeuille et pour la réserve.
5. Base toujours calculée, pas de correction à la main.
6. Durée : trimestre, semestre ou année.
7. Jamais de blocage : dépassement affiché, le reste disponible de l'exercice reste la seule limite.
