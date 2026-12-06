import { describe, expect, it } from 'vitest'
import type { CampagneId, ExerciceId, IniId, ObjetId, Result } from '@cadre/domaine'
import { definirEtalement, lireHistoriqueObjet, lireMontantsInitiative, ParametragePortefeuillesMemoire, previsualiserResteAFaire, reviserResteAFaire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Reste à faire (UX-E04-F14) : commande `reviserResteAFaire` et aperçu `previsualiserResteAFaire`, adaptateurs en mémoire. Montants fictifs.
const EXE = 'EXE-2027' as ExerciceId
const I09 = 'INI-009' as IniId
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'finance', libelle: 'Finance' }, { code: 'digital', libelle: 'Digital' }] })
const deps = (m: Monde, extensions: readonly ('architecture' | 'budget')[] = ['architecture', 'budget']) => ({ ...m.deps, extensions, portefeuilles: PTF })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
/** INI-009 (Finance) : 1 600 K€ sur 4 trimestres depuis 2027-T1, retenue dans S1. */
const i09 = (surcharge: object = {}) =>
  objets.initiative({
    id: I09, portefeuille: 'finance', statut: 'en_instruction', statutBudget: 'engagee', sousEnveloppes: [{ libelle: null, montant: 1_600_000, nature: 'capex', source: 'interne' }],
    demarrage: '2027-T1', dureeTrimestres: 4, campagneRetenue: 'EXE-2027-S1', titre: 'INI-009', ...surcharge,
  })
const monter = async (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand', ...inis: ReturnType<typeof i09>[]) => {
  const m = monde(roles, id)
  await m.poser(
    objets.exercice({
      portefeuilles: [{ portefeuille: 'finance', enveloppe: 2_400_000, tj: null, capaciteEtp: null }, { portefeuille: 'digital', enveloppe: 4_000_000, tj: null, capaciteEtp: null }],
      campagnes: [{ periode: 's1', portefeuilles: ['finance'], etat: 'cloturee' }, { periode: 't1', portefeuilles: ['digital'], etat: 'en_cours' }],
    }),
    ...(inis.length === 0 ? [i09()] : inis),
  )
  return m
}
const lue = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error(id)
  return r.valeur
}

describe('reviserResteAFaire', () => {
  it('S1 clôturée (arrêt 2027-T2) : RAF 1 000 sur 2 T → coût 1 800, build 1 800 ; note, motif, historique', async () => {
    const m = await monter()
    ok(await reviserResteAFaire(deps(m))({ id: I09, exercice: EXE, resteAFaire: 1_000_000, dureeRestante: 2, featuresLivreesPct: 40, motif: '  Lot 2 plus lourd  ' }))
    const i = await lue(m, I09)
    expect(i.resteAFaire).toEqual({ exercice: EXE, arrete: '2027-T2', passe: [{ trimestre: '2027-T1', montant: 400_000 }, { trimestre: '2027-T2', montant: 400_000 }], featuresLivreesPct: 40 })
    expect(i.coutTotalAlloue).toBe(1_800_000)
    expect(i.dureeTrimestres).toBe(4)
    const mt = ok(await lireMontantsInitiative(deps(m))({ id: I09, exercice: EXE })).montants
    expect(mt).toMatchObject({ buildExercice: 1_800_000, report: 0, coutTotalAlloue: 1_800_000 })
    const histo = ok(await lireHistoriqueObjet(deps(m))({ id: I09 }))
    expect(histo[0]?.note).toMatchObject({ action: 'reviserResteAFaire', motif: 'Lot 2 plus lourd' })
    expect(histo[0]?.changements.map((c) => c.champ).toSorted()).toEqual(['coutTotalAlloue', 'resteAFaire'])
    expect(histo[0]?.changements.find((c) => c.champ === 'resteAFaire')).toMatchObject({ avant: null, apres: '2027-T2' })
  })

  it('campagne de clôture désignée : arrêt à sa fin ; hors portefeuille refusée', async () => {
    const m = await monter()
    ok(await reviserResteAFaire(deps(m))({ id: I09, exercice: EXE, campagne: 'EXE-2027-S1' as CampagneId, resteAFaire: 800_000, dureeRestante: 2 }))
    expect((await lue(m, I09)).resteAFaire?.arrete).toBe('2027-T2')
    expect((await lue(m, I09)).coutTotalAlloue).toBeNull()
    expect(await reviserResteAFaire(deps(m))({ id: I09, exercice: EXE, campagne: 'EXE-2027-T1' as CampagneId, resteAFaire: 1, dureeRestante: 1 }))
      .toEqual({ ok: false, erreur: { code: 'validation', chemin: 'campagne', detail: 'campagne_hors_portefeuille' } })
  })

  it('étaler est ensuite refusé (V14-11)', async () => {
    const m = await monter()
    ok(await reviserResteAFaire(deps(m))({ id: I09, exercice: EXE, resteAFaire: 1_000_000, dureeRestante: 3 }))
    expect(await definirEtalement(deps(m))({ id: I09, exercice: EXE, build: 1_000_000 })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'build', detail: 'reste_a_faire_revu' } })
  })

  it('refus : non retenue dans une campagne, non_retenue, sans trimestre, durée hors bornes, montant négatif, exercice clos', async () => {
    const m = await monter(['architecte'], 'a.durand', i09(), i09({ id: 'INI-010', campagneRetenue: null }), i09({ id: 'INI-011', statutBudget: 'non_retenue' }), i09({ id: 'INI-012', demarrage: null }))
    const r = reviserResteAFaire(deps(m))
    expect(await r({ id: 'INI-010' as IniId, exercice: EXE, resteAFaire: 1, dureeRestante: 1 })).toEqual({ ok: false, erreur: { code: 'etat_incompatible', id: 'INI-010', statut: 'non_retenue_dans_une_campagne' } })
    expect(await r({ id: 'INI-011' as IniId, exercice: EXE, resteAFaire: 1, dureeRestante: 1 })).toMatchObject({ ok: false, erreur: { statut: 'non_retenue_dans_une_campagne' } })
    expect(await r({ id: 'INI-012' as IniId, exercice: EXE, resteAFaire: 1, dureeRestante: 1 })).toMatchObject({ ok: false, erreur: { statut: 'sans_trimestre' } })
    expect(await r({ id: I09, exercice: EXE, resteAFaire: 1, dureeRestante: 9 })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'dureeRestante', detail: 'duree_invalide' } })
    expect(await r({ id: I09, exercice: EXE, resteAFaire: -1, dureeRestante: 1 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    await m.poser(objets.exercice({ statut: 'clos' }))
    expect(await r({ id: I09, exercice: EXE, resteAFaire: 1, dureeRestante: 1 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', id: 'EXE-2027' } })
    expect((await lue(m, I09)).resteAFaire).toBeNull()
  })

  it('droits : porteur sur la sienne, pas sur une autre ; décideur accepté ; lecteur refusé', async () => {
    const sienne = await monter(['porteur'], 'p.leroy', i09({ porteur: 'p.leroy' }))
    ok(await reviserResteAFaire(deps(sienne))({ id: I09, exercice: EXE, resteAFaire: 900_000, dureeRestante: 2 }))
    const autre = await monter(['porteur'], 'p.leroy', i09({ porteur: 'autre' }))
    expect(await reviserResteAFaire(deps(autre))({ id: I09, exercice: EXE, resteAFaire: 900_000, dureeRestante: 2 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const decideur = await monter(['decideur'], 'd.martin', i09({ porteur: 'autre' }))
    ok(await reviserResteAFaire(deps(decideur))({ id: I09, exercice: EXE, resteAFaire: 900_000, dureeRestante: 2 }))
    const lecteur = await monter(['lecteur'], 'l.bernard')
    expect(await reviserResteAFaire(deps(lecteur))({ id: I09, exercice: EXE, resteAFaire: 900_000, dureeRestante: 2 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('Q5 : le chef de projet revoit la sienne quel que soit son statut non final (en_realisation, decidee), porteur ou créateur ; pas une autre, pas une clôturée', async () => {
    for (const statut of ['en_realisation', 'decidee', 'en_arbitrage'] as const) {
      const porteur = await monter(['porteur'], 'p.leroy', i09({ porteur: 'p.leroy', statut }))
      ok(await reviserResteAFaire(deps(porteur))({ id: I09, exercice: EXE, resteAFaire: 900_000, dureeRestante: 2 }))
      expect((await lue(porteur, I09)).resteAFaire).not.toBeNull()
    }
    const createur = await monter(['porteur'], 'p.leroy', i09({ porteur: 'autre', creePar: 'p.leroy', statut: 'en_realisation' }))
    ok(await reviserResteAFaire(deps(createur))({ id: I09, exercice: EXE, resteAFaire: 900_000, dureeRestante: 2 }))
    const autre = await monter(['porteur'], 'p.leroy', i09({ porteur: 'autre', statut: 'en_realisation' }))
    expect(await reviserResteAFaire(deps(autre))({ id: I09, exercice: EXE, resteAFaire: 900_000, dureeRestante: 2 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const close = await monter(['porteur'], 'p.leroy', i09({ porteur: 'p.leroy', statut: 'cloturee' }))
    expect(await reviserResteAFaire(deps(close))({ id: I09, exercice: EXE, resteAFaire: 900_000, dureeRestante: 2 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const architecte = await monter(['architecte'], 'a.durand', i09({ porteur: 'autre', statut: 'en_realisation' }))
    ok(await reviserResteAFaire(deps(architecte))({ id: I09, exercice: EXE, resteAFaire: 900_000, dureeRestante: 2 }))
  })

  it('extension Budget inactive : refusé, rien d’écrit', async () => {
    const m = await monter()
    expect(await reviserResteAFaire(deps(m, ['architecture']))({ id: I09, exercice: EXE, resteAFaire: 1, dureeRestante: 1 })).toMatchObject({ ok: false })
    expect((await lue(m, I09)).resteAFaire).toBeNull()
  })
})

describe('previsualiserResteAFaire', () => {
  it('sans saisie : plan actuel ; avec saisie : avant / après arrondis à l’euro', async () => {
    const m = await monter(['lecteur'], 'l.bernard')
    const p = previsualiserResteAFaire(deps(m))
    expect(ok(await p({ id: I09, exercice: EXE }))).toMatchObject({ arrete: '2027-T2', passe: 800_000, resteAuBudget: 800_000, resteAFaire: 800_000, dureeRestante: 2, ecart: 0, refus: null })
    const a = ok(await p({ id: I09, exercice: EXE, resteAFaire: 1_000_000, dureeRestante: 3 }))
    expect(a).toMatchObject({ ecart: 200_000, coutTotalRevu: 1_800_000, parTrimestre: 333_333, apres: { buildExercice: 1_466_667, report: 333_333 } })
    expect(a.trimestres.map((t) => t.apres)).toEqual([400_000, 400_000, 333_333, 333_333, 333_333, 0, 0, 0])
    expect(ok(await p({ id: I09, exercice: EXE, dureeRestante: 20 })).refus).toBe('duree_invalide')
    expect((await lue(m, I09)).resteAFaire).toBeNull()
  })

  it('entrée invalide, initiative inconnue, extension inactive', async () => {
    const m = await monter()
    expect(await previsualiserResteAFaire(deps(m))({ id: I09, exercice: EXE, campagne: 'X' as CampagneId })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await previsualiserResteAFaire(deps(m))({ id: 'INI-999' as IniId, exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await previsualiserResteAFaire(deps(m, ['architecture']))({ id: I09, exercice: EXE })).toMatchObject({ ok: false })
  })
})
