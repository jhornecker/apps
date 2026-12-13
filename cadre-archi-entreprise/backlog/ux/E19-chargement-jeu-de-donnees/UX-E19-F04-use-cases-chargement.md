# UX-E19-F04 · Analyser et charger (use cases)

**Epic** : UX-E19 · **Périmètre** : application · **LLD** : § 5 · **Dépend de** : F01

## Story
En tant qu'architecte, je veux voir un aperçu puis confirmer le remplacement, avec une sauvegarde de l'existant, pour charger un jeu en confiance.

## Critères d'acceptation
- [ ] `analyserJeuDonnees` ne modifie rien ; `chargerJeuDonnees` refait l'analyse entière.
- [ ] Rôle architecte seul ; un seul chargement à la fois, sous le verrou d'écriture.
- [ ] Sauvegarde montée avant toute écriture et rendue dans la réponse ; journal sans contenu.
