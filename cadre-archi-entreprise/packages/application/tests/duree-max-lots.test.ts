import { describe, expect, it } from 'vitest'
import type { IniId, LotIniId } from '@cadre/domaine'
import { ajouterLot, definirPlanning, enregistrerLots, modifierLot, ParametragePlanningMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId

describe('borne de durée d’un lot (RG-LOT-04)', () => {
  const poser = async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative({ id: 'INI-001' }))
    return { m, planning: new ParametragePlanningMemoire() }
  }

  it('refuse 9 trimestres à la borne par défaut, accepte 8', async () => {
    const { m } = await poser()
    expect(await ajouterLot(m.deps)({ initiative: INI, titre: 'Long', dureeTrimestres: 9 })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'duree_lot_max:8' } })
    expect((await ajouterLot(m.deps)({ initiative: INI, titre: 'Juste', dureeTrimestres: 8 })).ok).toBe(true)
  })

  it('la borne se règle : à 10, 10 est accepté et 11 refusé, par ajout, modification et enregistrement groupé', async () => {
    const { m, planning } = await poser()
    const deps = { ...m.deps, planning }
    await definirPlanning(deps)({ dureeMaxTrimestres: 10 })
    const ajoute = await ajouterLot(deps)({ initiative: INI, titre: 'Dix', dureeTrimestres: 10 })
    expect(ajoute.ok).toBe(true)
    if (!ajoute.ok) return
    const lot = ajoute.valeur.lots.at(-1)?.id ?? ('INI-001-L1' as LotIniId)
    expect(await modifierLot(deps)({ lot, dureeTrimestres: 11 })).toMatchObject({ ok: false, erreur: { detail: 'duree_lot_max:10' } })
    expect(await enregistrerLots({ ...deps, extensions: ['budget'] as never })({ id: INI, avecLots: true, lots: [{ titre: 'Trop long', dureeTrimestres: 11 }] })).toMatchObject({ ok: false, erreur: { detail: 'duree_lot_max:10' } })
  })
})
