import { describe, expect, it } from 'vitest'
import { EcrivainClasseurMemoire, EcrivainCsvMemoire, LecteurClasseurMemoire, exporterListe, LIGNES_EXPORT_MAX, type EntreeExporterListe } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Export de la liste des initiatives (LLD initiative-enjeu-tags § 2.5) : le serveur refait la liste, garde les colonnes demandées.
const ENJ = (id: string, surcharge: object = {}) => objets.enjeu({ id, titre: `Enjeu ${id}`, ...surcharge })
const depsExport = (m: Monde) => ({ ...m.deps, ecrivain: new EcrivainClasseurMemoire(), ecrivainCsv: new EcrivainCsvMemoire() })
const lireXlsx = (octets: Uint8Array) => {
  const r = new LecteurClasseurMemoire().lire(octets)
  if (!r.ok) throw new Error('classeur illisible')
  return r.valeur.feuilles
}
const lireCsv = (octets: Uint8Array): unknown => JSON.parse(Array.from(octets, (c) => String.fromCodePoint(c)).join(''))
const monter = async (roles: Parameters<typeof monde>[0] = ['lecteur']) => {
  const m = monde(roles)
  await m.poser(
    ENJ('ENJ-01', { niveau: 'strategique' }), ENJ('ENJ-02', { liens: [{ type: 'repond_a', cible: 'ENJ-01' }] }),
    objets.gap({ liens: [{ type: 'sert', cible: 'ENJ-01', couverture: null }] }),
    objets.initiative({ id: 'INI-001', titre: 'Portail distributeur', sponsor: 'DSI', tags: ['Impact : finance', 'Impact : ops', 'Data : produit'], liens: [{ type: 'sert', cible: 'ENJ-02', couverture: null }, { type: 'vise', cible: 'G-03', niveau: 'reduit' }] }),
    objets.initiative({ id: 'INI-002', titre: 'Refonte contrats', statut: 'en_instruction', tags: ['Impact : finance'] }),
    objets.initiative({ id: 'INI-003', titre: '=HYPERLINK("x")', tags: ['Data : client'] }),
  )
  return m
}
const base: EntreeExporterListe = { type: 'initiative', format: 'xlsx', colonnes: ['id', 'titre', 'statut', 'sponsor', 'enjeux_servis', 'tag:Impact'] }

describe('exporterListe', () => {
  it('écrit les libellés de l’écran (statut, origine, catégorie, portefeuille), pas les codes', async () => {
    const m = await monter()
    const r = await exporterListe({ ...depsExport(m), portefeuilles: { lire: async () => ({ parametrage: { portefeuilles: [{ code: 'parcours', libelle: 'Parcours patient' }] }, erreur: null, source: 'fichier' }) } as never })({ ...base, format: 'csv', colonnes: ['statut', 'origine', 'categorie', 'portefeuille'] })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const [, ...lignes] = lireCsv(r.valeur.contenu) as unknown[][]
    expect(lignes[1]?.[0]).toBe('En instruction')
    for (const l of lignes) expect(l.every((c) => c === null || !/^[a-z]+(_[a-z]+)+$/.test(String(c)))).toBe(true)
  })

  it('xlsx : une feuille `initiatives`, en-têtes français, colonnes dans l’ordre reçu, enjeux servis en codes, valeurs de la famille jointes', async () => {
    const m = await monter()
    const r = await exporterListe(depsExport(m))(base)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur).toMatchObject({ nom: 'initiatives-2026-11-29.xlsx', lignes: 3 })
    expect(lireXlsx(r.valeur.contenu)).toEqual([{
      nom: 'initiatives',
      lignes: [
        ['Identifiant', 'Titre', 'Statut', 'Sponsor', 'Enjeux servis', 'Impact'],
        ['INI-001', 'Portail distributeur', 'Brouillon', 'DSI', 'O1.1, S1', 'finance, ops'],
        ['INI-002', 'Refonte contrats', 'En instruction', null, '', 'finance'],
        ['INI-003', '=HYPERLINK("x")', 'Brouillon', null, '', null],
      ],
    }])
  })

  it('csv : mêmes lignes, type et nom csv', async () => {
    const m = await monter()
    const r = await exporterListe(depsExport(m))({ ...base, format: 'csv', colonnes: ['id', 'tag:Data'] })
    expect(r.ok && r.valeur).toMatchObject({ nom: 'initiatives-2026-11-29.csv', type: 'text/csv; charset=utf-8', lignes: 3 })
    expect(r.ok && lireCsv(r.valeur.contenu)).toEqual([['Identifiant', 'Data'], ['INI-001', 'produit'], ['INI-002', null], ['INI-003', 'client']])
  })

  it('applique les filtres de la liste : statut, colonne, enjeu (direct et via gap), tags (OU dans la famille, ET entre familles), recherche', async () => {
    const m = await monter()
    const ids = async (extra: object) => {
      const r = await exporterListe(depsExport(m))({ ...base, colonnes: ['id'], ...extra } as never)
      if (!r.ok) throw new Error(JSON.stringify(r.erreur))
      return lireXlsx(r.valeur.contenu)[0]?.lignes.slice(1).map((l) => l[0])
    }
    expect(await ids({ statut: 'en_instruction' })).toEqual(['INI-002'])
    expect(await ids({ filtres: { sponsor: 'DSI' } })).toEqual(['INI-001'])
    expect(await ids({ enjeu: 'ENJ-02' })).toEqual(['INI-001'])
    expect(await ids({ enjeu: 'ENJ-01' })).toEqual(['INI-001'])
    expect(await ids({ tags: [{ famille: 'impact', valeurs: ['FINANCE'] }] })).toEqual(['INI-001', 'INI-002'])
    expect(await ids({ tags: [{ famille: 'Impact', valeurs: ['ops'] }, { famille: 'Data', valeurs: ['produit', 'client'] }] })).toEqual(['INI-001'])
    expect(await ids({ recherche: 'refonte' })).toEqual(['INI-002'])
    expect(await ids({ recherche: 'ini-003' })).toEqual(['INI-003'])
  })

  it('refuse une colonne inconnue (clé exotique, nom de famille vide), des colonnes vides ou trop nombreuses, un type autre qu’initiative', async () => {
    const m = await monter()
    const e = exporterListe(depsExport(m))
    expect(await e({ ...base, colonnes: ['id', 'corps'] })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'colonnes', detail: 'colonne_inconnue' } })
    expect(await e({ ...base, colonnes: ['tag:'] })).toMatchObject({ ok: false, erreur: { detail: 'colonne_inconnue' } })
    expect(await e({ ...base, colonnes: [] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await e({ ...base, colonnes: Array.from({ length: 61 }, () => 'id') })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await e({ ...base, type: 'application' } as never)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await e({ ...base, filtres: { corps: 'x' } })).toMatchObject({ ok: false, erreur: { detail: 'filtre_inconnu' } })
    expect(await e({ ...base, ligne: [] } as never)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('plafonne à 5 000 lignes', async () => {
    const m = monde(['lecteur'])
    const lot = Array.from({ length: LIGNES_EXPORT_MAX + 1 }, (_, i) => objets.initiative({ id: `INI-${String(i + 1).padStart(4, '0')}` }))
    await m.poser(...lot)
    expect(await exporterListe(depsExport(m))({ ...base, colonnes: ['id'] })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'lignes', detail: 'trop_de_lignes' } })
  })

  it('format indisponible sans écrivain ; refus sans identité ; trace d’export sans contenu', async () => {
    const m = await monter()
    expect(await exporterListe(m.deps)(base)).toMatchObject({ ok: false, erreur: { detail: 'indisponible' } })
    expect(await exporterListe({ ...depsExport(m), identite: { utilisateur: () => undefined } })(base)).toMatchObject({ ok: false, erreur: { code: 'non_authentifie' } })
    const traces: unknown[] = []
    await exporterListe({ ...depsExport(m), journalExport: { exporte: (t) => traces.push(t) } })(base)
    expect(traces).toEqual([expect.objectContaining({ nature: 'liste', utilisateur: 'a.durand', objets: 3, fichiers: 1 })])
    expect(JSON.stringify(traces)).not.toContain('Portail')
  })
})
