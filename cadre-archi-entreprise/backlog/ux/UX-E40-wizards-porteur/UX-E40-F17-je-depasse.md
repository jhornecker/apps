# UX-E40-F17 · « Je dépasse » (W8)

Maquette `je-depasse.html`, spec § 3.6 (proposé, à valider). LLD § 4.11. Seuils tranchés (O2, 18 déc. 11h08) : ajustement direct jusqu'au seuil du coût accordé dans l'exercice (seuil réglable au Paramétrage par l'admin, 10 % par défaut ; `PUT /settings/overrun`), au-delà demande au comité. Attend la validation du parcours.

- Lecture des conséquences en cascade et du routage (ajustement ≤ 10 % et dans l'exercice ; demande budgétaire au-delà ; revue intermédiaire si le glissement change d'exercice ou passe une échéance de gouvernance, RG-PB-01 ; demande à la gouvernance ; avis d'architecte), une demande regroupée, « Et après ».
- Envoi par les commandes existantes, rien avant « Envoyer », retour arrière si une écriture échoue.
