# Spec d'epic — MVP-E11 · Notifications

**Branche d'epic** : `epic/MVP-E11-notifications` (depuis `develop-cadre`)

**Objectif** : alertes mail paramétrables (ADR requis avant une revue, revue à J-X, dossier toujours incomplet) et résumé hebdomadaire optionnel ; chaque utilisateur peut couper ses alertes. Les mails ne portent que le titre et le lien des objets.
**Chaîne** : F01 LLD court (cette spec) → dev-back → audit ; F02 : dev → audit. Un seul lot (F02 dépend du port et de l'adaptateur de F01) ; audit en fin de lot.

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | `lot/MVP-E11-L1` | F01 Port Notification et envoi · F02 Règles d'alerte | F02 n'a de sens qu'avec l'envoi de F01 ; même paramétrage et même planificateur |

## Décisions techniques

| Sujet | Choix |
| --- | --- |
| Port | `Notification.envoyer(mail)` → `Result<void, ErreurNotification>` ; un mail texte brut `{ destinataire, sujet, texte }`. Erreurs : `notification_indisponible` (503 : réseau, délai, authentification, quota), `notification_refusee` (502 : message ou adresse refusés) |
| Adaptateurs | `NotificationGraph` (client credentials, `sendMail`, hôtes **fixes** `login.microsoftonline.com` et `graph.microsoft.com`, `fetch` injecté, jeton mis en cache, un renouvellement sur 401) ; `NotificationSmtp` (nodemailer ; STARTTLS exigé hors TLS implicite) ; `NotificationAucune` (mode par défaut : échoue proprement). Choix par `CADRE_NOTIFICATION_MODE` = `aucun` / `graph` / `smtp` ; paramètres lus par le port `Configuration`, secrets en `Secret`. Seule nouvelle dépendance : `nodemailer` |
| Contenu | Gabarits par langue (`application/notifications/gabarits.ts`, `fr` au MVP, repli sur `fr`) : sujet, intro, une ligne par alerte (libellé de la règle, ID, **titre**, lien `<CADRE_URL_PUBLIQUE>/fiches/<ID>`), pied avec le moyen de couper. Titre assaini (caractères de contrôle et retours à la ligne retirés, 120 signes). Jamais le corps ni un attribut d'objet |
| Règles | `adr_avant_revue` (ADR `brouillon`/`propose` avec lien `decide_pour.requisAvant` vers une revue à venir, à J-7 par défaut) · `revue_proche` (revue `planifiee`/`ordre_du_jour_valide`, J-3) · `dossier_incomplet` (initiative d'un ADR lié à la revue, non close, complétude **strictement sous** le seuil (7/10), J-5). Revue passée ou close : aucune alerte |
| Paramétrage | `parametrage/notifications.json` : par règle `actif`, `delaiJours` (1 à 90), `destinataires` ∈ `architecte` · `decideur` · `porteur` · `membre` ; `resumeHebdo { actif, jour 1..7 }` ; `domaineMail` ; `annuaire` (id IdP → adresse, rôles). Schémas zod dans le domaine (`notifications.ts`), valeurs par défaut par `prefault` |
| Destinataires | Porteur = `initiative.porteur` ; décideur = `adr.decideur` ; membre = `revue.membres` ; architecte = annuaire avec le rôle `architecte`. Adresse : annuaire, sinon `id@domaineMail` si l'ID est sûr ; sinon **rien n'est envoyé** et l'ID est compté dans `sansAdresse` |
| Préférences | `parametrage/notifications-preferences.json` : `alertes` (couper) et `mode` `immediat` / `hebdomadaire`, par utilisateur, éditées par l'intéressé seul (son ID vient de l'identité). Mode hebdomadaire sans résumé activé : traité comme immédiat (aucune alerte perdue en silence) |
| Idempotence | Journal d'envoi `parametrage/notifications-envois.json` : clé `règle\|objet\|revue\|dateRevue\|destinataire` marquée **après** envoi réussi (replanifier une revue rejoue l'alerte ; un échec se rejoue au passage suivant). Entrées purgées après 400 jours. Un mail par destinataire et par passage (alertes nouvelles regroupées) |
| Résumé | Le jour réglé, un seul mail par destinataire en mode hebdomadaire (clé `resume\|destinataire\|jour`), toutes ses alertes en cours ; pas de mail vide |
| Échecs | `notification_indisponible` : le passage s'arrête (`interrompu`), rien n'est marqué ; `notification_refusee` : compté, on continue |
| Use cases | `EnvoyerAlertes` (architecte), `LireReglagesNotifications` et `ConfigurerNotifications` (architecte : l'annuaire contient des adresses), `LirePreferencesNotifications` et `DefinirPreferencesNotifications` (tout rôle reconnu) |
| Planificateur | Dans l'API, toutes les `CADRE_NOTIFICATIONS_INTERVALLE_MIN` minutes (60 ; 0 = désactivé), seulement si un mode d'envoi est configuré ; identité `systeme` (rôle architecte, tracée au journal d'accès) ; une ligne de journal par passage, comptes seulement. Pas de file ni de worker séparé |
| Routes et écrans | `POST /commandes/{envoyerAlertes,configurerNotifications,definirPreferencesNotifications}`, `GET /notifications/{reglages,preferences}` ; Paramétrage : carte « Règles d'alerte » (architecte, avec « Envoyer maintenant ») et carte « Mes alertes » (tous) |
| Hors périmètre | Règles « dérogation à échéance » et « action en retard » (spec : exemples, hors des trois règles MVP), envoi du pack aux membres, notifications dans l'application, adaptateur Teams, relance d'une alerte restée sans effet |

## Hypothèses à valider

1. **Adresses** : les objets ne portent que des identifiants IdP ; l'annuaire (ou `domaineMail`) est le seul moyen de les joindre. Il est saisi à la main au MVP (une résolution via Graph `users` serait un ajout au port).
2. **« ADR requis »** : l'alerte porte sur les ADR `brouillon` ou `propose` liés à une revue par `requisAvant` ; un ADR seulement inscrit (`inscrit_a`) sans `requisAvant` ne déclenche pas la règle 1.
3. **Dossier incomplet** : mesuré sur la complétude de l'initiative de l'ADR (seuil réglable, indicatif comme dans la spec) ; une revue sans ADR lié n'a pas de dossier à évaluer.
4. **Résumé** : choisi par chaque utilisateur (`mode`), pas imposé ; le résumé reprend les alertes en cours, sans autre contenu.
5. **Un seul processus** : le journal d'envoi est un fichier ; deux instances de l'API qui passent à la même minute pourraient doubler un mail.
6. **Jour d'envoi du résumé** calculé sur la date UTC de l'horloge.
7. **Aucun mail réel émis** : adaptateurs éprouvés avec `fetch` et transport factices ; non essayés contre Graph ni un serveur SMTP.

## Critères de sortie de l'epic
- [x] `pnpm verifier` passe
- [x] Graph et SMTP derrière le port `Notification` ; aucun envoi hors du port
- [x] Trois règles, délais et destinataires par rôle paramétrables ; résumé hebdomadaire optionnel ; chaque utilisateur coupe ses alertes
- [x] Mails : titre et lien seulement, retours à la ligne neutralisés ; secrets jamais dans les erreurs ni les journaux
- [x] Échec d'envoi rejoué, pas de doublon

## Bilan
- `pnpm verifier` : 1 210 tests, 0 violation dependency-cruiser. Livré en un lot (L1) : port `Notification` et doubles en mémoire, domaine `notifications.ts`, évaluation des règles, gabarits `fr`, 5 use cases, adaptateurs Graph/SMTP/Aucune, stockage fichiers (réglages, préférences, journal d'envoi), planificateur, 5 routes, deux cartes du Paramétrage.
- **Audit indépendant fait** : fusion possible après corrections, appliquées : lien `decide_pour` choisi par `requisAvant` (et plus le premier), ADR déjà tranchés exclus de « revue proche » et « dossier incomplet », verrou de processus entre route, planificateur et double clic, marquage du journal protégé (clés retenues en mémoire, passage arrêté), journal illisible signalé (`journal_envois_illisible`), adresse refusée marquée au lieu d'être rejouée, identifiants mal formés refusés (`a..b`) et adresses complètes acceptées, 404 Graph classé indisponible, erreurs de l'écran en `role=alert`, groupe des destinataires étiqueté ; 12 tests ajoutés. Restent : refus d'adresse jamais ré-essayé (compté seulement), écran muet sur la cause en mode `aucun`, journal relu à chaque destinataire, caractères de direction (U+202E) non filtrés dans les titres.
- **Dette / écarts assumés**
  1. Aucun envoi réel essayé (hypothèse 7) ; pas de test de parcours Playwright des cartes.
  2. Annuaire saisi en texte, sans import ni lien avec l'IdP.
  3. Pas de désinscription par lien dans le mail (le pied renvoie au Paramétrage).
  4. Planificateur dans le processus de l'API (hypothèse 5) ; pas de fenêtre horaire d'envoi (un mail peut partir la nuit).
  5. Branche dérivée de `develop-cadre` : E09 et E10 (non fusionnées) touchent `composition.ts`, `routes.ts`, `permissions.ts`, `erreur.ts`, `main.ts`, `configuration.ts` ; conflits de fusion triviaux attendus.
