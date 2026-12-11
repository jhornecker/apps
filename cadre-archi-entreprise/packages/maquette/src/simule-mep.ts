/**
 * Mises en production et comité de mise en production : SIMULÉ en maquette (aucun use case ni route côté vrai serveur : une LLD Opus
 * définira l'objet release, le type d'instance et le lien avec les non-conformités). L'état vit dans le navigateur, avec le reste de la maquette.
 * Les routes sont `/api/simule/mep/*` ; le faux serveur les sert avant les routes réelles (voir `serveur.ts`).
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

const TITRES: Record<string, string> = { 'INI-001': 'Portail self-service distributeurs', 'INI-004': 'Facturation électronique', 'INI-006': 'Référentiel client unique' }
const LOTS: Record<string, string> = { 'INI-001-L1': 'Commande en ligne', 'INI-001-L2': 'Suivi et facturation', 'INI-004-L1': 'Émission des factures structurées' }

type Reponse = { statut: number; corps: unknown }
const ok = (corps: unknown): Reponse => ({ statut: 200, corps })
const erreur = (statut: number, code: string): Reponse => ({ statut, corps: { erreur: { code } } })

export const creerSimuleMep = () => {
  const complets = (ini: string): DocumentLie[] => (['hld', 'securite', 'conformite'] as const).map((type) => ({ type, url: `https://confluence.exemple.fr/pages/${type}-${ini.toLowerCase()}`, libelle: `${type}-${ini}`, par: 'a.durand', le: '2026-12-05' }))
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
  const vueRelease = (r: Release) => ({
    ...r,
    titreInitiative: TITRES[r.initiative] ?? r.initiative,
    titreLot: r.lot === null ? null : (LOTS[r.lot] ?? r.lot),
    dateSeance: seances.find((s) => s.id === r.seance)?.date ?? null,
    documents: (['hld', 'securite', 'conformite'] as const).map((type) => ({ type, fourni: docsDe(r.initiative).some((d) => d.type === type) })),
    nc: ncs.find((n) => n.release === r.id)?.id ?? null,
  })
  const bloquantes = (ini: string): NcMep[] => ncs.filter((n) => n.initiative === ini && n.bloquante && !n.levee)

  const appeler = (methode: string, chemin: string, corps: unknown): Reponse => {
    const c = (corps ?? {}) as Record<string, unknown>
    const m = (motif: RegExp): RegExpExecArray | null => motif.exec(chemin)
    let r: RegExpExecArray | null
    if (methode === 'GET' && (r = m(/^\/initiatives\/([^/]+)$/))) {
      const ini = r[1] ?? ''
      return ok({
        documents: (['hld', 'securite', 'conformite'] as const).map((type) => ({ type, lien: docsDe(ini).find((d) => d.type === type) ?? null })),
        releases: releases.filter((x) => x.initiative === ini).map(vueRelease),
        ncs: ncs.filter((n) => n.initiative === ini),
        lots: Object.entries(LOTS).filter(([id]) => id.startsWith(`${ini}-`)).map(([id, titre]) => ({ id, titre })),
        seances,
      })
    }
    if (methode === 'PUT' && (r = m(/^\/initiatives\/([^/]+)\/documents$/))) {
      const ini = r[1] ?? ''
      const type = c['type'] as TypeDocument
      const url = String(c['url'] ?? '')
      if (!['hld', 'securite', 'conformite'].includes(type)) return erreur(400, 'validation')
      if (!/^https:\/\/\S+$/.test(url)) return erreur(400, 'url_invalide')
      const autres = docsDe(ini).filter((d) => d.type !== type)
      documents.set(ini, [...autres, { type, url, libelle: String(c['libelle'] ?? '').trim() || url, par: 'a.durand', le: '2026-12-11' }])
      return ok({ ok: true })
    }
    if (methode === 'GET' && chemin === '/seances') return ok({ seances: seances.map((s) => ({ ...s, nombre: releases.filter((x) => x.seance === s.id).length })) })
    if (methode === 'GET' && (r = m(/^\/seances\/([^/]+)$/))) {
      const s = seances.find((x) => x.id === r?.[1])
      if (s === undefined) return erreur(404, 'introuvable')
      return ok({ seance: s, releases: releases.filter((x) => x.seance === s.id).map(vueRelease), inscriptibles: releases.filter((x) => x.seance === null).map(vueRelease) })
    }
    if (methode === 'POST' && chemin === '/releases') {
      const ini = String(c['initiative'] ?? '')
      const version = String(c['version'] ?? '').trim()
      if (TITRES[ini] === undefined || version === '') return erreur(400, 'validation')
      if (releases.some((x) => x.initiative === ini && x.version === version)) return erreur(409, 'version_deja_utilisee')
      const seance = (c['seance'] as string | null | undefined) ?? null
      if (seance !== null && bloquantes(ini).length > 0) return erreur(409, 'nc_bloquante_ouverte')
      const id = `REL-${String(++compteurRelease).padStart(3, '0')}`
      releases = [...releases, { id, initiative: ini, lot: (c['lot'] as string | null | undefined) ?? null, version, prevue: (c['prevue'] as string | null | undefined) ?? null, reelle: null, seance, decision: null, commentaire: String(c['commentaire'] ?? '') }]
      return ok({ id })
    }
    if (methode === 'POST' && (r = m(/^\/releases\/([^/]+)$/))) {
      const cible = releases.find((x) => x.id === r?.[1])
      if (cible === undefined) return erreur(404, 'introuvable')
      if ('seance' in c && c['seance'] !== null && c['seance'] !== cible.seance && bloquantes(cible.initiative).some((n) => n.release !== cible.id)) return erreur(409, 'nc_bloquante_ouverte')
      releases = releases.map((x) => (x.id === cible.id ? { ...x, ...(c as Partial<Release>), id: x.id, initiative: x.initiative, decision: ('seance' in c && c['seance'] !== x.seance) ? null : x.decision } : x))
      return ok({ id: cible.id })
    }
    if (methode === 'POST' && (r = m(/^\/seances\/([^/]+)\/decision$/))) {
      const cible = releases.find((x) => x.id === c['release'] && x.seance === r?.[1])
      const decision = c['decision'] as DecisionComite
      if (cible === undefined || !['validee', 'rejetee', 'reportee'].includes(decision)) return erreur(400, 'validation')
      const nc = c['nc'] as { intitule?: string; description?: string; bloquante?: boolean } | undefined
      if (decision === 'rejetee' && (nc?.intitule ?? '').trim() === '') return erreur(400, 'nc_obligatoire_au_rejet')
      releases = releases.map((x) => (x.id === cible.id ? { ...x, decision } : x))
      if (decision === 'rejetee' && nc !== undefined) ncs = [...ncs, { id: `NC-${String(++compteurNc).padStart(3, '0')}`, initiative: cible.initiative, release: cible.id, intitule: String(nc.intitule).trim(), description: String(nc.description ?? '').trim().slice(0, 2000), bloquante: nc.bloquante === true, levee: false }]
      return ok({ ok: true })
    }
    if (methode === 'POST' && (r = m(/^\/ncs\/([^/]+)\/qualifier$/))) {
      if (!ncs.some((n) => n.id === r?.[1] && !n.levee) || typeof c['bloquante'] !== 'boolean') return erreur(400, 'validation')
      ncs = ncs.map((n) => (n.id === r?.[1] ? { ...n, bloquante: c['bloquante'] === true } : n))
      return ok({ ok: true })
    }
    if (methode === 'POST' && (r = m(/^\/ncs\/([^/]+)\/lever$/))) {
      if (!ncs.some((n) => n.id === r?.[1])) return erreur(404, 'introuvable')
      ncs = ncs.map((n) => (n.id === r?.[1] ? { ...n, levee: true } : n))
      return ok({ ok: true })
    }
    return erreur(404, 'maquette_non_disponible')
  }
  return { appeler }
}
