import type { IniId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { assemblerFaitsPorteB, indexerFaitsPorteB, lireValidation } from '../src/index.ts'
import { carteDeRevue } from '../src/dossier/carte-revue.ts'
import { avecAttenduManuel } from './revues-outils.ts'
import { avecEquipes, monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId

const faits = async (roles: Parameters<typeof monde>[0] = ['architecte'], budget = false) => {
  const m = monde(roles)
  const base = avecEquipes(m, [{ code: 'portail', libelle: 'Équipe Portail', portefeuille: 'digital', personnes: 6, coutInternes: 100_000, coutExternes: 44_000 } as never])
  const deps = avecAttenduManuel(budget ? { ...base, extensions: ['architecture', 'budget'] as never } : base)
  if (budget) {
    await m.poser(objets.exercice({
      enveloppe: 3_000_000, campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }],
      portefeuilles: [{ portefeuille: 'digital', enveloppe: 420_000 }],
    }))
  }
  await m.poser(
    objets.revue({ id: 'INS-01', typeInstance: 'comite_investissement', organe: null, date: '2027-01-14' }),
    objets.enjeu({ id: 'ENJ-01', niveau: 'strategique', titre: 'Améliorer l\'expérience client' }),
    objets.enjeu({ id: 'ENJ-02', titre: 'Parcours en ligne', porteur: 'direction Digital', liens: [{ type: 'repond_a', cible: 'ENJ-01' }], resultatsCles: [{ id: 'KR-1', libelle: 'Actes en self-care', mode: 'saisi', unite: 'nombre', depart: 8, actuel: 8, cible: 12 }] }),
    objets.initiative({
      portefeuille: 'digital', equipe: 'portail', validation: 'avant_projet', porteur: 'c.moreau', sponsor: 'h.lambert',
      revues: [{ id: 'INI-001-E1', type: 'b', creeLe: '2026-11-20', creePar: 'a.durand', seance: 'INS-01', attendus: [{ code: 'note_comite', statut: 'partiel', note: 'v0.6' }] }], compteurRevues: 1,
      liens: [{ type: 'sert', cible: 'ENJ-02' }],
    }),
  )
  const vue = await lireValidation(deps)({ id: INI })
  if (!vue.ok) throw new Error('validation')
  const revue = vue.valeur.revues.find((r) => r.type === 'b')
  const ini = await m.index.lire(INI)
  if (revue === undefined || ini?.type !== 'initiative') throw new Error('introuvable')
  return assemblerFaitsPorteB(deps, ini, vue.valeur, carteDeRevue(ini, revue, 'Lancement', true), { date: '2026-11-29', version: 1 })
}

describe('assemblerFaitsPorteB (deck de la porte B, D1)', () => {
  it('rassemble la garde, les enjeux servis et leur stratégique, les résultats clés, les porteurs, les attendus', async () => {
    const f = await faits()
    expect(f.garde).toMatchObject({ initiative: { id: INI }, portefeuille: { code: 'digital' }, porte: { code: 'b', prevue: '2027-01-14' }, photographie: { version: 1 } })
    expect(f.enjeux).toMatchObject({ statut: 'ok', donnees: { strategiquesTotal: 1, strategiquesTouches: 1 } })
    const lignes = f.enjeux.statut === 'ok' ? f.enjeux.donnees.lignes : []
    expect(lignes[0]).toMatchObject({ id: 'ENJ-02', lien: 'direct', porteur: 'direction Digital', strategique: { code: 'S1', titre: 'Améliorer l\'expérience client' } })
    expect(f.okr.statut === 'ok' && f.okr.donnees.resultats[0]).toMatchObject({ ref: 'okr.ENJ-02.KR-1', mode: 'saisi', actuel: 8, cible: 12 })
    expect(f.porteurs).toMatchObject({ statut: 'ok', donnees: { porteurIt: 'C. Moreau', sponsor: 'h.lambert', architecteReferent: null, equipe: { code: 'portail', personnes: 6 } } })
    expect(f.decision.attendus).toContainEqual({ ref: 'attendu.note_comite', code: 'note_comite', statut: 'partiel', source: 'declare', note: 'v0.6' })
  })
  it('sans l\'extension Budget, la section budget est inaccessible et ne porte aucune donnée ; le reste du deck est produit', async () => {
    const f = await faits()
    expect(f.budget).toEqual({ statut: 'inaccessible' })
    expect(f.trajectoire.statut).toBe('ok')
  })
  it('l\'index des faits ne contient que des valeurs du code : références stables, origine, notes citables', async () => {
    const index = indexerFaitsPorteB(await faits())
    expect(index.get('garde.seance')).toMatchObject({ valeur: '2027-01-14', origine: 'instance' })
    expect(index.get('enjeu.ENJ-02')).toMatchObject({ valeur: 'direct', origine: 'enjeux' })
    expect(index.get('okr.ENJ-02.KR-1')).toMatchObject({ origine: 'okr' })
    expect(index.get('attendu.note_comite.note')).toMatchObject({ valeur: 'v0.6' })
    expect(index.has('budget.total')).toBe(false)
  })
  it('avec l\'extension Budget : situation du portefeuille (écran Budget) et signal des équipes, lus avec les droits, et cités en k€', async () => {
    const f = await faits(['architecte'], true)
    expect(f.budget.statut).toBe('ok')
    const b = f.budget.statut === 'ok' ? f.budget.donnees : null
    expect(b?.situation).toMatchObject({ enveloppe: 420_000, voyant: expect.any(String) })
    expect(b?.situation?.disponible).toBe(420_000 - (b?.situation?.arbitre ?? 0))
    expect(b?.equipes).toMatchObject({ capaciteAnnuelle: 420_000, coutAnnuel: 144_000, ecartAnnuel: 276_000 })
    expect(f.porteurs.statut === 'ok' && f.porteurs.donnees.equipe?.coutTrimestre).toBe(36_000)
    const index = indexerFaitsPorteB(f)
    expect(index.get('equipes.ecart_annuel')).toMatchObject({ valeur: 276, origine: 'equipe' })
    expect(index.get('budget.disponible')?.libelle).toContain('k€')
  })
  it('lecteur : mêmes faits lus avec ses droits (aucune lecture « en administrateur »)', async () => {
    const f = await faits(['lecteur'])
    expect(f.enjeux.statut).toBe('ok')
  })
})
