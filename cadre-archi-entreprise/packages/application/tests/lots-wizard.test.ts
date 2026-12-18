import { describe, expect, it } from 'vitest'
import { enregistrerLots } from '../src/index.ts'
import { avecEquipes, monde, objets } from './outils.ts'

const EQ = [{ code: 'portail', libelle: 'Équipe Portail', portefeuille: 'digital', personnes: 4 }]
const extensions = ['architecture', 'capacite', 'budget'] as never

describe('enregistrerLots (planning et lots, une écriture)', () => {
  const poser = async (surcharge: object = {}) => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', ...surcharge }))
    return { m, deps: { ...avecEquipes(m, EQ), extensions } }
  }

  it('crée deux lots budgétés : build = somme, durée et début posés, IDs outillés', async () => {
    const { deps } = await poser()
    const r = await enregistrerLots(deps)({
      id: 'INI-001', avecLots: true, calendrier: { debut: '2027-T1', duree: 2 },
      lots: [{ titre: 'Socle', dureeTrimestres: 1, demarrage: '2027-T1', budget: 90_000 }, { titre: 'Déploiement', dureeTrimestres: 1, demarrage: '2027-T2', budget: 220_000 }],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.lots.map((l) => l.id)).toEqual(['INI-001-L1', 'INI-001-L2'])
    expect(r.valeur.sousEnveloppes).toMatchObject([{ montant: 310_000, nature: 'capex', source: 'interne' }])
    expect(r.valeur.dureeTrimestres).toBe(2)
    expect(r.valeur.compteurLots).toBe(2)
  })

  it('un lot retiré (à planifier) disparaît, un lot modifié garde son ID, le build suit', async () => {
    const { deps } = await poser()
    const a = await enregistrerLots(deps)({ id: 'INI-001', avecLots: true, lots: [{ titre: 'A', budget: 100 }, { titre: 'B', budget: 50 }] })
    expect(a.ok).toBe(true)
    const b = await enregistrerLots(deps)({ id: 'INI-001', avecLots: true, lots: [{ id: 'INI-001-L2' as never, titre: 'B bis', budget: 70 }] })
    expect(b.ok).toBe(true)
    if (!b.ok) return
    expect(b.valeur.lots.map((l) => [l.id, l.titre])).toEqual([['INI-001-L2', 'B bis']])
    expect(b.valeur.sousEnveloppes[0]?.montant).toBe(70)
    expect(b.valeur.compteurLots).toBe(2)
  })

  it('sans lots : le build saisi devient la sous-enveloppe unique ; plusieurs sous-enveloppes : build_ambigu', async () => {
    const { deps } = await poser()
    const r = await enregistrerLots(deps)({ id: 'INI-001', avecLots: false, lots: [], build: 120_000 })
    expect(r.ok && r.valeur.sousEnveloppes[0]?.montant).toBe(120_000)
    const { deps: d2 } = await poser({ sousEnveloppes: [{ libelle: 'a', montant: 1, nature: 'capex', source: 'interne' }, { libelle: 'b', montant: 2, nature: 'opex', source: 'externe' }] })
    expect(await enregistrerLots(d2)({ id: 'INI-001', avecLots: false, lots: [], build: 5 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('refus : lot inconnu, équipe non déclarée, rôle lecteur, durée sous les lots', async () => {
    const { deps } = await poser()
    expect(await enregistrerLots(deps)({ id: 'INI-001', avecLots: true, lots: [{ id: 'INI-001-L9' as never, titre: 'X' }] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await enregistrerLots(deps)({ id: 'INI-001', avecLots: true, lots: [{ titre: 'X', equipe: 'fantome' }] })).toMatchObject({ ok: false })
    expect(await enregistrerLots(deps)({ id: 'INI-001', avecLots: true, calendrier: { debut: '2027-T1', duree: 1 }, lots: [{ titre: 'X', dureeTrimestres: 3 }] })).toMatchObject({ ok: false })
    const lecteur = monde(['lecteur'])
    expect(await enregistrerLots({ ...avecEquipes(lecteur, EQ), extensions })({ id: 'INI-001', avecLots: true, lots: [] })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})
