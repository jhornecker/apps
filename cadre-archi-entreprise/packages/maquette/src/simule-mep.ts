/**
 * Mises en production et comité de mise en production : SIMULÉ en maquette (aucun use case ni route côté vrai serveur : une LLD Opus
 * définira l'objet release, le type d'instance et le lien avec les non-conformités). L'état vit dans le navigateur, avec le reste de la maquette.
 * Les routes sont `/api/simule/mep/*` ; le faux serveur les sert avant les routes réelles (voir `serveur.ts`).
 *
 * La simulation tient les règles que le front ne calcule pas (état d'une release, blocage de l'inscription, gestes permis) et les droits
 * provisoires du backlog UX-E16 (Q2 ouverte) : documents et releases par l'architecte ou le porteur (RG-MEP-012, F02) ; inscription, décision,
 * requalification et levée par l'architecte ou le décideur (F03, F04) ; le lecteur ne fait que lire. Refus : 403 `non_autorise`, comme le vrai serveur.
 */
export type TypeDocument = 'hld' | 'securite' | 'conformite'
export type DocumentLie = { type: TypeDocument; url: string; libelle: string; par: string; le: string }
export type DecisionComite = 'validee' | 'rejetee' | 'reportee'
export type Release = {
  id: string; initiative: string; lot: string | null; version: string; prevue: string | null; reelle: string | null
  seance: string | null; decision: DecisionComite | null; commentaire: string
}
export type NcMep = { id: string; initiative: string; release: string; intitule: string; description: string; bloquante: boolean; levee: boolean }
export type Seance = { id: string; date: string }

const TYPES: readonly TypeDocument[] = ['hld', 'securite', 'conformite']
const DECISIONS: readonly DecisionComite[] = ['validee', 'rejetee', 'reportee']
const TITRES: Record<string, string> = { 'INI-001': 'Portail self-service distributeurs', 'INI-004': 'Facturation électronique', 'INI-006': 'Référentiel client unique' }
const LOTS: Record<string, string> = { 'INI-001-L1': 'Commande en ligne', 'INI-001-L2': 'Suivi et facturation', 'INI-004-L1': 'Émission des factures structurées' }
const AUJOURDHUI = '2026-12-11'
const peut = { documents: ['architecte', 'porteur'], releases: ['architecte', 'porteur'], comite: ['architecte', 'decideur'] } as const

type Reponse = { statut: number; corps: unknown }
const ok = (corps: unknown): Reponse => ({ statut: 200, corps })
const erreur = (statut: number, code: string): Reponse => ({ statut, corps: { erreur: { code } } })
const texte = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim().length <= max ? v.trim() : null)
const dateOuNul = (v: unknown): string | null | undefined => (v === null || v === undefined || v === '' ? null : typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined)
/** RG-MEP-014 : https seulement, sans identifiants, longueur bornée. */
const urlValide = (v: unknown): v is string => {
  if (typeof v !== 'string' || v.length > 2000 || /\s/.test(v)) return false
  try {
    const u = new URL(v)
    return u.protocol === 'https:' && u.hostname !== '' && u.username === '' && u.password === ''
  } catch {
    return false
  }
}

export const creerSimuleMep = () => {
  const complets = (ini: string): DocumentLie[] => TYPES.map((type) => ({ type, url: `https://confluence.exemple.fr/pages/${type}-${ini.toLowerCase()}`, libelle: `${type}-${ini}`, par: 'a.durand', le: '2026-12-05' }))
  const documents = new Map<string, DocumentLie[]>([
    ['INI-004', complets('INI-004')],
    ['INI-006', complets('INI-006')],
    ['INI-001', [
      { type: 'hld', url: 'https://confluence.exemple.fr/pages/hld-portail-distributeurs', libelle: 'HLD-Portail-distributeurs-v0.9', par: 'a.durand', le: '2026-12-03' },
      { type: 'securite', url: 'https://confluence.exemple.fr/pages/formulaire-securite-ini-001', libelle: 'Formulaire-securite-INI-001', par: 'a.durand', le: '2026-12-04' },
    ]],
  ])
  const seances: Seance[] = [
    { id: 'COMEP-2027-01', date: '2027-01-12' }, { id: 'COMEP-2027-03', date: '2027-03-02' }, { id: 'COMEP-2027-04', date: '2027-04-13' },
  ]
  let releases: Release[] = [
    { id: 'REL-001', initiative: 'INI-001', lot: 'INI-001-L1', version: 'v1.0', prevue: '2027-01-26', reelle: '2027-01-26', seance: 'COMEP-2027-01', decision: 'validee', commentaire: '' },
    { id: 'REL-002', initiative: 'INI-001', lot: 'INI-001-L1', version: 'v1.1', prevue: '2027-03-16', reelle: null, seance: 'COMEP-2027-03', decision: 'rejetee', commentaire: '' },
    { id: 'REL-003', initiative: 'INI-001', lot: null, version: 'v2.0', prevue: '2027-06-15', reelle: null, seance: null, decision: null, commentaire: '' },
    { id: 'REL-004', initiative: 'INI-004', lot: 'INI-004-L1', version: 'v3.2', prevue: '2027-03-18', reelle: null, seance: 'COMEP-2027-03', decision: 'validee', commentaire: '' },
    { id: 'REL-006', initiative: 'INI-004', lot: 'INI-004-L1', version: 'v3.3', prevue: '2027-03-30', reelle: null, seance: 'COMEP-2027-03', decision: null, commentaire: '' },
    { id: 'REL-005', initiative: 'INI-006', lot: null, version: 'v1.0', prevue: '2027-03-25', reelle: null, seance: 'COMEP-2027-03', decision: 'reportee', commentaire: '' },
  ]
  let ncs: NcMep[] = [{ id: 'NC-012', initiative: 'INI-001', release: 'REL-002', intitule: 'Formulaire de conformité RGPD absent', description: 'Le formulaire de conformité (RGPD, etc.) n\'a pas été fourni au comité : le traitement des données des distributeurs n\'est pas documenté.', bloquante: true, levee: false }]
  let compteurRelease = 6
  let compteurNc = 12

  const docsDe = (ini: string): DocumentLie[] => documents.get(ini) ?? []
  /** RG-MEP-042 : une non-conformité bloquante ouverte de l'initiative refuse toute inscription. */
  const bloqueePar = (ini: string): string | null => ncs.find((n) => n.initiative === ini && n.bloquante && !n.levee)?.id ?? null
  /** RG-MEP-032 : inscrire ou retirer tant que la release n'est pas décidée (une release reportée se réinscrit). */
  const reinscriptible = (r: Release): boolean => r.decision === null || r.decision === 'reportee'
  const vueRelease = (r: Release) => ({
    ...r,
    titreInitiative: TITRES[r.initiative] ?? r.initiative,
    titreLot: r.lot === null ? null : (LOTS[r.lot] ?? r.lot),
    dateSeance: seances.find((s) => s.id === r.seance)?.date ?? null,
    /** RG-MEP-023 : l'état se calcule ici, jamais dans le front. */
    etat: r.decision ?? (r.seance === null ? 'pas_inscrite' : 'a_valider'),
    inscriptible: (r.seance === null || r.decision === 'reportee') && bloqueePar(r.initiative) === null,
    decidable: r.seance !== null && r.decision === null,
    documents: TYPES.map((type) => ({ type, fourni: docsDe(r.initiative).some((d) => d.type === type) })),
    nc: ncs.find((n) => n.release === r.id)?.id ?? null,
  })
  /** Champs d'une release saisis par le formulaire (liste blanche) ; `undefined` si l'un est invalide. */
  const champsRelease = (ini: string, c: Record<string, unknown>, avant?: Release): Omit<Release, 'id' | 'initiative' | 'seance' | 'decision'> | undefined => {
    const version = texte(c['version'] ?? avant?.version, 40)
    const lot = c['lot'] === undefined ? (avant?.lot ?? null) : c['lot']
    const prevue = dateOuNul(c['prevue'] === undefined ? avant?.prevue : c['prevue'])
    const reelle = dateOuNul(c['reelle'] === undefined ? avant?.reelle : c['reelle'])
    const commentaire = texte(c['commentaire'] ?? avant?.commentaire ?? '', 500)
    if (version === null || version === '' || commentaire === null || prevue === undefined || reelle === undefined) return undefined
    if (lot !== null && (typeof lot !== 'string' || LOTS[lot] === undefined || !lot.startsWith(`${ini}-`))) return undefined
    return { version, lot, prevue, reelle, commentaire }
  }

  const appeler = (methode: string, chemin: string, corps: unknown, role = 'architecte', personne = 'a.durand'): Reponse => {
    const c = (typeof corps === 'object' && corps !== null ? corps : {}) as Record<string, unknown>
    const m = (motif: RegExp): RegExpExecArray | null => motif.exec(chemin)
    const a = (droit: keyof typeof peut): boolean => (peut[droit] as readonly string[]).includes(role)
    let r: RegExpExecArray | null
    if (methode === 'GET' && (r = m(/^\/initiatives\/([A-Z0-9-]+)$/))) {
      const ini = r[1] ?? ''
      return ok({
        documents: TYPES.map((type) => ({ type, lien: docsDe(ini).find((d) => d.type === type) ?? null })),
        releases: releases.filter((x) => x.initiative === ini).map(vueRelease),
        ncs: ncs.filter((n) => n.initiative === ini),
        lots: Object.entries(LOTS).filter(([id]) => id.startsWith(`${ini}-`)).map(([id, titre]) => ({ id, titre })),
        seances,
        bloqueePar: bloqueePar(ini),
        gestes: { documents: a('documents'), releases: a('releases'), inscrire: a('comite'), ncs: a('comite') },
      })
    }
    if (methode === 'PUT' && (r = m(/^\/initiatives\/([A-Z0-9-]+)\/documents$/))) {
      if (!a('documents')) return erreur(403, 'non_autorise')
      const ini = r[1] ?? ''
      const type = c['type'] as TypeDocument
      const libelle = texte(c['libelle'] ?? '', 200)
      if (TITRES[ini] === undefined || !TYPES.includes(type) || libelle === null) return erreur(400, 'validation')
      if (!urlValide(c['url'])) return erreur(400, 'url_invalide')
      const url = c['url']
      documents.set(ini, [...docsDe(ini).filter((d) => d.type !== type), { type, url, libelle: libelle || url, par: personne, le: AUJOURDHUI }])
      return ok({ ok: true })
    }
    if (methode === 'GET' && chemin === '/seances') return ok({ seances: seances.map((s) => ({ ...s, nombre: releases.filter((x) => x.seance === s.id).length })), courante: 'COMEP-2027-03' })
    if (methode === 'GET' && (r = m(/^\/seances\/([A-Z0-9-]+)$/))) {
      const s = seances.find((x) => x.id === r?.[1])
      if (s === undefined) return erreur(404, 'objet_introuvable')
      return ok({
        seance: s,
        releases: releases.filter((x) => x.seance === s.id).map(vueRelease),
        inscriptibles: releases.filter((x) => x.seance !== s.id && (x.seance === null || x.decision === 'reportee')).map(vueRelease),
        gestes: { inscrire: a('comite'), decider: a('comite') },
      })
    }
    if (methode === 'POST' && chemin === '/releases') {
      if (!a('releases')) return erreur(403, 'non_autorise')
      const ini = String(c['initiative'] ?? '')
      const champs = TITRES[ini] === undefined ? undefined : champsRelease(ini, c)
      if (champs === undefined) return erreur(400, 'validation')
      if (releases.some((x) => x.initiative === ini && x.version === champs.version)) return erreur(409, 'version_deja_utilisee')
      const seance = c['seance'] ?? null
      if (seance !== null) {
        if (!a('comite')) return erreur(403, 'non_autorise')
        if (!seances.some((s) => s.id === seance)) return erreur(400, 'validation')
        if (bloqueePar(ini) !== null) return erreur(409, 'nc_bloquante_ouverte')
      }
      const id = `REL-${String(++compteurRelease).padStart(3, '0')}`
      releases = [...releases, { id, initiative: ini, ...champs, seance: seance as string | null, decision: null }]
      return ok({ id })
    }
    if (methode === 'POST' && (r = m(/^\/releases\/([A-Z0-9-]+)$/))) {
      const cible = releases.find((x) => x.id === r?.[1])
      if (cible === undefined) return erreur(404, 'objet_introuvable')
      const seance = 'seance' in c ? (c['seance'] ?? null) : cible.seance
      const changeSeance = seance !== cible.seance
      const formulaire = Object.keys(c).some((k) => k !== 'seance' && k !== 'initiative')
      if ((formulaire && !a('releases')) || (changeSeance && !a('comite'))) return erreur(403, 'non_autorise')
      const champs = formulaire ? champsRelease(cible.initiative, c, cible) : cible
      if (champs === undefined || (seance !== null && !seances.some((s) => s.id === seance))) return erreur(400, 'validation')
      if (releases.some((x) => x.id !== cible.id && x.initiative === cible.initiative && x.version === champs.version)) return erreur(409, 'version_deja_utilisee')
      if (changeSeance && !reinscriptible(cible)) return erreur(409, 'release_decidee')
      if (changeSeance && seance !== null && bloqueePar(cible.initiative) !== null) return erreur(409, 'nc_bloquante_ouverte')
      const { version, lot, prevue, reelle, commentaire } = champs
      releases = releases.map((x) => (x.id === cible.id ? { ...x, version, lot, prevue, reelle, commentaire, seance: seance as string | null, decision: changeSeance ? null : x.decision } : x))
      return ok({ id: cible.id })
    }
    if (methode === 'POST' && (r = m(/^\/seances\/([A-Z0-9-]+)\/decision$/))) {
      if (!a('comite')) return erreur(403, 'non_autorise')
      const cible = releases.find((x) => x.id === c['release'] && x.seance === r?.[1])
      const decision = c['decision'] as DecisionComite
      if (cible === undefined || !DECISIONS.includes(decision)) return erreur(400, 'validation')
      if (cible.decision !== null) return erreur(409, 'release_decidee')
      const nc = (typeof c['nc'] === 'object' && c['nc'] !== null ? c['nc'] : {}) as Record<string, unknown>
      const intitule = texte(nc['intitule'] ?? '', 200)
      const description = texte(nc['description'] ?? '', 2000)
      if (decision === 'rejetee' && (intitule === null || intitule === '' || description === null)) return erreur(400, 'nc_obligatoire_au_rejet')
      releases = releases.map((x) => (x.id === cible.id ? { ...x, decision } : x))
      if (decision === 'rejetee') ncs = [...ncs, { id: `NC-${String(++compteurNc).padStart(3, '0')}`, initiative: cible.initiative, release: cible.id, intitule: intitule ?? '', description: description ?? '', bloquante: nc['bloquante'] === true, levee: false }]
      return ok({ ok: true })
    }
    if (methode === 'POST' && (r = m(/^\/ncs\/([A-Z0-9-]+)\/(qualifier|lever)$/))) {
      if (!a('comite')) return erreur(403, 'non_autorise')
      const id = r[1]
      if (!ncs.some((n) => n.id === id && !n.levee)) return erreur(404, 'objet_introuvable')
      if (r[2] === 'lever') ncs = ncs.map((n) => (n.id === id ? { ...n, levee: true } : n))
      else if (typeof c['bloquante'] !== 'boolean') return erreur(400, 'validation')
      else ncs = ncs.map((n) => (n.id === id ? { ...n, bloquante: c['bloquante'] === true } : n))
      return ok({ ok: true })
    }
    return erreur(404, 'maquette_non_disponible')
  }
  return { appeler }
}
