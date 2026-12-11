import { h, type Brut } from '../html.ts'
import { champCsrf, page, type Operateur } from './commun.ts'

export type ValeursFormulaire = {
  nom: string
  code: string
  url: string
  fuseau: string
  langue: string
  domaines: string[]
  domaineNouveau: string
  idpClientId: string
  idpAudience: string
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

export const valeursParDefaut = (): ValeursFormulaire => ({
  nom: '',
  code: '',
  url: '',
  fuseau: 'Europe/Paris',
  langue: 'fr',
  domaines: [],
  domaineNouveau: '',
  idpClientId: '',
  idpAudience: '',
  architecture: true,
  paliers: [25, 50],
  mcp: false,
  assistantFournisseur: 'aucun',
  assistantModele: '',
  donneesDepart: 'aucun',
  pilote: 'compose',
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
  idpAudience: 'connexion',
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
  const erreurDomaines = (e.champs['domaines']?.length ?? 0) > 0 || Object.keys(e.domaines).length > 0
  const contenu = h`
<div class="titre-form"><h1>Nouveau client</h1><span class="sec petit">Aucun secret n'est écrit dans la fiche : seulement des références.</span></div>
<form id="creation" method="post" action="/clients" autocomplete="off">${champCsrf(a.csrf)}
<button class="cache" type="submit" name="act" value="creer" tabindex="-1" aria-hidden="true">Créer et lancer</button>
${e.general.map((m) => h`<div class="card bandeau-erreur"><b>${m}</b></div>`)}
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

<div class="card c"><h2><span class="n">3</span>Connexion (Entra External ID)</h2><div class="r r2">
<div><label for="idpClientId">Application (client_id)</label><input class="in mono${classeErreur(e, 'idpClientId')}" id="idpClientId" name="idpClientId" value="${v.idpClientId}" placeholder="cadre-<code>" spellcheck="false">${erreursDe(e, 'idpClientId')}</div>
<div><label for="idpAudience">Audience</label><input class="in mono${classeErreur(e, 'idpAudience')}" id="idpAudience" name="idpAudience" value="${v.idpAudience}" placeholder="cadre-<code>-api" spellcheck="false">${erreursDe(e, 'idpAudience')}</div></div>
<div class="hint">Les rôles de Cadre (architecte, décideur, porteur, lecteur) sont les rôles d'application de cette application.</div></div>

<div class="card c"><h2><span class="n">4</span>Offre</h2><div class="r r2">
<div><span class="lib">Extensions</span>${option('checkbox', 'architecture', '1', 'Architecture', v.architecture, ' coche')}${erreursDe(e, 'architecture')}</div>
<div><span class="lib">Paliers de licence</span>${PALIERS_PROPOSES.map((p) => option('checkbox', 'palier', String(p), String(p), v.paliers.includes(p)))}${erreursDe(e, 'paliers')}</div>
<div><span class="lib">MCP</span>${option('radio', 'mcp', '0', 'Désactivé', !v.mcp)}${option('radio', 'mcp', '1', 'Activé', v.mcp)}${erreursDe(e, 'mcp')}</div>
<div><label for="assistantFournisseur">Assistant IA : fournisseur, modèle</label><div class="rangee"><select class="in" id="assistantFournisseur" name="assistantFournisseur"><option value="aucun"${v.assistantFournisseur === 'aucun' ? ' selected' : ''}>Aucun</option><option value="openai"${v.assistantFournisseur === 'openai' ? ' selected' : ''}>OpenAI</option><option value="anthropic"${v.assistantFournisseur === 'anthropic' ? ' selected' : ''}>Anthropic</option></select><input class="in" name="assistantModele" value="${v.assistantModele}" placeholder="modèle" aria-label="Modèle de l'assistant"></div>${erreursDe(e, 'assistant')}</div></div></div>
</div>

<div class="col">
<div class="card c"><h2><span class="n">5</span>Données de départ</h2>${option('radio', 'donneesDepart', 'aucun', 'Aucune', v.donneesDepart === 'aucun')}${option('radio', 'donneesDepart', 'demo-assurance', 'Démo assurance', v.donneesDepart === 'demo-assurance')}${option('radio', 'donneesDepart', 'demo-hopital', 'Démo hôpital', v.donneesDepart === 'demo-hopital')}${erreursDe(e, 'donneesDepart')}</div>
<div class="card c"><h2><span class="n">6</span>Hébergement</h2><div>${option('radio', 'pilote', 'compose', 'VM (Docker Compose)', v.pilote === 'compose')}${option('radio', 'pilote', 'kubernetes', 'Kubernetes', v.pilote === 'kubernetes')}</div>
<span class="lib">Topologie Kubernetes</span><div>${option('radio', 'topologie', 'separee', 'Séparée (recommandé)', v.topologie === 'separee')}${option('radio', 'topologie', 'groupee', 'Groupée', v.topologie === 'groupee')}</div>
<div class="avert"><b>Si vous choisissez « groupée » :</b> le rendu perd l'interdiction de sortie sur le réseau, car il partage le pod de l'API. Réservé aux petits clients et aux démonstrations.</div>${erreursDe(e, 'pilote')}${erreursDe(e, 'topologie')}</div>
<div class="card c"><h2><span class="n">7</span>Secrets</h2><div class="r r2">
<div><label for="secretOidc">Secret de l'application (CIAM)</label><input class="in mono${classeErreur(e, 'secretOidc')}" id="secretOidc" name="secretOidc" type="password" autocomplete="new-password" placeholder="••••••••••••••••">${erreursDe(e, 'secretOidc')}</div>
<div><label for="secretAssistant">Clé du fournisseur d'assistant IA</label><input class="in mono${classeErreur(e, 'secretAssistant')}" id="secretAssistant" name="secretAssistant" type="password" autocomplete="new-password" placeholder="••••••••••••••••">${erreursDe(e, 'secretAssistant')}</div></div>
<div class="hint">Jamais réaffichés après l'enregistrement : pour en changer, saisissez-en un nouveau. Rangés chiffrés, hors de la fiche.${n > 0 ? ' Ressaisissez-les : ils ne sont jamais renvoyés au navigateur.' : ''}</div></div>
<div class="card c info-carte"><h2>Ce qui va se passer</h2><div class="sec">Le hub écrit la fiche et demande au spawner de créer la stack dédiée. Le client est joignable sur son adresse quand les quatre briques répondent.</div></div>
</div></div></form>`
  const barre = h`<div class="barre"><span class="etat">${n > 0 ? `${String(n)} ${n > 1 ? 'erreurs' : 'erreur'} à corriger : ${sectionsEnErreur(e).join(', ')}.` : 'Prêt : le client sera créé puis lancé par le spawner.'}</span><a class="btn" href="/">Annuler</a><button class="btn p" type="submit" form="creation" name="act" value="creer">Créer et lancer</button></div>`
  return page({ titre: 'Nouveau client', operateur: a.operateur, csrf: a.csrf, dev: a.dev, contenu, dense: true, barre })
}
