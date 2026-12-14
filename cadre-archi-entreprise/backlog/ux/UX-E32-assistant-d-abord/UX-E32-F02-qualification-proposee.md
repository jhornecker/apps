# UX-E32-F02 · Qualification proposée

**En tant que** porteur, **je veux** que l'assistant propose les réponses de qualification manquantes, depuis un document ou depuis ce que Cadre sait déjà, **afin de** n'avoir qu'à les valider.

- `proposerQualification` remplace `qualifierDepuisEdb` : pièces jointes ou textes (5 au plus), ou « ce que Cadre sait » (fiche, liens, idée d'origine, commentaires).
- Chaque réponse proposée garde sa citation (source, page ou repère, extrait vérifié par le code).
- Une réponse validée n'est jamais écrasée. Valider pose l'auteur, la date et l'origine.
- Mode dégradé : bouton masqué, saisie à la main inchangée.
- Branche le bouton de la carte « À compléter » (UX-E26-F02) sur le vrai serveur.
