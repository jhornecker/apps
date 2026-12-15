import { describe, expect, it } from 'vitest'
import type { IniId } from '@cadre/domaine'
import { changerStatutLot, lireLotsInitiative } from '../src/index.ts'
import { avecEquipes, monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const lot = (n: number, statut = 'a_planifier', surcharge: object = {}) => ({ id: `INI-001-L${String(n)}`, titre: `Lot ${String(n)}`, statut, ...surcharge })

describe('LireLotsInitiative (RG-LOT-04)', () => {
  it('rend les lots, leur cycle atteignable et la consolidation calculée (jamais saisie)', async () => {
    const m = monde()
    await m.poser(objets.initiative({ statut: 'en_instruction', lots: [lot(1, 'livre'), lot(2, 'en_cours'), lot(3, 'a_planifier'), lot(4, 'abandonne')], compteurLots: 4 }))
    const r = await lireLotsInitiative(m.deps)({ id: INI })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur).toMatchObject({ initiative: INI, etape: 'en_instruction', modifiable: true })
    expect(r.valeur.lots.map((l) => [l.id, l.statut, l.statutsAtteignables, l.supprimable])).toEqual([
      ['INI-001-L1', 'livre', [], false],
      ['INI-001-L2', 'en_cours', ['livre', 'abandonne'], false],
      ['INI-001-L3', 'a_planifier', ['planifie', 'abandonne'], true],
      ['INI-001-L4', 'abandonne', [], true],
    ])
    expect(r.valeur.consolidation).toMatchObject({ implicite: false, etat: 'en_cours', avancement: { livres: 1, total: 3 }, periode: null, alerte: 'orange' })
  })
  it('la consolidation suit les changements de statut des lots', async () => {
    const m = monde()
    await m.poser(objets.initiative({ lots: [lot(1, 'en_cours')], compteurLots: 1 }))
    await changerStatutLot(m.deps)({ lot: 'INI-001-L1' as never, vers: 'livre' })
    const r = await lireLotsInitiative(m.deps)({ id: INI })
    expect(r.ok && r.valeur.consolidation).toMatchObject({ etat: 'livree', avancement: { livres: 1, total: 1 } })
  })
  it('une initiative sans lot : lot implicite, jamais d\'invention de période', async () => {
    const m = monde()
    await m.poser(objets.initiative({ statut: 'en_realisation' }))
    const r = await lireLotsInitiative(m.deps)({ id: INI })
    expect(r.ok && r.valeur.lots).toEqual([])
    expect(r.ok && r.valeur.consolidation).toMatchObject({ implicite: true, etat: 'en_cours', avancement: { livres: 0, total: 1 }, periode: null })
  })
  it('modifiable : l\'architecte oui ; le porteur sur ses initiatives ; pas le lecteur, ni une initiative terminée', async () => {
    const arch = monde()
    await arch.poser(objets.initiative())
    expect((await lireLotsInitiative(arch.deps)({ id: INI }))).toMatchObject({ valeur: { modifiable: true } })
    const proprio = monde(['porteur'], 'p.martin')
    await proprio.poser(objets.initiative({ porteur: 'p.martin' }))
    expect((await lireLotsInitiative(proprio.deps)({ id: INI }))).toMatchObject({ valeur: { modifiable: true } })
    const autre = monde(['porteur'], 'p.martin')
    await autre.poser(objets.initiative({ porteur: 'l.petit', creePar: 'l.petit' }))
    expect((await lireLotsInitiative(autre.deps)({ id: INI }))).toMatchObject({ valeur: { modifiable: false } })
    const lecteur = monde(['lecteur'])
    await lecteur.poser(objets.initiative())
    expect((await lireLotsInitiative(lecteur.deps)({ id: INI }))).toMatchObject({ valeur: { modifiable: false } })
    const fin = monde()
    await fin.poser(objets.initiative({ statut: 'cloturee' }))
    expect((await lireLotsInitiative(fin.deps)({ id: INI }))).toMatchObject({ valeur: { modifiable: false } })
  })
  it('initiative inconnue : introuvable', async () => {
    expect(await lireLotsInitiative(monde().deps)({ id: 'INI-099' as IniId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('RG-REV-27 : un lot en cours hors des lots couverts lève l\'alerte ; rien d\'alerté une fois la porte B atteinte ou le projet lancé sans revue (porte non passée)', async () => {
    const m = monde()
    await m.poser(objets.initiative({ lots: [lot(1, 'en_cours')], compteurLots: 1 }))
    const r = await lireLotsInitiative(m.deps)({ id: INI })
    expect(r.ok && r.valeur.lots[0]?.alertes).toEqual(['lot_hors_perimetre'])
    expect(r.ok && r.valeur.consolidation.alerte).toBe('orange')
    const apres = monde()
    await apres.poser(objets.initiative({ validation: 'en_realisation', lots: [lot(1, 'en_cours')], compteurLots: 1 }))
    const r2 = await lireLotsInitiative(apres.deps)({ id: INI })
    expect(r2.ok && r2.valeur.lots[0]?.alertes).toEqual([])
    expect(r2.ok && r2.valeur.consolidation.alerte).toBeNull()
  })
  it('un lot en cours d\'une initiative suspendue lève « lot en cours suspendue »', async () => {
    const m = monde()
    await m.poser(objets.initiative({ validation: 'suspendue', lots: [lot(1, 'en_cours')], compteurLots: 1 }))
    const r = await lireLotsInitiative(m.deps)({ id: INI })
    expect(r.ok && r.valeur.lots[0]?.alertes).toEqual(['lot_en_cours_suspendue'])
  })
})

describe('lireLotsInitiative : démarrage, taille, minimum et reste à découper', () => {
  it('rend la date de démarrage partagée, la taille, la somme des lots (minimum) et le reste à découper', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', dateSouhaitee: '2027-T2', demarrage: '2027-T2', dureeTrimestres: 15, lots: [{ id: 'INI-001-L1', titre: 'Un', statut: 'a_planifier', dureeTrimestres: 4 }, { id: 'INI-001-L2', titre: 'Deux', statut: 'a_planifier', dureeTrimestres: 6 }], compteurLots: 2 }))
    const r = await lireLotsInitiative(m.deps)({ id: 'INI-001' as never })
    if (!r.ok) throw new Error('lecture attendue')
    expect([r.valeur.demarrage, r.valeur.dureeTrimestres, r.valeur.minimum, r.valeur.reste]).toEqual(['2027-T2', 15, 10, 5])
  })
})

describe('lireLotsInitiative : dates et équipes (UX-E12-F02)', () => {
  it('alerte lot_avant_demarrage ; choix d\'équipes : celles du portefeuille d\'abord, puis les transverses', async () => {
    const m = monde()
    const deps = avecEquipes(m, [
      { code: 'alpha', libelle: 'Alpha', portefeuille: 'digital', personnes: 3 },
      { code: 'gamma', libelle: 'Gamma', portefeuille: 'data', personnes: 2 },
      { code: 'securite', libelle: 'Sécurité', portefeuille: null, personnes: 1 },
    ])
    await m.poser(objets.initiative({ portefeuille: 'digital', demarrage: '2027-T3', equipe: 'alpha', lots: [lot(1, 'a_planifier', { demarrage: '2027-T1', equipe: 'securite' }), lot(2), lot(3, 'a_planifier', { equipe: 'Texte libre' })], compteurLots: 3 }))
    const r = await lireLotsInitiative(deps)({ id: INI })
    if (!r.ok) throw new Error('lecture attendue')
    expect(r.valeur.lots[0]?.alertes).toContain('lot_avant_demarrage')
    expect(r.valeur.choixEquipes.map((c) => [c.code, c.groupe])).toEqual([['alpha', 'portefeuille'], ['securite', 'transverse'], ['gamma', 'autre']])
    expect(r.valeur.equipeInitiative).toMatchObject({ genre: 'declaree', code: 'alpha' })
    expect(r.valeur.lots[0]).toMatchObject({ equipePropre: { genre: 'declaree', code: 'securite' }, equipeEffective: { genre: 'declaree', code: 'securite' } })
    expect(r.valeur.lots[1]).toMatchObject({ equipePropre: null, equipeEffective: { genre: 'declaree', code: 'alpha' } })
    expect(r.valeur.lots[2]).toMatchObject({ equipePropre: { genre: 'non_reconnue', texte: 'Texte libre' } })
  })
  it('un ancien texte libre est reconnu par son libellé normalisé', async () => {
    const m = monde(['lecteur'])
    const deps = avecEquipes(m, [{ code: 'portail', libelle: 'Équipe Portail', portefeuille: 'digital', personnes: 3 }])
    await m.poser(objets.initiative({ portefeuille: 'digital', lots: [lot(1, 'a_planifier', { equipe: 'equipe portail' })], compteurLots: 1 }))
    const r = await lireLotsInitiative(deps)({ id: INI })
    expect(r.ok && r.valeur.lots[0]?.equipePropre).toMatchObject({ genre: 'declaree', code: 'portail' })
  })
})

describe('LireLotsInitiative : lot précédent d\'un lot « à la suite » (RG-OLO-03)', () => {
  it('suiteDe : premier lot non daté nul, deuxième = le premier, lot daté nul, lot à dater nul', async () => {
    const m = monde()
    await m.poser(objets.initiative({ statut: 'en_instruction', demarrage: '2027-T1', lots: [lot(1), lot(2), lot(3, 'a_planifier', { demarrage: '2027-T4' }), lot(4)], compteurLots: 4 }))
    const r = await lireLotsInitiative(m.deps)({ id: INI })
    expect(r.ok && r.valeur.lots.map((l) => [l.id, l.suiteDe, l.periode?.debut ?? null])).toEqual([
      ['INI-001-L1', null, '2027-T1'], ['INI-001-L2', 'INI-001-L1', '2027-T2'], ['INI-001-L3', null, '2027-T4'], ['INI-001-L4', 'INI-001-L3', '2028-T1'],
    ])
    const sans = monde()
    await sans.poser(objets.initiative({ statut: 'en_instruction', lots: [lot(1), lot(2)], compteurLots: 2 }))
    const a = await lireLotsInitiative(sans.deps)({ id: INI })
    expect(a.ok && a.valeur.lots.map((l) => [l.suiteDe, l.periode])).toEqual([[null, null], [null, null]])
  })
})

