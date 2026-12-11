# UX-E15-F10 · Le hub crée l'application Entra d'un client

**Epic** : UX-E15 · **Périmètre** : `infrastructure/hub` (création, suppression, fiche), README · **LLD** : § 2.4 ter · **État** : développée (tests verts), Graph réel non éprouvé

> Demande du porteur du 11 décembre 2026 : « autant automatiser, ça évitera les erreurs ». Lors de l'essai sur Mac, l'appli Cadre d'un
> client a été créée à la main en neuf écrans du portail (redirection, secret, scope, cinq rôles, revendication `email`, version du jeton,
> attribution obligatoire) ; chaque oubli donnait une erreur différente (AADSTS50011, 70011, 7000215, jeton sans adresse…).

## Story

En tant qu'opérateur, quand je crée un client dans le hub, je veux que son application Entra soit créée et réglée automatiquement, pour
n'avoir rien à saisir dans le portail Azure et ne plus faire d'erreur de configuration.

## Règles

| RG | Règle |
| --- | --- |
| RG-APP-01 | Par défaut, le hub crée l'application ; une case « application existante » garde la saisie manuelle (client_id + secret). |
| RG-APP-02 | L'application créée porte exactement le réglage du README (§ 2) : redirection `<url>/auth/retour`, scope `acces`, cinq rôles (`architecte`, `decideur`, `porteur`, `lecteur`, `responsable_production`), `email` dans le jeton d'accès, jeton v2, attribution obligatoire. |
| RG-APP-03 | Le secret de l'application est généré par Entra, chiffré aussitôt par SOPS dans les secrets du client ; il n'est jamais affiché, journalisé ni écrit en clair. |
| RG-APP-04 | Le descripteur est rempli par le hub : `client_id` = `audience` = l'ID d'application, `scopes` = `openid profile email offline_access api://<id>/acces`, `issuer` = `CADRE_HUB_CIAM_ISSUER`. |
| RG-APP-05 | Le hub ne touche que les applications qu'il a créées (droit `Application.ReadWrite.OwnedBy`, il en est propriétaire). |
| RG-APP-06 | Tout ou rien : si une étape échoue après la création de l'application, le hub la supprime et n'écrit rien dans le registre. |
| RG-APP-07 | Un premier architecte (adresse d'un compte qui existe déjà dans le tenant, dans les domaines du client) reçoit le rôle `architecte` à la création ; sans lui, personne ne pourrait ouvrir l'écran Utilisateurs. |
| RG-APP-08 | Supprimer le client supprime aussi son application (corbeille Entra, récupérable 30 jours), seulement si le hub l'a créée. |
| RG-APP-09 | Chaque étape est journalisée (client, ID d'application, étape), jamais un secret. |

## Critères d'acceptation

- [ ] Créer un client dans le hub produit une stack où l'on se connecte avec le premier architecte, sans rien faire dans le portail Azure
      (sauf l'éventuel consentement, voir LLD § 2.4 ter, question Q6).
- [ ] Une erreur Graph au milieu de la création ne laisse ni application orpheline ni client à moitié écrit.
- [ ] Le hub refuse de modifier ou supprimer une application qu'il n'a pas créée.
- [ ] Annuaire `memoire` : la création est simulée (ID fictifs), pour l'essai sans tenant.
- [ ] Tests sans réseau (client HTTP factice) : appels dans l'ordre, compensation, aucun secret dans le journal ni dans la fiche.
