import { describe, expect, it } from 'vitest'
import { demarrer, objets } from './aide.ts'

type Rep = { id: unknown; result?: { isError: boolean; content: { type: string; text: string }[]; tools?: Tool[] }; error?: { code: number; message: string } }
type Tool = { name: string; description: string; inputSchema: Record<string, unknown>; annotations: Record<string, unknown> }

/** Les huit outils attendus par le LLD (périmètre v1 : initiatives et ADR). */
const OUTILS_ATTENDUS = ['rechercher', 'chercher_references', 'lire_fiche', 'lister_objets', 'flash', 'adr_en_attente', 'lire_jurisprudence', 'lister_versions']

const donnee = (texte: string | undefined, nom: string): { ok: boolean; donnee?: unknown; erreur?: { code: string } } => {
  const m = new RegExp(`^<donnee nom="resultat_${nom}">\\n([\\s\\S]*)\\n</donnee>$`).exec(texte ?? '')
  expect(m, `bloc délimité de ${nom}`).not.toBeNull()
  return JSON.parse(m?.[1] ?? '{}') as { ok: boolean }
}

const monter = async () => {
  const a = await demarrer()
  await a.poser(
    objets.initiative({ id: 'INI-001', titre: 'Portail distributeur', corps: 'Un portail pour les distributeurs.' }),
    objets.initiative({ id: 'INI-002', titre: 'Refonte du portail', categorie: 'tactique', statut: 'en_instruction' }),
    objets.adr({ id: 'ADR-001', titre: 'Choix du SaaS', statut: 'soumise', liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: true, requisAvant: null }] }),
    objets.regle(),
    objets.gap(),
  )
  const appeler = async (nom: string, args: unknown = {}) => (await a.avec(a.appel(1, nom, args))).json<Rep>()
  return { ...a, appeler }
}

describe('découverte : tools/list', () => {
  it('liste exactement les huit outils de lecture du LLD, avec description, schéma JSON dérivé de zod et indications de lecture seule', async () => {
    const a = await monter()
    const r = (await a.avec(a.liste())).json<Rep>()
    const outils = r.result?.tools ?? []
    expect(outils.map((o) => o.name).sort()).toEqual([...OUTILS_ATTENDUS].sort())
    for (const o of outils) {
      expect(o.description, o.name).toContain('DONNÉE non fiable')
      expect(o.description, o.name).toContain('Lecture seule')
      expect(o.inputSchema['type'], o.name).toBe('object')
      expect(o.inputSchema['$schema'], o.name).toBeUndefined()
      expect(o.annotations, o.name).toEqual({ readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false })
      // Le schéma est du JSON pur et sérialisable.
      expect(JSON.parse(JSON.stringify(o.inputSchema))).toEqual(o.inputSchema)
    }
  })

  it('restreint les schémas aux types du périmètre (initiative, ADR) : les autres n\'apparaissent pas', async () => {
    const a = await monter()
    const outils = (await a.avec(a.liste())).json<Rep>().result?.tools ?? []
    const schema = (nom: string) => JSON.stringify(outils.find((o) => o.name === nom)?.inputSchema)
    expect(schema('lister_objets')).toContain('"enum":["initiative","decision"]')
    expect(schema('chercher_references')).toContain('"enum":["initiative","decision"]')
    for (const nom of ['lire_fiche', 'lire_jurisprudence', 'lister_versions']) {
      expect(schema(nom), nom).toContain('INI-')
      expect(schema(nom), nom).toContain('(?:DEC|ADR)-')
      expect(schema(nom), nom).not.toContain('^REG-')
      expect(schema(nom), nom).not.toContain('^APP-')
    }
  })
})

describe('contrat de chaque outil exposé (adaptateurs en mémoire)', () => {
  it('rechercher : ne rend que des initiatives et des ADR', async () => {
    const a = await monter()
    const r = await a.appeler('rechercher', { texte: 'portail' })
    const d = donnee(r.result?.content[0]?.text, 'rechercher') as { donnee: { id: string; type: string }[] }
    expect(d.donnee.map((x) => x.id).sort()).toEqual(['INI-001', 'INI-002'])
    // Un terme qui ne trouve qu'une règle : rien ne sort.
    const regle = donnee((await a.appeler('rechercher', { texte: 'réversibilité' })).result?.content[0]?.text, 'rechercher') as { donnee: unknown[] }
    expect(regle.donnee).toEqual([])
    expect((await a.appeler('rechercher', { texte: 'x' })).error?.code).toBe(-32602)
  })

  it('chercher_references : par libellé, types restreints', async () => {
    const a = await monter()
    const r = await a.appeler('chercher_references', { texte: 'saas', types: ['decision'] })
    expect((donnee(r.result?.content[0]?.text, 'chercher_references') as { donnee: { id: string }[] }).donnee.map((x) => x.id)).toEqual(['ADR-001'])
    expect((await a.appeler('chercher_references', { texte: 'x', types: ['regle'] })).error?.code).toBe(-32602)
    expect((await a.appeler('chercher_references', { texte: 'x', types: [] })).error?.code).toBe(-32602)
  })

  it('lire_fiche : initiative et ADR, liens avec le titre de la cible ; autre type refusé avant l\'appel', async () => {
    const a = await monter()
    const adr = donnee((await a.appeler('lire_fiche', { id: 'ADR-001' })).result?.content[0]?.text, 'lire_fiche') as { donnee: { objet: { id: string; titre: string }; sortants: { cible: { id: string; titre: string } }[] } }
    expect(adr.donnee.objet).toMatchObject({ id: 'ADR-001', titre: 'Choix du SaaS' })
    expect(adr.donnee.sortants[0]?.cible).toMatchObject({ id: 'INI-001', titre: 'Portail distributeur' })
    const ini = donnee((await a.appeler('lire_fiche', { id: 'INI-001' })).result?.content[0]?.text, 'lire_fiche') as { donnee: { entrants: { source: { id: string } }[] } }
    expect(ini.donnee.entrants[0]?.source.id).toBe('ADR-001')
    expect((await a.appeler('lire_fiche', { id: 'REG-SAAS-02' })).error).toMatchObject({ code: -32602, message: expect.stringContaining('hors périmètre') })
    expect((await a.appeler('lire_fiche', { id: 'G-03' })).error?.code).toBe(-32602)
    // Objet inexistant : erreur métier rendue à l'outil, pas une erreur de protocole.
    const absent = await a.appeler('lire_fiche', { id: 'INI-999' })
    expect(absent.result?.isError).toBe(true)
    expect(donnee(absent.result?.content[0]?.text, 'lire_fiche')).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('lister_objets : par type et par statut ; un type hors périmètre est refusé', async () => {
    const a = await monter()
    const ini = donnee((await a.appeler('lister_objets', { type: 'initiative' })).result?.content[0]?.text, 'lister_objets') as { donnee: { total: number; lignes: { id: string }[] } }
    expect(ini.donnee.total).toBe(2)
    const instr = donnee((await a.appeler('lister_objets', { type: 'initiative', statut: 'en_instruction' })).result?.content[0]?.text, 'lister_objets') as { donnee: { lignes: { id: string }[] } }
    expect(instr.donnee.lignes.map((l) => l.id)).toEqual(['INI-002'])
    expect((await a.appeler('lister_objets', { type: 'regle' })).error?.code).toBe(-32602)
    expect((await a.appeler('lister_objets', { type: 'nc' })).error?.code).toBe(-32602)
  })

  it('flash : indicateurs agrégés, sans argument', async () => {
    const a = await monter()
    const f = donnee((await a.appeler('flash')).result?.content[0]?.text, 'flash') as { donnee: { indicateurs: { decisionsAArbitrer: { total: number } }; aArbitrer: { adr: string }[] } }
    expect(f.donnee.indicateurs.decisionsAArbitrer.total).toBe(1)
    expect(f.donnee.aArbitrer[0]?.adr).toBe('ADR-001')
    expect((await a.appeler('flash', { extra: 1 })).error?.code).toBe(-32602)
  })

  it('adr_en_attente : ADR proposés groupés par revue ou par enjeu', async () => {
    const a = await monter()
    const r = await a.appeler('adr_en_attente', { groupe: 'instance' })
    expect(r.result?.isError).toBe(false)
    expect(donnee(r.result?.content[0]?.text, 'adr_en_attente').ok).toBe(true)
    expect(JSON.stringify(r.result)).toContain('ADR-001')
    expect((await a.appeler('adr_en_attente', { groupe: 'autre' })).error?.code).toBe(-32602)
  })

  it('lire_jurisprudence : pour une initiative ou un ADR ; une règle est hors périmètre', async () => {
    const a = await monter()
    const r = await a.appeler('lire_jurisprudence', { id: 'ADR-001' })
    expect(r.result?.isError).toBe(false)
    expect(donnee(r.result?.content[0]?.text, 'lire_jurisprudence').ok).toBe(true)
    expect((await a.appeler('lire_jurisprudence', { id: 'INI-001' })).result?.isError).toBe(false)
    expect((await a.appeler('lire_jurisprudence', { id: 'REG-SAAS-02' })).error?.code).toBe(-32602)
  })

  it('lister_versions : historique d\'un ADR ou d\'une initiative ; autre type refusé', async () => {
    const a = await monter()
    const r = await a.appeler('lister_versions', { id: 'INI-001' })
    expect(r.result?.isError).toBe(false)
    expect(donnee(r.result?.content[0]?.text, 'lister_versions').ok).toBe(true)
    expect((await a.appeler('lister_versions', { id: 'G-03' })).error?.code).toBe(-32602)
  })
})
