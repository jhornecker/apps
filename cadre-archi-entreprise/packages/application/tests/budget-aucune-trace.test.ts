import { describe, expect, it } from 'vitest'
import type { ExerciceId, IniId, ObjetId, Result } from '@cadre/domaine'
import { acterSnapshot, definirSousEnveloppes, lireFiche, lireHistoriqueObjet, listerVersions, ParametragePortefeuillesMemoire, ouvrirCampagne, prendreSnapshot, retenirDansCampagne } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const EXE = 'EXE-2027' as ExerciceId
const BUDGET = ['architecture', 'budget'] as const
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: ['digital'].map((code) => ({ code, libelle: code })) })
const actif = (m: Monde) => ({ ...m.deps, extensions: BUDGET, portefeuilles: PTF })
const sous = (montant: number) => [{ montant, nature: 'capex' as const, source: 'interne' as const }]
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}

describe('extension Budget inactive : aucune trace d’un arbitrage ni d’une retenue (RV33 : la restauration est retirée, la retenue par campagne la remplace dans ce scénario)', () => {
  const jeu = async () => {
    const m = monde(['architecte'], 'a.durand')
    await m.poser(
      objets.exercice({ portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000, tj: null, capaciteEtp: null }] }),
      objets.initiative({ id: 'INI-001', portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: sous(480_000), demarrage: '2027-T1' }),
      objets.revue({ id: 'INS-01', typeInstance: 'comite_portefeuille', organe: null, titre: 'Comité', date: '2027-01-12' }),
    )
    m.horloge.avancer(60)
    const photo = ok(await prendreSnapshot(actif(m))({ exercice: EXE, nom: 'Photo' }))
    m.horloge.avancer(60)
    ok(await definirSousEnveloppes(actif(m))({ id: 'INI-001' as IniId, sousEnveloppes: sous(300_000) }))
    m.horloge.avancer(60)
    ok(await ouvrirCampagne(actif(m))({ exercice: EXE, nature: 'annuelle' }))
    ok(await retenirDansCampagne(actif(m))({ id: 'INI-001' as IniId, campagne: 'EXE-2027-A' as never }))
    m.horloge.avancer(60)
    const decision = ok(await acterSnapshot(actif(m))({ id: photo.id, seance: 'INS-01', titre: 'Arbitrage' }))
    return { m, decision }
  }

  it('avec l’extension : la décision d’arbitrage et la note de retenue existent', async () => {
    const { m, decision } = await jeu()
    expect(ok(await lireFiche(actif(m))({ id: decision.id })).objet.id).toBe(decision.id)
    expect(ok(await lireFiche(actif(m))({ id: 'INS-01' as ObjetId })).entrants.map((e) => e.source.id)).toContain(decision.id)
    expect(ok(await listerVersions(actif(m))({ id: 'INI-001' as ObjetId })).some((v) => v.note?.action === 'retenirDansCampagne')).toBe(true)
  })

  it('sans l’extension : fiche, entrants, historique et versions ne montrent rien du budget', async () => {
    const { m, decision } = await jeu()
    const inactif = m.deps
    expect(await lireFiche(inactif)({ id: decision.id })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: decision.id } })
    expect(await lireFiche(inactif)({ id: EXE as ObjetId })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: EXE } })
    const seance = ok(await lireFiche(inactif)({ id: 'INS-01' as ObjetId }))
    expect(seance.entrants.map((e) => e.source.id)).not.toContain(decision.id)
    expect(JSON.stringify(seance)).not.toContain(decision.id)
    expect(await lireHistoriqueObjet(inactif)({ id: decision.id })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: decision.id } })
    expect(await listerVersions(inactif)({ id: decision.id })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: decision.id } })
    const historique = ok(await lireHistoriqueObjet(inactif)({ id: 'INI-001' as ObjetId }))
    expect(JSON.stringify(historique)).not.toMatch(/retenirDansCampagne|campagneRetenue|EXE-2027-A|definirSousEnveloppes|CLI-/)
    const versions = ok(await listerVersions(inactif)({ id: 'INI-001' as ObjetId }))
    expect(versions.every((v) => v.note === null)).toBe(true)
    expect(JSON.stringify(ok(await lireFiche(inactif)({ id: 'INI-001' as ObjetId })))).not.toContain(decision.id)
  })
})
