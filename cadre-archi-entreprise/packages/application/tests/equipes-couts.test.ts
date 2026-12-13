import { describe, expect, it } from 'vitest'
import { ecartCapaciteEquipes } from '@cadre/domaine'
import { apercuCoutEquipe, apercuEcartEquipes, creerEquipe, lireEcartEquipes, lireEquipes, modifierEquipe } from '../src/index.ts'
import { avecEquipes, monde } from './outils.ts'

const eq = (o: object) => ({ portefeuille: 'digital', active: true, personnes: 0, ...o })

describe('enveloppe de coût et période des équipes', () => {
  it('crée avec une enveloppe et une période, le coût facial trimestriel est calculé par le serveur', async () => {
    const deps = avecEquipes(monde(), [])
    const c = await creerEquipe(deps)({ libelle: 'Équipe Paiement', portefeuille: 'digital', personnes: 3, internes: 2, coutInternes: 180_000, externes: 1, coutExternes: 120_000, debut: '2027-T1' })
    expect(c.ok).toBe(true)
    const l = await lireEquipes(deps)()
    const vue = l.ok ? l.valeur.groupes.find((g) => g.portefeuille === 'digital')?.equipes[0] : undefined
    expect(vue).toMatchObject({ coutTrimestriel: 75_000, debut: '2027-T1', fin: null, internes: 2, coutExternes: 120_000 })
  })

  it('sans rien saisi, tout reste vide (vague 0) ; null efface une valeur, absent la laisse', async () => {
    const deps = avecEquipes(monde(), [])
    await creerEquipe(deps)({ libelle: 'Équipe Vide', portefeuille: 'digital', personnes: 2 })
    let l = await lireEquipes(deps)()
    expect(l.ok && l.valeur.groupes.find((g) => g.portefeuille === 'digital')?.equipes[0]).toMatchObject({ coutTrimestriel: null, debut: null, internes: null })
    await modifierEquipe(deps)({ code: 'equipe_vide', coutInternes: 40_000, debut: '2027-T2' })
    await modifierEquipe(deps)({ code: 'equipe_vide', personnes: 3 })
    l = await lireEquipes(deps)()
    expect(l.ok && l.valeur.groupes.find((g) => g.portefeuille === 'digital')?.equipes[0]).toMatchObject({ coutTrimestriel: 10_000, debut: '2027-T2', personnes: 3 })
    await modifierEquipe(deps)({ code: 'equipe_vide', coutInternes: null, debut: null })
    l = await lireEquipes(deps)()
    expect(l.ok && l.valeur.groupes.find((g) => g.portefeuille === 'digital')?.equipes[0]).toMatchObject({ coutTrimestriel: null, debut: null })
  })

  it('refuse une fin avant le début, un trimestre mal écrit et un coût négatif', async () => {
    const deps = avecEquipes(monde(), [])
    expect(await creerEquipe(deps)({ libelle: 'A', debut: '2027-T3', fin: '2027-T1' })).toMatchObject({ ok: false, erreur: { detail: 'fin_avant_debut' } })
    expect(await creerEquipe(deps)({ libelle: 'B', debut: '2027-T5' })).toMatchObject({ ok: false })
    expect(await creerEquipe(deps)({ libelle: 'C', coutInternes: -1 })).toMatchObject({ ok: false })
    await creerEquipe(deps)({ libelle: 'D', debut: '2027-T3' })
    expect(await modifierEquipe(deps)({ code: 'd', fin: '2027-T1' })).toMatchObject({ ok: false, erreur: { detail: 'fin_avant_debut' } })
  })
})

describe('ecartCapaciteEquipes (signal, pas une limite)', () => {
  const paiement = eq({ coutInternes: 180_000, coutExternes: 120_000, debut: '2027-T1' })
  const portail = eq({ coutInternes: 270_000, coutExternes: 210_000, debut: '2027-T3' })
  it('arrondit une fois au millier puis calcule : 150 − 128 = 22, pas 23 (A13)', () => {
    const r = ecartCapaciteEquipes([eq({ coutInternes: 512_400 })], 'digital', '2027-T2', 150_600, 600_600)
    expect(r).toMatchObject({ capaciteTrimestre: 151_000, coutTrimestre: 128_000, ecart: 23_000, capaciteAnnuelle: 601_000, coutAnnuel: 512_000, ecartAnnuel: 89_000 })
  })
  it('A12 : le coût annuel compte l\'équipe qui démarre en T3 pour deux trimestres, quel que soit le trimestre regardé', () => {
    const r = ecartCapaciteEquipes([paiement, portail], 'digital', '2027-T2', 100_000, 700_000)
    expect(r).toMatchObject({ coutAnnuel: 300_000 + 240_000, ecartAnnuel: 160_000, statutAnnuel: 'disponible' })
    expect(ecartCapaciteEquipes([paiement, portail], 'digital', '2027-T3', 100_000, 700_000)).toMatchObject({ coutAnnuel: 540_000, ecartAnnuel: 160_000 })
  })
  it('disponible : 100 k€ fixés, 75 k€ d\'équipes actives, l\'équipe qui démarre T3 est hors trimestre', () => {
    expect(ecartCapaciteEquipes([paiement, portail], 'digital', '2027-T2', 100_000)).toMatchObject({ coutTrimestre: 75_000, ecart: 25_000, statut: 'disponible' })
    expect(ecartCapaciteEquipes([paiement, portail], 'digital', '2027-T3', 300_000)).toMatchObject({ coutTrimestre: 195_000, statut: 'disponible' })
  })
  it('ETP staffés : toutes les personnes des équipes actives du trimestre (internes et externes), comme la capacité staffée', () => {
    const e = [eq({ personnes: 5, internes: 3, externes: 2, debut: '2027-T1' }), eq({ personnes: 4, debut: '2027-T3' }), eq({ personnes: 7, active: false })]
    expect(ecartCapaciteEquipes(e, 'digital', '2027-T2', null).etpStaffes).toBe(5)
    expect(ecartCapaciteEquipes(e, 'digital', '2027-T3', null).etpStaffes).toBe(9)
  })
  it('dépassement : 125 k€ pour 100 k€ fixés', () => {
    const e = [eq({ coutInternes: 150_000, coutExternes: 90_000 }), eq({ coutInternes: 70_000, coutExternes: 190_000 })]
    expect(ecartCapaciteEquipes(e, 'digital', '2027-T2', 100_000)).toMatchObject({ coutTrimestre: 125_000, ecart: -25_000, statut: 'depassement' })
  })
  it('vague 0 et 1 : aucune équipe, coût partiel, capacité non fixée, équipe inactive ou hors fin', () => {
    expect(ecartCapaciteEquipes([], 'digital', '2027-T2', 100_000)).toMatchObject({ statut: 'aucune_equipe', ecart: null })
    expect(ecartCapaciteEquipes([eq({ coutInternes: 60_000 }), eq({})], 'digital', '2027-T2', 100_000)).toMatchObject({ statut: 'cout_non_renseigne', coutTrimestre: null, equipesSansCout: 1, ecart: null })
    expect(ecartCapaciteEquipes([paiement], 'digital', '2027-T2', null)).toMatchObject({ statut: 'capacite_non_fixee', coutTrimestre: 75_000, ecart: null })
    expect(ecartCapaciteEquipes([eq({ coutInternes: 40_000, active: false })], 'digital', '2027-T2', 10)).toMatchObject({ statut: 'aucune_equipe' })
    expect(ecartCapaciteEquipes([eq({ coutInternes: 40_000, fin: '2027-T1' })], 'digital', '2027-T2', 10)).toMatchObject({ statut: 'aucune_equipe' })
  })
})

describe('lireEcartEquipes', () => {
  it('sans capacité fixée (Budget inactif ou exercice absent), le coût des équipes actives est donné et l\'écart ne l\'est pas', async () => {
    const deps = avecEquipes(monde(), [])
    await creerEquipe(deps)({ libelle: 'Équipe Paiement', portefeuille: 'digital', coutInternes: 180_000, coutExternes: 120_000, debut: '2027-T1' })
    const r = await lireEcartEquipes(deps)({ trimestre: '2027-T2' })
    expect(r.ok && r.valeur.portefeuilles.find((p) => p.portefeuille === 'digital')).toMatchObject({ coutTrimestre: 75_000, capaciteTrimestre: null, ecart: null, statut: 'capacite_non_fixee' })
    await creerEquipe(deps)({ libelle: 'Équipe Portail', portefeuille: 'digital', coutInternes: 40_000, debut: '2027-T3' })
    expect(r.ok && r.valeur.horsTrimestre).toEqual([])
    const r3 = await lireEcartEquipes(deps)({ trimestre: '2027-T2' })
    expect(r3.ok && r3.valeur.horsTrimestre).toEqual(['equipe_portail'])
    expect(await lireEcartEquipes(deps)({ trimestre: '2027-T9' })).toMatchObject({ ok: false })
  })
})

describe('aperçus des fenêtres (LLD exercice-budgetaire § 2.3) : rien n\'est stocké', () => {
  it('voyant de la fenêtre d\'enveloppe : vert, rouge, gris, au trimestre demandé', async () => {
    const deps = avecEquipes(monde(), [])
    await creerEquipe(deps)({ libelle: 'Équipe Paiement', portefeuille: 'digital', coutInternes: 180_000, coutExternes: 120_000, debut: '2027-T1' })
    const voir = async (enveloppe?: number) => apercuEcartEquipes(deps)({ trimestre: '2027-T2', portefeuille: 'digital', ...(enveloppe === undefined ? {} : { enveloppe }) })
    expect(await voir(400_000)).toMatchObject({ ok: true, valeur: { voyant: 'vert', ligne: { coutTrimestre: 75_000, capaciteTrimestre: 100_000, ecart: 25_000, ecartAnnuel: 100_000, statutAnnuel: 'disponible' } } })
    expect(await voir(200_000)).toMatchObject({ ok: true, valeur: { voyant: 'rouge', ligne: { ecart: -25_000, ecartAnnuel: -100_000, statutAnnuel: 'depassement' } } })
    expect(await voir()).toMatchObject({ ok: true, valeur: { voyant: 'gris', ligne: { statut: 'capacite_non_fixee', statutAnnuel: 'capacite_non_fixee' } } })
    expect(await apercuEcartEquipes(deps)({ trimestre: '2027-T2', portefeuille: 'data', enveloppe: 10 })).toMatchObject({ ok: true, valeur: { voyant: 'gris', ligne: { statut: 'aucune_equipe' } } })
    expect(await apercuEcartEquipes(deps)({ trimestre: '2027-T2', portefeuille: 'inconnu', enveloppe: 10 })).toMatchObject({ ok: false, erreur: { detail: 'portefeuille_inconnu' } })
    expect(await apercuEcartEquipes(deps)({ trimestre: '2027-T9', portefeuille: 'digital' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('coût facial de la fenêtre d\'équipe : le quart de l\'enveloppe annuelle, nul sans coût', async () => {
    const deps = avecEquipes(monde(), [])
    expect(await apercuCoutEquipe(deps)({ coutInternes: 180_000, coutExternes: 120_000 })).toEqual({ ok: true, valeur: { coutTrimestriel: 75_000 } })
    expect(await apercuCoutEquipe(deps)({})).toEqual({ ok: true, valeur: { coutTrimestriel: null } })
    expect(await apercuCoutEquipe(deps)({ coutInternes: -1 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})
