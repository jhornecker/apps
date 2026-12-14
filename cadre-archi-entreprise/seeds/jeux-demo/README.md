# Jeux de démonstration versionnés (données fictives)

- `hopital-helianthe/` : groupe hospitalier Hélianthe (138 objets).
- `assurance-lumenor/` : assureur Lumenor, vie et IARD (316 objets).

Chaque dossier est un export Cadre (avec `manifeste.yaml`) : on le zippe tel quel et on le charge dans Paramétrage > Charger un jeu de données, ou on pointe `CADRE_REFERENTIEL` dessus.
Cohérence vérifiée au 13 décembre 2026 : budget bouclé (enveloppes des portefeuilles dans le budget disponible, aucun dépassement), TIME aligné sur les notes, échéances sur les gaps, applications qualifiées, idées avec votes.
Il n'y a pas de générateur : ces fichiers sont la source. Après une modification, régénérer le manifeste (tailles et empreintes SHA-256).

Revues d'engagement (UX-E21, R3) : les portes de chaque initiative sont des revues (`INI-xxx-E1`, `INI-xxx-E2`), avec leur instantané ; les décisions de porte pointent leur revue (`franchit { revue }`) ; les séances des portes sont requalifiées en comités d'investissement ; les fichiers ont été réécrits par une conversion ponctuelle (aucun générateur), manifeste régénéré. Le champ `portes` de l'initiative a disparu (R5) : les portes franchies se lisent dans les revues (un fichier qui le porte est refusé).
