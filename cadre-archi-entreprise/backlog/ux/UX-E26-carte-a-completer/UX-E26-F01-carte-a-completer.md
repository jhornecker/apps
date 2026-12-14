# UX-E26-F01 · Carte « À compléter »

**En tant que** porteur ou architecte, **je veux** voir en un endroit ce qu'il manque sur mon initiative, **afin de** le compléter sans fouiller les onglets.

- Sous les tuiles de la Synthèse : une ligne Qualification (réponses manquantes nommées) et une ligne Attendus de la porte, chacune avec « Compléter → » vers le bon onglet.
- Les compteurs sont ceux de la tuile Qualification (`completude` du serveur) et de la frise (score de la prochaine revue) : `utils/a-completer.ts`, rien n'est recompté.
- Rien ne manque : « Rien à compléter. »
- Sans assistant (rôle sans droit, ou rien à proposer), la carte garde ses liens.
