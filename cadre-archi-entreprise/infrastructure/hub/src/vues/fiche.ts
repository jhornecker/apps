import { h, type Brut, type Fragment } from '../html.ts'
import type { Personne } from '../annuaire/port.ts'
import type { EntreeJournal } from '../journal.ts'
import type { AppliEntra, Sauvegarde, VueClient } from '../registre.ts'
import type { Descripteur, Etat } from '../spawner.ts'
import { champCsrf, CLASSE_POINT, formaterDate, formaterDateCourte, formaterMemoire, formaterOctets, ilYa, LIBELLE_BRIQUE, page, pastilleEtat, type Operateur } from './commun.ts'

export const ONGLETS = [
  ['resume', 'Résumé', ''],
  ['domaines', 'Domaines', '/domaines'],
  ['personnes', 'Personnes', '/personnes'],
  ['sauvegardes', 'Sauvegardes', '/sauvegardes'],
  ['journal', 'Journal', '/journal'],
] as const
export type Onglet = (typeof ONGLETS)[number][0]

export type ClientComplet = VueClient & { readonly d: Descripteur }

export type Commun = {
  readonly c: ClientComplet
  readonly operateur: Operateur
  readonly csrf: string
  readonly dev: boolean
  readonly maintenant: Date
}

const etatEffectif = (c: ClientComplet): Etat['etat'] => c.etat?.etat ?? 'en-attente'

const entete = (c: ClientComplet, actif: Onglet): Brut => h`
<div class="fil"><a href="/">Clients</a> › ${c.d.nom}</div>
<div class="fiche-tete"><h1>${c.d.nom}</h1>${pastilleEtat(etatEffectif(c))}<span class="sec">Version ${c.etat?.version_installee ?? c.d.version}</span><a class="fiche-url" href="${c.d.url}" target="_blank" rel="noopener noreferrer">${c.d.url} ↗</a></div>
<div class="tabs">${ONGLETS.map(([id, libelle, chemin]) => h`<a class="tab${id === actif ? ' a' : ''}" href="/clients/${c.code}${chemin}">${libelle}</a>`)}</div>`

const enveloppe = (a: Commun, onglet: Onglet, corps: Fragment, voile?: Fragment): Brut =>
  page({ titre: a.c.d.nom, operateur: a.operateur, csrf: a.csrf, dev: a.dev, contenu: h`${entete(a.c, onglet)}${corps}`, ...(voile !== undefined ? { voile } : {}) })

const post = (a: Commun, chemin: string, corps: Fragment): Brut => h`<form method="post" action="/clients/${a.c.code}${chemin}">${champCsrf(a.csrf)}${corps}</form>`

/** Messages après une action (redirection avec `?demande=`) : liste fermée, jamais de texte libre venu de l'URL. */
export const AVIS: Readonly<Record<string, string>> = {
  creer: 'Client créé : le spawner prépare la stack. L\'état se met à jour dès qu\'il l\'a remontée.',
  arreter: 'Demande d\'arrêt déposée : le spawner l\'applique.',
  demarrer: 'Demande de démarrage déposée : le spawner l\'applique.',
  appliquer: 'Demande d\'application déposée : le spawner (re)déploie la stack puis contrôle que chaque brique répond.',
  sauvegarder: 'Demande de sauvegarde déposée : le spawner l\'applique.',
  'mettre-a-jour': 'Demande de mise à jour déposée : une sauvegarde est faite avant le changement de version.',
  supprimer: 'Demande de suppression déposée.',
  'supprimer-appli': 'Demande de suppression déposée. L\'application Entra du client est supprimée (corbeille Entra, récupérable 30 jours).',
  'supprimer-appli-echec': 'Demande de suppression déposée, mais la suppression de l\'application Entra a échoué : à retirer à la main dans Entra (détail dans la console du hub).',
  domaines: 'Domaines enregistrés : le spawner réapplique la stack du client.',
}

const avis = (cle: string | undefined): Brut | '' => (cle !== undefined && cle in AVIS ? h`<div class="card bandeau-info">${AVIS[cle] ?? ''}</div>` : '')

const sauvegardeDe = (c: ClientComplet): string => (c.etat?.derniere_sauvegarde !== undefined ? formaterDate(c.etat.derniere_sauvegarde.quand) : 'aucune')

export type ArgsResume = Commun & {
  readonly versionCible: string | undefined
  readonly demande?: string | undefined
  /** Application Entra créée par le hub pour ce client (`appli-entra.json`), s'il y en a une. */
  readonly appli?: AppliEntra | undefined
  /** `creee` juste après la création (`?appli=creee`). */
  readonly avisAppli?: string | undefined
  /** Tenant Entra du hub ; absent en mode mémoire : le bouton de consentement est alors désactivé. */
  readonly tenant?: string | undefined
}

/** `7f3c…e21a` : début et fin de l'identifiant. */
export const abregerId = (id: string): string => (id.length > 12 ? `${id.slice(0, 4)}…${id.slice(-4)}` : id)

export const lienConsentement = (tenant: string, appId: string): string => `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/adminconsent?client_id=${encodeURIComponent(appId)}`
export const lienEntra = (appId: string): string => `https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/~/Overview/appId/${encodeURIComponent(appId)}`

/** Le hub ne peut pas lire le consentement dans Entra : « à donner » jusqu'à ce que l'opérateur déclare l'avoir donné (bouton). */
const carteAppli = (a: ArgsResume): Brut | '' => {
  const x = a.appli
  if (x === undefined) return ''
  return h`<div class="card p carte-entra"><h2>Application Entra</h2>
<div class="kv"><div><div class="sec petit">Nom</div>${x.nom}</div>
<div><div class="sec petit">ID d'application</div><span class="mono" title="${x.appId}">${abregerId(x.appId)}</span></div>
<div><div class="sec petit">Créée</div>${x.creeeParHub ? 'par le hub, le ' : 'le '}${formaterDateCourte(x.creeeLe)}</div>
<div><div class="sec petit">Secret</div>expire le ${formaterDateCourte(x.secretExpire).slice(0, 10)}</div>
<div><div class="sec petit">Consentement</div>${x.consentementLe !== undefined ? h`<span class="pill ok">donné le ${formaterDateCourte(x.consentementLe).slice(0, 10)}</span>` : h`<span class="pill att">à donner</span>`}</div>
<div><div class="sec petit">Premier architecte</div>${x.premierArchitecte}</div></div>
<div class="rangee">${a.tenant !== undefined ? h`<a class="btn p" href="${lienConsentement(a.tenant, x.appId)}" target="_blank" rel="noopener noreferrer">Donner le consentement (admin du tenant)</a>` : h`<span class="btn p off" aria-disabled="true" title="Mode développement : aucun tenant">Donner le consentement (admin du tenant)</span>`}${x.consentementLe === undefined ? post(a, '/consentement', h`<button class="btn" type="submit">J'ai donné le consentement</button>`) : ''}<a class="btn" href="${lienEntra(x.appId)}" target="_blank" rel="noopener noreferrer">Ouvrir dans Entra</a></div>
<div class="hint">Le lien ouvre la page Microsoft de consentement : un administrateur du tenant l'accepte une fois. Sans lui, personne ne peut se connecter. Après l'acceptation, Microsoft renvoie vers l'adresse du client et Cadre peut afficher {&quot;erreur&quot;:&quot;connexion_invalide&quot;} : c'est normal, le consentement est donné. Revenez ici et cliquez sur « J'ai donné le consentement ».</div></div>`
}

export const contenuResume = (a: ArgsResume): Brut => {
  const { c, maintenant } = a
  const d = c.d
  const pilote = c.etat?.pilote ?? d.pilote ?? 'compose'
  const e = c.etat
  const plusRecente = a.versionCible !== undefined && a.versionCible !== (e?.version_installee ?? d.version)
  const lignes = (e?.briques ?? []).map(
    (b) => h`<tr><td>${b.nom}</td><td><span class="dot${CLASSE_POINT[b.etat]}"></span> ${LIBELLE_BRIQUE[b.etat]}${b.detail !== undefined ? h`<div class="sec petit">${b.detail}</div>` : ''}</td><td class="sec">${b.etat === 'desactivee' ? 'hors de l\'offre' : ilYa(b.controle, maintenant)}</td></tr>`,
  )
  const avisAppli = a.appli !== undefined && a.appli.consentementLe === undefined && a.avisAppli === 'creee' ? h`<div class="card bandeau-info"><b>Application Entra créée.</b> Il reste une étape : un administrateur du tenant donne le consentement (bouton dans la carte « Application Entra »).</div>` : ''
  return h`
${avisAppli}${avisAppli === '' ? avis(a.demande) : ''}
${e?.derniere_erreur !== undefined ? h`<div class="card bandeau-erreur"><b>Dernière erreur du spawner (${formaterDate(e.derniere_erreur.quand)}).</b> <span class="sec">${e.derniere_erreur.message}</span></div>` : ''}
<div class="grille-fiche">
<div class="pile">
<div class="card p"><h2>Santé des briques</h2>
<table><tr><th>Brique</th><th>État</th><th>Dernier contrôle</th></tr>${lignes.length > 0 ? lignes : h`<tr><td colspan="3" class="sec">Aucun état remonté : le spawner n'a pas encore traité ce client.</td></tr>`}</table></div>
${carteAppli(a)}
<div class="card p"><h2>Ressources et hébergement</h2>
<div class="kv"><div><div class="sec petit">Pilote</div>${pilote === 'compose' ? h`VM compose, projet <span class="mono">cadre-${c.code}</span>` : pilote === 'ecs' ? h`AWS ECS Fargate, services <span class="mono">cadre-${c.code}-*</span>` : h`Kubernetes, namespace <span class="mono">cadre-${c.code}</span>, ${d.kubernetes.topologie === 'groupee' ? 'groupée' : 'séparée'}`}</div>
<div><div class="sec petit">Mémoire de l'api</div>${formaterMemoire(d.ressources.memoire_api)}</div>
<div><div class="sec petit">Processeur de l'api</div>${d.ressources.cpu_api.replace('.', ',')} cœur</div>
<div><div class="sec petit">Disque du référentiel</div>${e?.disque_referentiel_octets !== undefined ? `${formaterOctets(e.disque_referentiel_octets)} utilisés` : 'Non mesuré'}</div></div></div>
</div>
<div class="pile">
<div class="card p carte-version"><h2>Version</h2><div>Installée : <b>${e?.version_installee ?? d.version}</b></div>
<div class="sec">${plusRecente ? 'Une version plus récente existe. ' : ''}Une sauvegarde est faite avant la mise à jour.</div>
${
  plusRecente && a.versionCible !== undefined
    ? post(a, '/mettre-a-jour', h`<input type="hidden" name="version" value="${a.versionCible}"><button class="btn p" type="submit">Mettre à jour vers ${a.versionCible}</button>`)
    : post(a, '/mettre-a-jour', h`<div class="vers"><input class="in mono" name="version" required pattern="[A-Za-z0-9_][A-Za-z0-9_.\\-]{0,127}" placeholder="2026.12.18" aria-label="Version cible" autocomplete="off"><button class="btn" type="submit">Mettre à jour</button></div>`)
}</div>
<div class="card p carte-actions"><h2>Actions</h2><div class="sec">Dernière sauvegarde : ${sauvegardeDe(c)}</div>
<div class="rangee">${d.etat === 'arrete' ? post(a, '/demarrer', h`<button class="btn" type="submit">Démarrer</button>`) : post(a, '/arreter', h`<button class="btn" type="submit">Arrêter</button>`)}${post(a, '/appliquer', h`<button class="btn" type="submit">Appliquer / Réessayer</button>`)}${post(a, '/sauvegarder', h`<button class="btn" type="submit">Sauvegarder maintenant</button>`)}</div></div>
<div class="card p danger"><h2>Zone dangereuse</h2><div class="sec">Supprimer un client est irréversible. Une sauvegarde est faite d'abord.</div><a class="btn d" href="/clients/${c.code}/supprimer">Supprimer ce client…</a></div>
</div></div>`
}

export const vueResume = (a: ArgsResume): Brut => enveloppe(a, 'resume', contenuResume(a))

/** Fenêtre de suppression, SANS JavaScript : page dédiée, la fiche reste visible sous un voile. Le bouton se grise par CSS (`:invalid`). */
export const vueSuppression = (a: ArgsResume & { readonly erreur?: string | undefined }): Brut => {
  const { c } = a
  const voile = h`<div class="voile"></div><div class="card modale" role="dialog" aria-modal="true" aria-labelledby="titre-suppression"><h2 id="titre-suppression">Supprimer ${c.d.nom} ?</h2>
<div class="quoi">Cette action est <b>irréversible</b> : les conteneurs, les volumes et les secrets de ce client seront effacés.</div>
<div class="sauvegarde"><b>La sauvegarde est faite d'abord.</b><div class="mono">referentiel-${c.code}-AAAAMMJJTHHMMSSZ.tar.gz</div><div class="sec">Conservée après la suppression.</div></div>
<form method="post" action="/clients/${c.code}/supprimer">${champCsrf(a.csrf)}
${a.erreur !== undefined ? h`<div class="erreur-form">${a.erreur}</div>` : ''}
<label for="confirmation">Pour confirmer, retapez le code du client : <span class="mono">${c.code}</span></label>
<input class="in" id="confirmation" name="confirmation" required pattern="${c.code}" autocomplete="off" autofocus spellcheck="false">
<div class="hint">Le bouton reste grisé tant que le code n'est pas identique.</div>
<div class="actions"><a class="btn" href="/clients/${c.code}">Annuler</a><button class="btn dp" type="submit">Sauvegarder et supprimer</button></div></form></div>`
  return enveloppe(a, 'resume', contenuResume(a), voile)
}

export type ArgsDomaines = Commun & { readonly erreurs: readonly string[]; readonly demande?: string | undefined; readonly saisie?: string | undefined }

export const vueDomaines = (a: ArgsDomaines): Brut => {
  const domaines = a.c.d.domaines_autorises
  return enveloppe(
    a,
    'domaines',
    h`${avis(a.demande)}
<div class="card p"><h2>Domaines de messagerie autorisés</h2>
<p class="sec">Une adresse est admise si son domaine est l'un d'eux ou un de ses sous-domaines. Réglé ici par l'opérateur seulement ; le client le voit en lecture seule. Un domaine appartient à un seul client ; les messageries grand public sont refusées.</p>
<div class="in chips${a.erreurs.length > 0 ? ' erreur' : ''}">${domaines.map((d) => h`${domaines.length > 1 ? post(a, '/domaines', h`<input type="hidden" name="action" value="retirer"><input type="hidden" name="domaine" value="${d}"><button class="chip" type="submit" aria-label="Retirer ${d}">${d} ×</button>`) : h`<span class="chip">${d}</span>`}`)}</div>
${a.erreurs.map((m) => h`<div class="err">${m}</div>`)}
<div class="formulaire-inline">${post(a, '/domaines', h`<input type="hidden" name="action" value="ajouter"><div class="rangee"><input class="in mono" name="domaine" required placeholder="it.exemple.fr" aria-label="Domaine à ajouter" value="${a.saisie ?? ''}" autocomplete="off"><button class="btn" type="submit">Ajouter</button></div>`)}</div>
<div class="hint">Au moins un domaine est exigé. L'API du client refuse à la connexion toute adresse hors de cette liste.</div></div>`,
  )
}

export type ArgsPersonnes = Commun & { readonly personnes: readonly Personne[] | undefined; readonly erreur?: string | undefined }

const NOMS_ROLES: Readonly<Record<string, string>> = { architecte: 'architecte', decideur: 'décideur', responsable_production: 'responsable de la production', porteur: 'porteur', lecteur: 'lecteur' }

export const vuePersonnes = (a: ArgsPersonnes): Brut => {
  const sansRole = a.personnes?.filter((p) => p.role === null).length ?? 0
  return enveloppe(
    a,
    'personnes',
    h`<div class="sec journal-intro">Comptes du CIAM dont l'adresse est dans les domaines du client, avec leur rôle sur l'application du client. Lecture seule : les rôles se gèrent par Cadre (Paramétrage &gt; Utilisateurs), par un architecte du client.</div>
${a.erreur !== undefined ? h`<div class="card bandeau-erreur"><b>Annuaire indisponible.</b> <span class="sec">${a.erreur}</span></div>` : ''}
${sansRole > 0 ? h`<div class="card bandeau-info"><b>${String(sansRole)} ${sansRole > 1 ? 'personnes' : 'personne'} sans rôle</b> <span class="sec">: arrivée${sansRole > 1 ? 's' : ''} par le SSO, à qualifier par un architecte du client.</span></div>` : ''}
${
  a.personnes === undefined
    ? ''
    : h`<div class="card rogne"><table><tr><th>Nom</th><th>Adresse</th><th>Rôle</th></tr>
${a.personnes.length === 0 ? h`<tr><td colspan="3" class="vide">Aucune personne dans les domaines de ce client.</td></tr>` : ''}
${[...a.personnes].sort((x, y) => (x.role === null ? 0 : 1) - (y.role === null ? 0 : 1) || x.nom.localeCompare(y.nom, 'fr')).map((p) => h`<tr><td><b>${p.nom}</b></td><td class="mono">${p.adresse}</td><td>${p.role === null ? h`<span class="pill att">sans rôle</span>` : h`<span class="pill ar">${NOMS_ROLES[p.role] ?? p.role}</span>`}</td></tr>`)}</table></div>
<div class="legende">${String(a.personnes.length)} ${a.personnes.length > 1 ? 'personnes' : 'personne'}.</div>`
}`,
  )
}

export type ArgsSauvegardes = Commun & { readonly sauvegardes: readonly Sauvegarde[]; readonly demande?: string | undefined }

export const vueSauvegardes = (a: ArgsSauvegardes): Brut =>
  enveloppe(
    a,
    'sauvegardes',
    h`${avis(a.demande)}
<div class="entete journal-intro"><div class="sec">Archives du référentiel, rangées par le spawner (tar.gz). Elles survivent à la suppression du client.</div>${post(a, '/sauvegarder', h`<button class="btn p" type="submit">Sauvegarder maintenant</button>`)}</div>
<div class="card rogne"><table><tr><th>Fichier</th><th>Date</th><th>Taille</th></tr>
${a.sauvegardes.length === 0 ? h`<tr><td colspan="3" class="vide">Aucune sauvegarde.</td></tr>` : ''}
${a.sauvegardes.map((s) => h`<tr><td class="mono">${s.fichier}</td><td>${s.quand !== undefined ? formaterDate(s.quand) : '—'}</td><td>${formaterOctets(s.octets)}</td></tr>`)}</table></div>`,
  )

const ACTIONS: Readonly<Record<string, string>> = {
  creation: 'Création',
  sauvegarde: 'Sauvegarde',
  'mise-a-jour': 'Mise à jour',
  arret: 'Arrêt',
  demarrage: 'Démarrage',
  suppression: 'Suppression',
  application: 'Application',
  consentement: 'Consentement Entra',
  domaines: 'Changement de domaines',
  'personne.inviter': 'Invitation d\'une personne',
  'personne.role': 'Changement de rôle',
  'personne.retirer': 'Retrait d\'accès',
  'personne.refus': 'Demande refusée',
}

const qui = (e: EntreeJournal): string => {
  switch (e.qui.type) {
    case 'operateur':
      return `${e.qui.nom ?? e.qui.id} (opérateur)`
    case 'cadre':
      return `Cadre, par ${e.qui.id}`
    case 'planificateur':
      return 'Planificateur'
    case 'hub':
      return 'Hub'
  }
}

export const tableJournal = (entrees: readonly EntreeJournal[], avecClient: boolean): Brut => h`<div class="card rogne"><table><tr><th class="col-quand">Quand</th><th class="col-qui">Qui</th>${avecClient ? h`<th>Client</th>` : ''}<th class="col-action">Action</th><th>Détail</th></tr>
${entrees.length === 0 ? h`<tr><td colspan="${avecClient ? '5' : '4'}" class="vide">Aucune entrée.</td></tr>` : ''}
${entrees.map((e) => h`<tr><td>${formaterDate(e.quand)}</td><td>${qui(e)}</td>${avecClient ? h`<td class="mono">${e.client}</td>` : ''}<td><b>${ACTIONS[e.action] ?? e.action}</b></td><td>${e.detail}</td></tr>`)}</table></div>`

export const LIMITE_JOURNAL = 200

export type ArgsJournal = Commun & { readonly entrees: readonly EntreeJournal[] }

/** `entrees` : celles du client, de la plus récente à la plus ancienne. */
export const vueJournal = (a: ArgsJournal): Brut =>
  enveloppe(
    a,
    'journal',
    h`<div class="sec journal-intro">Qui a fait quoi, et quand. Aucune valeur de secret n'est jamais écrite ici.</div>
${tableJournal(a.entrees.slice(0, LIMITE_JOURNAL), false)}
<div class="pied-journal"><span>${String(Math.min(a.entrees.length, LIMITE_JOURNAL))} ${a.entrees.length > 1 ? 'entrées' : 'entrée'} sur ${String(a.entrees.length)}</span><span>Le journal ne peut être ni modifié ni effacé depuis le hub.</span></div>`,
  )

export const vueJournalGeneral = (a: { readonly operateur: Operateur; readonly csrf: string; readonly dev: boolean; readonly entrees: readonly EntreeJournal[] }): Brut =>
  page({
    titre: 'Journal',
    operateur: a.operateur,
    csrf: a.csrf,
    dev: a.dev,
    contenu: h`<div class="fil"><a href="/">Clients</a> › Journal du hub</div><h1>Journal du hub</h1>
<div class="sec journal-intro">Toutes les actions, tous clients (y compris supprimés). Aucune valeur de secret n'est jamais écrite ici.</div>
${tableJournal(a.entrees.slice(0, LIMITE_JOURNAL), true)}
<div class="pied-journal"><span>${String(Math.min(a.entrees.length, LIMITE_JOURNAL))} entrées sur ${String(a.entrees.length)}</span><span>Le journal ne peut être ni modifié ni effacé depuis le hub.</span></div>`,
  })
