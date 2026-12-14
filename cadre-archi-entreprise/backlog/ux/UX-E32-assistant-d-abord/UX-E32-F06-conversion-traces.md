# UX-E32-F06 · Conversion des données

**En tant que** client qui a déjà des données, **je veux** voir qui a saisi les valeurs d'avant, **afin de** ne pas perdre la trace en passant au nouveau modèle.

- Étape de migration idempotente, à blanc possible : traces reconstituées depuis l'historique des versions (auteur, date, canal) ; à défaut, `import` avec créateur et date de création, listé au rapport.
- Notation : `provenance` devient `origine` ; avis : `personne` ; demandes de revue : auteur et date de la revue.
- Seeds de démo réécrits avec au moins une proposition en attente de chaque genre.
- Rien n'est supprimé.
