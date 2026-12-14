# UX-E32-F01 · Trois états de champ et trace du « saisi »

**En tant que** lecteur d'une fiche, **je veux** savoir si une valeur est calculée par Cadre, proposée (à valider) ou saisie, et par qui et quand, **afin de** savoir à quoi me fier.

- Trois états partout (calculé, proposé, saisi), même pastille (`PastilleEtatChamp`, qui remplace `PastilleProvenance`).
- L'état est calculé par le serveur (`etats` des lectures de fiche) ; le front ne le déduit plus.
- « Saisi » montre le nom (annuaire) et la date ; l'origine (personne, assistant, import, chiffrage) en infobulle.
- La trace (`par`, `le`, `origine`) est posée par le code, jamais reçue du client ; une écriture sans changement ne la touche pas.
- Une valeur proposée ne compte nulle part (complétude, attendus, notes) tant qu'elle n'est pas validée.
- Champs suivis en V1 : tableau § 3.6 de la LLD.
