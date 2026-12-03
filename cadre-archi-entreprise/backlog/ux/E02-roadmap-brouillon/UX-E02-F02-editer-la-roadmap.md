# UX-E02-F02 · Éditer la roadmap : déplacer, redimensionner, annuler

**Epic** : UX-E02 · Roadmap en brouillon  
**Périmètre** : Cœur (front principalement)  
**Dépend de** : UX-E02-F01  
**Maquette** : `docs/maquettes/refonte/18_roadmap_brouillon.png`

## Copie d'écran

![Roadmap en brouillon](img/18_roadmap_brouillon.png)

## Story

En tant qu'architecte en séance, je veux déplacer et redimensionner les barres de la roadmap, annuler une initiative et défaire mes gestes, pour griffonner une roadmap directement dans l'outil.

## Critères d'acceptation

- [ ] **Déplacer** une barre (initiative ou lot) à la souris, calée au trimestre ; **redimensionner** par la poignée de droite (durée) et de gauche (début)
- [ ] Les barres modifiées portent un **repère** (point jaune, liseré) et la **position en vigueur** reste visible en pointillé
- [ ] **Annuler une initiative** : la barre se grise, hachurée, étiquetée « annulée en codir » ; rien n'est écrit dans le référentiel
- [ ] **Annuler / Rétablir** (boutons et Ctrl+Z / Ctrl+Maj+Z) sur le journal des gestes
- [ ] **Annuler une modification par item** : bouton « Annuler » sur chaque initiative modifiée, qui supprime ses écarts
- [ ] Liste **« Modifié dans le brouillon (N) »** : une ligne par initiative touchée, avec l'écart de dates et son bouton d'annulation
- [ ] **Revenir à la roadmap en vigueur** : confirmation, puis vidage des écarts ; annulable d'un geste
- [ ] Accessible au clavier : déplacer et redimensionner aux flèches, lecture par un lecteur d'écran des dates avant et après
- [ ] Aucun attribut `style` en ligne (CSP) : positions et largeurs par variables CSS posées par le CSSOM

## Critères Étant donné / Quand / Alors

- Étant donné `INI-001` en vigueur de T1 à T4 2027, quand on la glisse d'un trimestre, alors le brouillon porte l'écart T2 → T1 2028, le pointillé montre T1 → T4 2027, et « Annuler » sur la ligne la remet.
- Étant donné une initiative annulée dans le brouillon, quand on rouvre l'outil, alors elle est toujours grisée (le brouillon est enregistré).
- Étant donné 12 gestes, quand on annule trois fois, alors les trois derniers gestes sont défaits et rétablissables.
