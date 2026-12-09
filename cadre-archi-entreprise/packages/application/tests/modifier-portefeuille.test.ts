import type { Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { modifierPortefeuille, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde } from './outils.ts'

const PARAMETRAGE = { portefeuilles: [{ code: 'digital', libelle: 'Digital', plafondP1: 5, enveloppeSquads: 3 }, { code: 'finance', libelle: 'Finance' }], origines: ['metier'] }

const nouveau = (roles: readonly Role[] = ['architecte'], avecEcrivain = true) => {
  const pf = new ParametragePortefeuillesMemoire(PARAMETRAGE)
  const m = monde(roles)
  const deps = { ...m.deps, portefeuilles: pf, ...(avecEcrivain ? { ecrivainPortefeuilles: pf } : {}) }
  return { pf, cas: modifierPortefeuille(deps) }
}

describe('modifierPortefeuille', () => {
  it('remplace le portefeuille désigné par son code, sans toucher aux autres', async () => {
    const { pf, cas } = nouveau()
    const r = await cas({ code: 'digital', libelle: 'Digital et data', proprietaire: 'A. Martin', plafondP1: 7 })
    expect(r).toMatchObject({ ok: true, valeur: { code: 'digital', libelle: 'Digital et data', proprietaire: 'A. Martin', instance: null, plafondP1: 7 } })
    const lus = (await pf.lire()).parametrage.portefeuilles
    expect(lus.map((x) => [x.code, x.libelle, x.plafondP1])).toEqual([['digital', 'Digital et data', 7], ['finance', 'Finance', null]])
  })

  it('refuse un code inconnu avec objet_introuvable, sans rien écrire', async () => {
    const { pf, cas } = nouveau()
    expect(await cas({ code: 'inconnu', libelle: 'X' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable', id: 'inconnu' } })
    expect((await pf.lire()).parametrage.portefeuilles).toHaveLength(2)
  })

  it('refuse une valeur invalide (code, libellé vide, plafond négatif)', async () => {
    const { cas } = nouveau()
    expect(await cas({ code: 'Mon Code', libelle: 'X' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'code' } })
    expect(await cas({ code: 'digital', libelle: '' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'libelle' } })
    expect(await cas({ code: 'digital', libelle: 'X', plafondP1: -1 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('réservé à l\'architecte', async () => {
    for (const role of ['porteur', 'lecteur']) {
      const { pf, cas } = nouveau([role as Role])
      expect(await cas({ code: 'digital', libelle: 'X' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect((await pf.lire()).parametrage.portefeuilles[0]?.libelle).toBe('Digital')
    }
  })

  it('sans écrivain : paramétrage non modifiable', async () => {
    const { cas } = nouveau(['architecte'], false)
    expect(await cas({ code: 'digital', libelle: 'X' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'parametrage_non_modifiable' } })
  })
})
