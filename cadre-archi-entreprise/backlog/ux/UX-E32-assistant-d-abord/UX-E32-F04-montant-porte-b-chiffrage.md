# UX-E32-F04 · Montant de la porte B repris du chiffrage

**En tant que** porteur, **je veux** que la demande de la porte B soit préremplie depuis le chiffrage de mon initiative, **afin de** ne pas retaper un montant que Cadre connaît.

- Le serveur rend `demandeProposee` (total et écart, montant et durée) : coût demandé, taille de l'initiative ou somme des lots du périmètre (tableau § 3.3 de la LLD).
- « Déjà validé » ne compte que ce qui a été réellement accordé (0 sinon), pour qu'une demande reprise ne s'affiche pas « + 0 » (Q2).
- Le formulaire s'ouvre prérempli, marqué « proposé » ; enregistrer la demande vaut validation et pose la trace (origine `chiffrage` si inchangée).
- RG-REV-26 inchangée : pas de go sans montant ni durée enregistrés.
- Un chiffrage modifié après la demande est signalé, jamais réécrit.
