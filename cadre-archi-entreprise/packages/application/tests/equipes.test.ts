import { describe, expect, it } from 'vitest'
import type { IniId } from '@cadre/domaine'
import { affecterEquipeInitiative, creerEquipe, lireEquipes, lireRoadmapVues, modifierEquipe, rattacherEquipe } from '../src/index.ts'
import { avecEquipes, monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const lot = (n: number, surcharge: object = {}) => ({ id: `INI-001-L${String(n)}`, titre: `Lot ${String(n)}`, statut: 'a_planifier', ...surcharge })
const EQ = [
  { code: 'portail', libelle: 'Équipe Portail', portefeuille: 'digital', personnes: 4 },
  { code: 'securite', libelle: 'Sécurité', portefeuille: null, personnes: 2 },
]

describe('creerEquipe, modifierEquipe, lireEquipes', () => {
  it('crée une équipe (code dérivé du libellé), refuse un doublon et un portefeuille inconnu', async () => {
    const m = monde()
    const deps = avecEquipes(m, [])
    const a = await creerEquipe(deps)({ libelle: 'Équipe Data', portefeuille: 'data', personnes: 3 })
    expect(a.ok).toBe(true)
    expect(await creerEquipe(deps)({ libelle: 'Équipe Data', portefeuille: 'data' })).toMatchObject({ ok: false })
    expect(await creerEquipe(deps)({ libelle: 'Autre', portefeuille: 'inconnu' })).toMatchObject({ ok: false, erreur: { detail: 'portefeuille_inconnu' } })
    const l = await lireEquipes(deps)()
    expect(l.ok && l.valeur.groupes.find((g) => g.portefeuille === 'data')).toMatchObject({ capacite: 3 })
  })

  it('modifie le nombre de personnes et désactive : la capacité du portefeuille suit la somme des équipes actives', async () => {
    const m = monde()
    const deps = avecEquipes(m, EQ)
    expect((await modifierEquipe(deps)({ code: 'portail', personnes: 6 })).ok).toBe(true)
    let l = await lireEquipes(deps)()
    expect(l.ok && l.valeur.groupes.find((g) => g.portefeuille === 'digital')?.capacite).toBe(6)
    expect((await modifierEquipe(deps)({ code: 'portail', active: false })).ok).toBe(true)
    l = await lireEquipes(deps)()
    expect(l.ok && l.valeur.groupes.find((g) => g.portefeuille === 'digital')?.capacite).toBe(0)
    expect(await modifierEquipe(deps)({ code: 'inconnue', personnes: 1 })).toMatchObject({ ok: false })
  })

  it('seul l\'architecte déclare ; sans écrivain, le paramétrage n\'est pas modifiable', async () => {
    const lecteur = monde(['lecteur'])
    expect(await creerEquipe(avecEquipes(lecteur, []))({ libelle: 'X' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const m = monde()
    expect(await creerEquipe({ ...m.deps })({ libelle: 'X' })).toMatchObject({ ok: false })
  })
})

describe('affecterEquipeInitiative', () => {
  it('l\'architecte et le porteur affectent une équipe déclarée ; le lecteur est refusé ; équipe inconnue refusée', async () => {
    const m = monde()
    await m.poser(objets.initiative({ porteur: 'a.durand' }))
    const deps = avecEquipes(m, EQ)
    const r = await affecterEquipeInitiative(deps)({ initiative: INI, equipe: 'portail' })
    expect(r.ok && r.valeur).toMatchObject({ equipe: 'portail' })
    expect(await affecterEquipeInitiative(deps)({ initiative: INI, equipe: 'nope' })).toMatchObject({ ok: false, erreur: { detail: 'equipe_inconnue' } })
    const sans = await affecterEquipeInitiative(deps)({ initiative: INI, equipe: null })
    expect(sans.ok && sans.valeur.equipe).toBeNull()
    const l = monde(['lecteur'])
    await l.poser(objets.initiative())
    expect(await affecterEquipeInitiative(avecEquipes(l, EQ))({ initiative: INI, equipe: 'portail' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('un porteur ne touche pas l\'initiative d\'un autre (rôle sur l\'objet) ; une initiative close est refusée même à l\'architecte', async () => {
    const autre = monde(['porteur'], 'p.martin')
    await autre.poser(objets.initiative({ porteur: 'a.durand', creePar: 'a.durand' }))
    expect(await affecterEquipeInitiative(avecEquipes(autre, EQ))({ initiative: INI, equipe: 'portail' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const sienne = monde(['porteur'], 'p.martin')
    await sienne.poser(objets.initiative({ porteur: 'p.martin' }))
    expect((await affecterEquipeInitiative(avecEquipes(sienne, EQ))({ initiative: INI, equipe: 'portail' })).ok).toBe(true)
    const close = monde()
    await close.poser(objets.initiative({ statut: 'abandonnee' }))
    expect(await affecterEquipeInitiative(avecEquipes(close, EQ))({ initiative: INI, equipe: 'portail' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const o = await close.depot.lire(INI)
    expect(o.ok && o.valeur.type === 'initiative' && o.valeur.equipe).toBeNull()
  })
})

describe('rattacherEquipe', () => {
  it('réécrit les lots portant le texte, refuse un texte déjà reconnu ou inconnu', async () => {
    const m = monde()
    await m.poser(objets.initiative({ lots: [lot(1, { equipe: 'Facturation' }), lot(2, { equipe: 'facturation ' }), lot(3)], compteurLots: 3 }))
    const deps = avecEquipes(m, EQ)
    expect(await rattacherEquipe(deps)({ texte: 'Équipe Portail', equipe: 'portail' })).toMatchObject({ ok: false, erreur: { detail: 'texte_deja_reconnu' } })
    expect(await rattacherEquipe(deps)({ texte: 'Rien', equipe: 'portail' })).toMatchObject({ ok: false, erreur: { detail: 'texte_inconnu' } })
    const r = await rattacherEquipe(deps)({ texte: 'Facturation', equipe: 'portail' })
    expect(r.ok && r.valeur).toEqual({ lots: 2, initiatives: 1 })
    const o = await m.depot.lire(INI)
    expect(o.ok && o.valeur.type === 'initiative' && o.valeur.lots.map((x) => x.equipe)).toEqual(['portail', 'portail', null])
  })
})

describe('rattacherEquipe : tout ou rien', () => {
  it('une préparation en échec (3e initiative) n\'écrit aucune initiative', async () => {
    const m = monde()
    const avec = (id: string, extra: object = {}) => ({ ...objets.initiative({ id, lots: [{ ...lot(1, { equipe: 'Facturation' }), id: `${id}-L1` }], compteurLots: 1 }), ...extra })
    await m.poser(avec('INI-001'), avec('INI-002'), avec('INI-003', { titre: '' }) as never)
    const r = await rattacherEquipe(avecEquipes(m, EQ))({ texte: 'Facturation', equipe: 'portail' })
    expect(r.ok).toBe(false)
    for (const id of ['INI-001', 'INI-002']) {
      const o = await m.depot.lire(id as IniId)
      expect(o.ok && o.valeur.type === 'initiative' && o.valeur.lots.map((x) => x.equipe)).toEqual(['Facturation'])
    }
  })
})

describe('Roadmap capacitaire : charge et niveaux', () => {
  it('jours estimés ÷ 52,5 (210 j par an) par ETP-trimestre ; sous 50 % : orange, au-delà de la capacité : rouge', async () => {
    const m = monde()
    await m.poser(
      objets.initiative({ id: 'INI-001', portefeuille: 'digital', demarrage: '2027-T1', dureeTrimestres: 1, equipe: 'portail', lots: [lot(1, { demarrage: '2027-T1', dureeTrimestres: 1, chargeJh: 120 })], compteurLots: 1 }),
      objets.initiative({ id: 'INI-002', portefeuille: 'digital', demarrage: '2027-T2', dureeTrimestres: 1, equipe: 'portail', lots: [{ ...lot(1, { demarrage: '2027-T2', dureeTrimestres: 1, chargeJh: 300 }), id: 'INI-002-L1' }], compteurLots: 1 }),
    )
    const deps = { ...avecEquipes(m, [{ code: 'portail', libelle: 'Portail', portefeuille: 'digital', personnes: 4 }]), extensions: ['architecture', 'capacite'] as never }
    const r = await lireRoadmapVues(deps)({})
    if (!r.ok) throw new Error(JSON.stringify(r.erreur))
    const ligne = r.valeur.capacitaire.groupes.find((g) => g.portefeuille === 'digital')?.equipes.find((e) => e.equipe === 'portail')
    expect(ligne?.trimestres[0]).toMatchObject({ charge: 2.29, capacite: 4, niveau: 'normal' })
    expect(ligne?.trimestres[1]).toMatchObject({ charge: 5.71, capacite: 4, niveau: 'rouge' })
  })

  const lire = async (m: ReturnType<typeof monde>, extensions: string[], equipes: object[]) => {
    const deps = { ...avecEquipes(m, equipes as never), extensions: extensions as never }
    const r = await lireRoadmapVues(deps)({})
    if (!r.ok) throw new Error(JSON.stringify(r.erreur))
    return r.valeur.capacitaire.groupes.find((g) => g.portefeuille === 'digital')
  }
  const unLot = () => objets.initiative({ id: 'INI-001', portefeuille: 'digital', demarrage: '2027-T1', dureeTrimestres: 1, equipe: 'portail', lots: [lot(1, { demarrage: '2027-T1', dureeTrimestres: 1, chargeJh: 500 })], compteurLots: 1 })
  const PORTAIL = { code: 'portail', libelle: 'Portail', portefeuille: 'digital', personnes: 4 }

  it('extension Capacité inactive : `chargeJh` est ignoré (1 ETP) ; active : charge calculée', async () => {
    const m = monde()
    await m.poser(unLot())
    const inactive = await lire(m, ['architecture'], [PORTAIL])
    expect(inactive?.equipes[0]?.trimestres[0]).toMatchObject({ charge: 1, capacite: 4 })
    const active = await lire(m, ['architecture', 'capacite'], [PORTAIL])
    expect(active?.equipes[0]?.trimestres[0]).toMatchObject({ charge: 9.52, capacite: 4, niveau: 'rouge' })
  })

  it('une équipe désactivée a une capacité nulle : sa charge restante est rouge, comme la ligne du portefeuille', async () => {
    const m = monde()
    await m.poser(unLot())
    const g = await lire(m, ['architecture'], [{ ...PORTAIL, active: false }])
    expect(g?.capacite).toBe(0)
    expect(g?.equipes[0]?.trimestres[0]).toMatchObject({ charge: 1, capacite: 0, niveau: 'rouge' })
    expect(g?.trimestres[0]).toMatchObject({ charge: 1, capacite: 0, niveau: 'rouge' })
  })
})
