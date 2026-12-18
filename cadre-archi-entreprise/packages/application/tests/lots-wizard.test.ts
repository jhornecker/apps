import { describe, expect, it } from 'vitest'
import type { IniId } from '@cadre/domaine'
import { chiffrerInitiative, enregistrerLots } from '../src/index.ts'
import { avecEquipes, monde, objets } from './outils.ts'

const ID = 'INI-001' as IniId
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
      id: ID, avecLots: true, calendrier: { debut: '2027-T1', duree: 2 },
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
    const a = await enregistrerLots(deps)({ id: ID, avecLots: true, lots: [{ titre: 'A', budget: 100 }, { titre: 'B', budget: 50 }] })
    expect(a.ok).toBe(true)
    const b = await enregistrerLots(deps)({ id: ID, avecLots: true, lots: [{ id: 'INI-001-L2' as never, titre: 'B bis', budget: 70 }] })
    expect(b.ok).toBe(true)
    if (!b.ok) return
    expect(b.valeur.lots.map((l) => [l.id, l.titre])).toEqual([['INI-001-L2', 'B bis']])
    expect(b.valeur.sousEnveloppes[0]?.montant).toBe(70)
    expect(b.valeur.compteurLots).toBe(2)
  })

  it('sans lots : le build saisi devient la sous-enveloppe unique ; plusieurs sous-enveloppes : build_ambigu', async () => {
    const { deps } = await poser()
    const r = await enregistrerLots(deps)({ id: ID, avecLots: false, lots: [], build: 120_000 })
    expect(r.ok && r.valeur.sousEnveloppes[0]?.montant).toBe(120_000)
    const { deps: d2 } = await poser({ sousEnveloppes: [{ libelle: 'a', montant: 1, nature: 'capex', source: 'interne' }, { libelle: 'b', montant: 2, nature: 'opex', source: 'externe' }] })
    expect(await enregistrerLots(d2)({ id: ID, avecLots: false, lots: [], build: 5 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('refus : lot inconnu, équipe non déclarée, rôle lecteur, durée sous les lots', async () => {
    const { deps } = await poser()
    expect(await enregistrerLots(deps)({ id: ID, avecLots: true, lots: [{ id: 'INI-001-L9' as never, titre: 'X' }] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await enregistrerLots(deps)({ id: ID, avecLots: true, lots: [{ titre: 'X', equipe: 'fantome' }] })).toMatchObject({ ok: false })
    expect(await enregistrerLots(deps)({ id: ID, avecLots: true, calendrier: { debut: '2027-T1', duree: 1 }, lots: [{ titre: 'X', dureeTrimestres: 3 }] })).toMatchObject({ ok: false })
    const lecteur = monde(['lecteur'])
    expect(await enregistrerLots({ ...avecEquipes(lecteur, EQ), extensions })({ id: ID, avecLots: true, lots: [] })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('chiffrerInitiative (une porte, une écriture)', () => {
  const poser = async (surcharge: object = {}) => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', demarrage: '2027-T1', dureeTrimestres: 3, ...surcharge }))
    return { m, deps: { ...avecEquipes(m, EQ), extensions } }
  }
  const empreinteDe = async (m: ReturnType<typeof monde>): Promise<string> => {
    const { empreinteObjet } = await import('../src/commandes/empreinte.ts')
    const lu = await m.depot.lire(ID)
    if (!lu.ok) throw new Error('lecture')
    return empreinteObjet(lu.valeur)
  }

  it('porte A : build, run et calendrier en une écriture ; empreinte obligatoire', async () => {
    const { m, deps } = await poser()
    const sans = await chiffrerInitiative(deps)({ id: ID, porte: 'a', build: 100 } as never)
    expect(sans).toMatchObject({ ok: false })
    const r = await chiffrerInitiative(deps)({ id: ID, empreinte: await empreinteDe(m), porte: 'a', build: 300_000, run: { annuel: 20_000, debut: 'livraison', nature: 'autre' }, demarrage: '2027-T2', dureeTrimestres: 4 })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.sousEnveloppes[0]?.montant).toBe(300_000)
    expect(r.valeur.run?.annuel).toBe(20_000)
    expect(r.valeur.dureeTrimestres).toBe(4)
  })

  it('porte B : refuse build et calendrier, accepte des prévisions dont la somme est le build', async () => {
    const { m, deps } = await poser({ sousEnveloppes: [{ libelle: null, montant: 300, nature: 'capex', source: 'interne' }] })
    const emp = await empreinteDe(m)
    expect(await chiffrerInitiative(deps)({ id: ID, empreinte: emp, porte: 'b', build: 5 })).toMatchObject({ ok: false })
    expect(await chiffrerInitiative(deps)({ id: ID, empreinte: emp, porte: 'b', demarrage: '2027-T2' })).toMatchObject({ ok: false })
    expect(await chiffrerInitiative(deps)({ id: ID, empreinte: emp, porte: 'b', previsions: [{ trimestre: '2027-T1', montant: 100 }, { trimestre: '2027-T2', montant: 100 }] })).toMatchObject({ ok: false, erreur: { detail: 'repartition_somme' } })
    const ok = await chiffrerInitiative(deps)({ id: ID, empreinte: emp, porte: 'b', previsions: [{ trimestre: '2027-T1', montant: 50 }, { trimestre: '2027-T2', montant: 100 }, { trimestre: '2027-T3', montant: 150 }] })
    expect(ok.ok && ok.valeur.modulation.length).toBe(3)
  })

  it('empreinte périmée refusée', async () => {
    const { deps } = await poser()
    expect(await chiffrerInitiative(deps)({ id: ID, empreinte: 'perimee', porte: 'a', build: 1 })).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
  })
})
