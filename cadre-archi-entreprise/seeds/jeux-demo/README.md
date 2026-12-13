# Jeux de démonstration versionnés (données fictives)

- `hopital-helianthe/` : groupe hospitalier Hélianthe (138 objets).
- `assurance-lumenor/` : assureur Lumenor, vie et IARD (316 objets).

Chaque dossier est un export Cadre (avec `manifeste.yaml`) : on le zippe tel quel et on le charge dans Paramétrage > Charger un jeu de données, ou on pointe `CADRE_REFERENTIEL` dessus.
Cohérence vérifiée au 13 décembre 2026 : budget bouclé (enveloppes des portefeuilles dans le budget disponible, aucun dépassement), TIME aligné sur les notes, échéances sur les gaps, applications qualifiées, idées avec votes.
Il n'y a pas de générateur : ces fichiers sont la source. Après une modification, régénérer le manifeste (tailles et empreintes SHA-256).
