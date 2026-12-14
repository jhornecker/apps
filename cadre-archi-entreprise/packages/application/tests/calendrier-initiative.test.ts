import { describe, expect, it } from 'vitest'
import type { IniId } from '@cadre/domaine'
import { apercuCalendrier, definirCalendrier } from '../src/index.ts'
import { ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const BUDGET = ['architecture', 'budget'] as const

const lire = async (m: ReturnType<typeof monde>) => {
  const r = await m.depot.lire(INI)
  return r.ok && r.valeur.type === 'initiative' ? r.valeur : null
}
const SOUS = [{ libelle: null, montant: 650_000, nature: 'capex', source: 'interne' }]

describe('definirCalendrier', () => {
  it('début + durée : écrit dateSouhaitee et dureeTrimestres pour une initiative non datée, fin calculée', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative())
    const r = await definirCalendrier({ ...m.deps, extensions: BUDGET })({ id: INI, saisie: { mode: 'debut', debut: '2027-T2', duree: 4 } })
    expect(r).toMatchObject({ ok: true, valeur: { origineDuree: 'saisie', calendrier: { debut: '2027-T2', duree: 4, fin: '2028-T1', provisoire: true } } })
    const i = await lire(m)
    expect(i).toMatchObject({ dateSouhaitee: '2027-T2', dureeTrimestres: 4, demarrage: null })
  })

  it('initiative datée : écrit demarrage et la durée, sans toucher dateSouhaitee', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative({ demarrage: '2027-T1', dateSouhaitee: '2027-T1' }))
    const r = await definirCalendrier({ ...m.deps, extensions: BUDGET })({ id: INI, saisie: { mode: 'debut', debut: '2027-T3', duree: 2 } })
    expect(r).toMatchObject({ ok: true, valeur: { calendrier: { debut: '2027-T3', duree: 2, fin: '2027-T4', provisoire: false } } })
    expect(await lire(m)).toMatchObject({ demarrage: '2027-T3', dureeTrimestres: 2 })
  })

  it('fin + durée : le début est déduit', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative())
    const r = await definirCalendrier({ ...m.deps, extensions: BUDGET })({ id: INI, saisie: { mode: 'fin', fin: '2027-T4', duree: 3 } })
    expect(r).toMatchObject({ ok: true, valeur: { calendrier: { debut: '2027-T2', duree: 3, fin: '2027-T4' } } })
  })

  it('fin seule sans équipe : calendrier_incomplet (durée), rien n\'est écrit', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative({ sousEnveloppes: SOUS }))
    const r = await definirCalendrier({ ...m.deps, extensions: BUDGET })({ id: INI, saisie: { mode: 'fin', fin: '2027-T4', duree: null } })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'calendrier_incomplet' } })
    expect((await lire(m))?.dureeTrimestres).toBeNull()
  })

  it('fin seule avec équipe : durée = build ÷ coût trimestriel, origine budget, coût rendu à qui voit le budget', async () => {
    const m = monde(['architecte'])
    // coût de l'équipe : 400 000 par an, soit 100 000 par trimestre ; build 650 000 : 7 trimestres
    const portefeuilles = new ParametragePortefeuillesMemoire({
      portefeuilles: [{ code: 'digital', libelle: 'Digital' }], origines: [],
      equipes: [{ code: 'archi', libelle: 'Architecture', portefeuille: 'digital', active: true, personnes: 4, coutInternes: 400_000, coutExternes: 0 }],
    })
    await m.poser(objets.initiative({ sousEnveloppes: SOUS, equipe: 'archi' }))
    const r = await definirCalendrier({ ...m.deps, portefeuilles, extensions: BUDGET })({ id: INI, saisie: { mode: 'fin', fin: '2027-T4', duree: null } })
    expect(r).toMatchObject({ ok: true, valeur: { origineDuree: 'budget', coutTrimestriel: 100_000, calendrier: { duree: 7, fin: '2027-T4' } } })
    expect(await lire(m)).toMatchObject({ dureeTrimestres: 7 })
  })

  it('durée hors bornes : refusée', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative())
    const r = await definirCalendrier({ ...m.deps, extensions: BUDGET })({ id: INI, saisie: { mode: 'debut', debut: '2027-T1', duree: 41 } })
    expect(r.ok).toBe(false)
  })

  it('durée inférieure à la somme des lots : refusée', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative({ lots: [{ id: 'INI-001-L1', titre: 'Lot 1', statut: 'a_planifier', dureeTrimestres: 3 }] }))
    const r = await definirCalendrier({ ...m.deps, extensions: BUDGET })({ id: INI, saisie: { mode: 'debut', debut: '2027-T1', duree: 1 } })
    expect(r).toMatchObject({ ok: false })
  })

  it('porteur : sur sa propre initiative seulement ; refus journalisé et rien d\'écrit sur celle d\'un autre', async () => {
    const autre = monde(['porteur'], 'p.autre')
    await autre.poser(objets.initiative({ porteur: 'm.martin' }))
    const refus = await definirCalendrier({ ...autre.deps, extensions: BUDGET })({ id: INI, saisie: { mode: 'debut', debut: '2027-T1', duree: 2 } })
    expect(refus).toMatchObject({ ok: false, erreur: { code: 'non_autorise', usecase: 'definirCalendrier' } })
    expect(await lire(autre)).toMatchObject({ dateSouhaitee: null, dureeTrimestres: null })
    expect(autre.journal.refus_).toContainEqual(expect.objectContaining({ utilisateur: 'p.autre', usecase: 'definirCalendrier', raison: 'role_insuffisant', objet: INI }))
    const sien = monde(['porteur'], 'm.martin')
    await sien.poser(objets.initiative({ porteur: 'm.martin' }))
    const ok = await definirCalendrier({ ...sien.deps, extensions: BUDGET })({ id: INI, saisie: { mode: 'debut', debut: '2027-T1', duree: 2 } })
    expect(ok).toMatchObject({ ok: true, valeur: { calendrier: { debut: '2027-T1', fin: '2027-T2' } } })
  })

  it('initiative datée : un exercice clos qui la porte refuse le nouveau calendrier, à l\'aperçu comme à l\'écriture', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.exercice({ statut: 'clos' }), objets.initiative({ demarrage: '2027-T1', dureeTrimestres: 2, sousEnveloppes: SOUS, statutBudget: 'engagee' }))
    const saisie = { mode: 'debut', debut: '2027-T2', duree: 2 } as const
    const apercu = await apercuCalendrier({ ...m.deps, extensions: BUDGET })({ id: INI, saisie })
    const ecrit = await definirCalendrier({ ...m.deps, extensions: BUDGET })({ id: INI, saisie })
    expect(apercu).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(ecrit).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await lire(m)).toMatchObject({ demarrage: '2027-T1', dureeTrimestres: 2 })
  })

  it('un lecteur ne peut pas écrire', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.initiative())
    const r = await definirCalendrier({ ...m.deps, extensions: BUDGET })({ id: INI, saisie: { mode: 'debut', debut: '2027-T1', duree: 2 } })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('apercuCalendrier', () => {
  it('calcule comme la commande sans rien écrire', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.initiative())
    const r = await apercuCalendrier({ ...m.deps, extensions: BUDGET })({ id: INI, saisie: { mode: 'debut', debut: '2027-T2', duree: 4 } })
    expect(r).toMatchObject({ ok: true, valeur: { calendrier: { fin: '2028-T1' }, origineDuree: 'saisie' } })
    expect(await lire(m)).toMatchObject({ dateSouhaitee: null })
  })
  it('initiative inconnue : objet_introuvable', async () => {
    const m = monde(['architecte'])
    const r = await apercuCalendrier({ ...m.deps, extensions: BUDGET })({ id: 'INI-099' as IniId, saisie: { mode: 'debut', debut: '2027-T2', duree: 4 } })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})
