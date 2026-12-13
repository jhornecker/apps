import { h, type Brut } from '../html.ts'
import { nomApplication } from '../annuaire/applications.ts'
import { champCsrf, page, type Operateur } from './commun.ts'

export type ValeursFormulaire = {
  nom: string
  code: string
  url: string
  fuseau: string
  langue: string
  domaines: string[]
  domaineNouveau: string
  /** `auto` : le hub crée l'application Entra (défaut) ; `existante` : client_id et secret saisis. */
  appli: 'auto' | 'existante'
  premierArchitecte: string
  idpClientId: string
  architecture: boolean
  paliers: number[]
  mcp: boolean
  assistantFournisseur: string
  assistantModele: string
  donneesDepart: string
  pilote: string
  topologie: string
}

export const PALIERS_PROPOSES = [25, 50, 100, 250, 500] as const

/** Hébergement proposé d'office : celui du spawner de la plateforme (CADRE_SPAWNER_PILOTE, posé par Terraform en mode lambda-ecs). */
const piloteParDefaut = (): string => {
  const p = process.env['CADRE_SPAWNER_PILOTE']
  return p === 'ecs' || p === 'kubernetes' || p === 'compose' ? p : 'compose'
}

export const valeursParDefaut = (): ValeursFormulaire => ({
  nom: '',
  code: '',
  url: '',
  fuseau: 'Europe/Paris',
  langue: 'fr',
  domaines: [],
  domaineNouveau: '',
  appli: 'auto',
  premierArchitecte: '',
  idpClientId: '',
  architecture: true,
  paliers: [25, 50],
  mcp: false,
  assistantFournisseur: 'aucun',
  assistantModele: '',
  donneesDepart: 'aucun',
  pilote: piloteParDefaut(),
  topologie: 'separee',
})

/** Sections de la maquette : sert à nommer ce qui reste à corriger dans la barre du bas. */
export const SECTIONS = {
  identite: 'identité',
  domaines: 'domaines autorisés',
  connexion: 'connexion',
  offre: 'offre',
  donnees: 'données de départ',
  hebergement: 'hébergement',
  secrets: 'secrets',
} as const
export type Section = keyof typeof SECTIONS

export type ErreursFormulaire = {
  /** Messages par champ (clé = nom du champ du formulaire). */
  readonly champs: Readonly<Record<string, readonly string[]>>
  /** Messages propres à un domaine saisi (puce rouge). */
  readonly domaines: Readonly<Record<string, string>>
  readonly general: readonly string[]
  /** Bandeau d'échec Entra (maquette 13) : titre en gras, détail ensuite. */
  readonly bandeau?: { readonly titre: string; readonly detail: string }
}

export const SANS_ERREUR: ErreursFormulaire = { champs: {}, domaines: {}, general: [] }

const SECTION_DU_CHAMP: Readonly<Record<string, Section>> = {
  nom: 'identite',
  code: 'identite',
  url: 'identite',
  fuseau: 'identite',
  langue: 'identite',
  domaines: 'domaines',
  idpClientId: 'connexion',
  premierArchitecte: 'connexion',
  architecture: 'offre',
  paliers: 'offre',
  mcp: 'offre',
  assistant: 'offre',
  donneesDepart: 'donnees',
  pilote: 'hebergement',
  topologie: 'hebergement',
  secretOidc: 'secrets',
  secretAssistant: 'secrets',
}

export const sectionDuChamp = (champ: string): Section | undefined => SECTION_DU_CHAMP[champ]

const compter = (e: ErreursFormulaire): number => Object.values(e.champs).reduce((n, l) => n + l.length, 0) + Object.keys(e.domaines).length + e.general.length

const sectionsEnErreur = (e: ErreursFormulaire): string[] => {
  const s = new Set<Section>()
  for (const [champ, l] of Object.entries(e.champs)) {
    const x = SECTION_DU_CHAMP[champ]
    if (l.length > 0 && x !== undefined) s.add(x)
  }
  if (Object.keys(e.domaines).length > 0) s.add('domaines')
  return [...s].map((x) => SECTIONS[x])
}

const erreursDe = (e: ErreursFormulaire, champ: string): Brut => h`${(e.champs[champ] ?? []).map((m) => h`<div class="err">${m.charAt(0).toUpperCase()}${m.slice(1)}</div>`)}`
const classeErreur = (e: ErreursFormulaire, champ: string): string => ((e.champs[champ]?.length ?? 0) > 0 ? ' erreur' : '')

const option = (type: 'radio' | 'checkbox', nom: string, valeur: string, libelle: string, coche: boolean, extra = ''): Brut =>
  h`<label class="opt${extra}"><input type="${type}" name="${nom}" value="${valeur}"${coche ? ' checked' : ''}>${libelle}</label>`

export type ArgsFormulaire = {
  readonly valeurs: ValeursFormulaire
  readonly erreurs: ErreursFormulaire
  readonly operateur: Operateur
  readonly csrf: string
  readonly dev: boolean
  readonly domaineBase: string
}

export const vueFormulaire = (a: ArgsFormulaire): Brut => {
  const v = a.valeurs
  const e = a.erreurs
  const n = compter(e)
  const nomAffiche = v.nom !== '' ? v.nom : '<nom>'
  const codeAffiche = v.code !== '' ? v.code : '<code>'
  const urlAffichee = (v.url !== '' ? (/^https?:\/\//i.test(v.url) ? v.url : `https://${v.url}`) : `https://${codeAffiche}.${a.domaineBase}`).replace(/\/+$/, '')
  const erreurDomaines = (e.champs['domaines']?.length ?? 0) > 0 || Object.keys(e.domaines).length > 0
  const contenu = h`
<div class="titre-form"><h1>Nouveau client</h1><span class="sec petit">Aucun secret n'est écrit dans la fiche : seulement des références.</span></div>
<form id="creation" method="post" action="/clients" autocomplete="off">${champCsrf(a.csrf)}
<button class="cache" type="submit" name="act" value="creer" tabindex="-1" aria-hidden="true">Créer et lancer</button>
${e.bandeau !== undefined ? h`<div class="card bandeau-erreur"><b>${e.bandeau.titre}</b> <span class="sec">${e.bandeau.detail}</span></div>` : ''}${e.general.map((m) => h`<div class="card bandeau-erreur"><b>${m}</b></div>`)}
<div class="g">
<div class="col">
<div class="card c"><h2><span class="n">1</span>Identité</h2><div class="r r2">
<div><label for="nom">Nom</label><input class="in${classeErreur(e, 'nom')}" id="nom" name="nom" value="${v.nom}" maxlength="300" placeholder="Brico Démo">${erreursDe(e, 'nom')}</div>
<div><label for="code">Code (a-z, 0-9, tiret)</label><input class="in mono${classeErreur(e, 'code')}" id="code" name="code" value="${v.code}" maxlength="30" placeholder="brico-demo" spellcheck="false">${erreursDe(e, 'code')}</div>
<div><label for="url">URL proposée</label><input class="in mono${classeErreur(e, 'url')}" id="url" name="url" value="${v.url}" placeholder="<code>.${a.domaineBase}" spellcheck="false">${erreursDe(e, 'url')}</div>
<div class="r r2"><div><label for="fuseau">Fuseau</label><input class="in${classeErreur(e, 'fuseau')}" id="fuseau" name="fuseau" value="${v.fuseau}">${erreursDe(e, 'fuseau')}</div>
<div><label for="langue">Langue</label><select class="in" id="langue" name="langue"><option value="fr"${v.langue === 'fr' ? ' selected' : ''}>Français</option><option value="en"${v.langue === 'en' ? ' selected' : ''}>English</option></select></div></div></div></div>

<div class="card c"><h2><span class="n">2</span>Domaines de messagerie autorisés</h2>
<div class="in chips${erreurDomaines ? ' erreur' : ''}">${v.domaines.map((d) => h`<input type="hidden" name="domaine" value="${d}"><button class="chip${e.domaines[d] !== undefined ? ' ko' : ''}" type="submit" name="act" value="${`retirer:${d}`}" formnovalidate aria-label="Retirer ${d}">${d} ×</button>`)}<input class="ajout" name="domaine_nouveau" value="${v.domaineNouveau}" placeholder="ajouter…" aria-label="Ajouter un domaine" spellcheck="false"><button class="btn petit-btn" type="submit" name="act" value="ajouter" formnovalidate>Ajouter</button></div>
${Object.entries(e.domaines).map(([d, m]) => h`<div class="err">${d} : ${m}</div>`)}${erreursDe(e, 'domaines')}
<div class="hint">Au moins un domaine. Réglé ici par l'opérateur seulement ; le client le voit en lecture seule. Un domaine appartient à un seul client.</div></div>

<div class="card c bloc-connexion"><h2><span class="n">3</span>Connexion (Entra)</h2>
<div class="choix-appli">${option('radio', 'appli', 'auto', 'Créer l\'application dans Entra (recommandé)', v.appli === 'auto', ' appli-auto')}${option('radio', 'appli', 'existante', 'Application existante', v.appli === 'existante', ' appli-existante')}</div>
<div class="bloc-auto"><div class="r r2">
<div><label for="premierArchitecte">Premier architecte</label><input class="in${classeErreur(e, 'premierArchitecte')}" id="premierArchitecte" name="premierArchitecte" type="email" value="${v.premierArchitecte}" maxlength="254" placeholder="prenom.nom@domaine" spellcheck="false">${erreursDe(e, 'premierArchitecte')}
<div class="hint">Compte déjà présent dans le tenant, dans les domaines du client. Il reçoit le rôle Architecte et pourra inviter les autres depuis Cadre.</div></div>
<div><span class="lib">Application qui sera créée</span><div class="mono">${nomApplication(nomAffiche, codeAffiche)}</div>
<div class="hint">Redirection ${urlAffichee}/auth/retour · scope acces · 5 rôles · adresse dans le jeton · attribution obligatoire · secret créé et chiffré par le hub.</div></div></div>
<div class="hint">Rien à saisir dans le portail Azure. Seul reste le consentement d'un administrateur, proposé sur la fiche du client.</div></div>
<div class="bloc-existante"><div class="r r2">
<div><label for="idpClientId">Application (client_id)</label><input class="in mono${classeErreur(e, 'idpClientId')}" id="idpClientId" name="idpClientId" value="${v.idpClientId}" placeholder="22222222-2222-2222-2222-222222222222" spellcheck="false">${erreursDe(e, 'idpClientId')}</div>
<div><label for="secretOidc">Secret de l'application</label><input class="in mono${classeErreur(e, 'secretOidc')}" id="secretOidc" name="secretOidc" type="password" autocomplete="new-password" placeholder="••••••••••••••••">${erreursDe(e, 'secretOidc')}</div></div>
<div class="hint">Audience et scopes sont déduits du client_id (api://&lt;client_id&gt;/acces). L'application doit suivre le README § 2 ; le hub ne la modifiera ni ne la supprimera.</div></div></div>

<div class="card c"><h2><span class="n">4</span>Offre</h2><div class="r r2">
<div><span class="lib">Extensions</span>${option('checkbox', 'architecture', '1', 'Architecture', v.architecture, ' coche')}${erreursDe(e, 'architecture')}</div>
<div><span class="lib">Paliers de licence</span>${PALIERS_PROPOSES.map((p) => option('checkbox', 'palier', String(p), String(p), v.paliers.includes(p)))}${erreursDe(e, 'paliers')}</div>
<div><span class="lib">MCP</span>${option('radio', 'mcp', '0', 'Désactivé', !v.mcp)}${option('radio', 'mcp', '1', 'Activé', v.mcp)}${erreursDe(e, 'mcp')}</div>
<div><label for="assistantFournisseur">Assistant IA : fournisseur, modèle</label><div class="rangee"><select class="in" id="assistantFournisseur" name="assistantFournisseur"><option value="aucun"${v.assistantFournisseur === 'aucun' ? ' selected' : ''}>Aucun</option><option value="openai"${v.assistantFournisseur === 'openai' ? ' selected' : ''}>OpenAI</option><option value="anthropic"${v.assistantFournisseur === 'anthropic' ? ' selected' : ''}>Anthropic</option></select><input class="in" name="assistantModele" value="${v.assistantModele}" placeholder="modèle" aria-label="Modèle de l'assistant"></div>${erreursDe(e, 'assistant')}</div></div></div>
</div>

<div class="col">
<div class="card c"><h2><span class="n">5</span>Données de départ</h2>${option('radio', 'donneesDepart', 'aucun', 'Aucune', v.donneesDepart === 'aucun')}${option('radio', 'donneesDepart', 'demo-assurance', 'Démo assurance', v.donneesDepart === 'demo-assurance')}${option('radio', 'donneesDepart', 'demo-hopital', 'Démo hôpital', v.donneesDepart === 'demo-hopital')}${erreursDe(e, 'donneesDepart')}</div>
<div class="card c"><h2><span class="n">6</span>Hébergement</h2><div>${option('radio', 'pilote', 'compose', 'VM (Docker Compose)', v.pilote === 'compose')}${option('radio', 'pilote', 'kubernetes', 'Kubernetes', v.pilote === 'kubernetes')}${option('radio', 'pilote', 'ecs', 'AWS ECS Fargate', v.pilote === 'ecs')}</div>
<span class="lib">Topologie Kubernetes</span><div>${option('radio', 'topologie', 'separee', 'Séparée (recommandé)', v.topologie === 'separee')}${option('radio', 'topologie', 'groupee', 'Groupée', v.topologie === 'groupee')}</div>
<div class="avert"><b>Si vous choisissez « groupée » :</b> le rendu perd l'interdiction de sortie sur le réseau, car il partage le pod de l'API. Réservé aux petits clients et aux démonstrations.</div>${erreursDe(e, 'pilote')}${erreursDe(e, 'topologie')}</div>
<div class="card c"><h2><span class="n">7</span>Secrets</h2>
<div><label for="secretAssistant">Clé du fournisseur d'assistant IA</label><input class="in mono${classeErreur(e, 'secretAssistant')}" id="secretAssistant" name="secretAssistant" type="password" autocomplete="new-password" placeholder="••••••••••••••••">${erreursDe(e, 'secretAssistant')}</div>
<div class="hint">Jamais réaffichée après l'enregistrement. Rangée chiffrée, hors de la fiche.${n > 0 ? ' Ressaisissez-la : elle n\'est jamais renvoyée au navigateur.' : ''}</div></div>
<div class="card c info-carte"><h2>Ce qui va se passer</h2>
<div class="sec bloc-auto">1. Le hub crée l'application Entra « ${nomApplication(nomAffiche, codeAffiche)} » et donne le rôle Architecte à ${v.premierArchitecte !== '' ? v.premierArchitecte : 'l\'adresse saisie'}. 2. Il écrit la fiche et le secret chiffré. 3. Le spawner crée la stack dédiée. Si l'étape 1 échoue, rien n'est créé.</div>
<div class="sec bloc-existante">1. Le hub écrit la fiche et les secrets chiffrés. 2. Le spawner crée la stack dédiée. L'application Entra existante n'est pas modifiée.</div></div>
</div></div></form>`
  const barre = h`<div class="barre"><span class="etat">${n > 0 ? `${String(n)} ${n > 1 ? 'erreurs' : 'erreur'} à corriger : ${sectionsEnErreur(e).join(', ')}.` : 'Prêt : le client sera créé puis lancé par le spawner.'}</span><a class="btn" href="/">Annuler</a><button class="btn p" type="submit" form="creation" name="act" value="creer">Créer et lancer</button></div>`
  return page({ titre: 'Nouveau client', operateur: a.operateur, csrf: a.csrf, dev: a.dev, contenu, dense: true, barre })
}
