import { describe, expect, it } from 'vitest'
import { demarrer, objets } from './aide.ts'
import { PERIMETRE_V1, type PerimetreMcp } from '../src/perimetre.ts'

type Rep = { error?: { code: number }; result?: { isError: boolean; content: { text: string }[]; tools?: { name: string; inputSchema: unknown }[] } }

describe('extension du périmètre : une entrée de configuration, pas de code', () => {
  const avecRegles: PerimetreMcp = { perimetres: [...PERIMETRE_V1.perimetres, 'referentiel'], types: [...PERIMETRE_V1.types, 'regle'], exclus: PERIMETRE_V1.exclus }

  it('en v1, une règle est hors périmètre ; en ajoutant le périmètre « referentiel » et le type « regle », les mêmes outils la lisent', async () => {
    const v1 = await demarrer()
    await v1.poser(objets.regle())
    expect((await v1.avec(v1.appel(1, 'lire_fiche', { id: 'REG-SAAS-02' }))).json<Rep>().error?.code).toBe(-32602)

    const etendu = await demarrer({ perimetre: avecRegles })
    await etendu.poser(objets.regle(), objets.initiative())
    const r = (await etendu.avec(etendu.appel(1, 'lire_fiche', { id: 'REG-SAAS-02' }))).json<Rep>()
    expect(r.result?.isError).toBe(false)
    expect(r.result?.content[0]?.text).toContain('Réversibilité SaaS')
    // Les schémas suivent le périmètre, et les outils restent les mêmes (aucun outil réécrit).
    const outils = (await etendu.avec(etendu.liste())).json<Rep>().result?.tools ?? []
    const schemaListe = JSON.stringify(outils.find((o) => o.name === 'lister_objets')?.inputSchema)
    expect(schemaListe).toContain('"regle"')
    expect(schemaListe).not.toContain('"gap"')
    expect(JSON.stringify(outils.find((o) => o.name === 'lire_fiche')?.inputSchema)).toContain('^REG-')
    // Un type toujours hors périmètre reste refusé.
    await etendu.poser(objets.gap())
    expect((await etendu.avec(etendu.appel(2, 'lire_fiche', { id: 'G-03' }))).json<Rep>().error?.code).toBe(-32602)
  })

  it('ajouter un périmètre sans type n\'ouvre aucune donnée de plus (les types bornent les outils)', async () => {
    const a = await demarrer({ perimetre: { perimetres: ['initiatives', 'decisions', 'referentiel'], types: ['initiative', 'decision'], exclus: ['lire_schema'] } })
    await a.poser(objets.regle())
    expect((await a.avec(a.appel(1, 'lire_fiche', { id: 'REG-SAAS-02' }))).json<Rep>().error?.code).toBe(-32602)
  })
})
