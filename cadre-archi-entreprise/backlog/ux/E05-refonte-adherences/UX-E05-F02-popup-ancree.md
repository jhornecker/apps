# UX-E05-F02 · Popup ancrée sur la case et vue d'abandon

**Epic** : UX-E05 · Refonte des adhérences  
**Périmètre** : Cœur (front pur : `components/adherences/PanneauAdherence.vue`, page)  
**Maquette** : `docs/maquettes/refonte/16_adherence_popup.html` ; ancrage d'après 15

## Story

En tant qu'architecte, je veux voir le détail d'une paire là où je clique, sans quitter la matrice des yeux, et abandonner une initiative en sachant exactement ce que cela entraîne.

## Critères d'acceptation

- [ ] **Ancrée** à gauche de la case cliquée avec une flèche, sans voile ; rabattue à droite ou dessous si elle sort de l'écran ; fermeture par ×, Échap et clic extérieur ; focus à l'ouverture, retour du focus sur la case à la fermeture
- [ ] **Étape 1** : titre « INI-006 et INI-002 » en pastilles ; les deux initiatives sur une ligne chacune (ID + titre, sans troncature) ; « Score 10 (seuil 4) » + pastille « À traiter » ; « ⓘ À quoi correspond ce score ? » en cadre bleu (texte de 16) ; « Signaux détectés » ; pied : « ✦ Demander à l'assistant » à gauche, filet, « Ignorer l'adhérence » et « Abandonner INI-006… » (rouge, initiative de la ligne) à droite
- [ ] **Étape 2 (abandon)** : remplace le détail ; en-tête réduit ; « Abandonner INI-006 · titre » ; motif obligatoire (contour accent) ; cadre rosé « En confirmant : » à 3 puces (passe à « Abandonnée » avec motif et date ; décision « arbitrage » rattachée aux deux initiatives ; réactivable dans son état d'avant) ; « Annuler » puis « Abandonner INI-006 » (rouge) à droite
- [ ] Bloc assistant (après « Demander à l'assistant ») sur fond violet, comme 16 ; le détail sens/nature/criticité vient avec F03
- [ ] Tests : ancrage, Échap, clic extérieur, passage à l'étape 2 et retour, motif obligatoire
