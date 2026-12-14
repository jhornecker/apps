import { IdentiteMemoire } from '../src/index.ts'
import { describe, expect, it } from 'vitest'
import { modifierRevue, preparerRevue, retirerRevue } from '../src/commandes/revues-gestion.ts'
import { proposerDecisionRevue } from '../src/commandes/revues-decision.ts'
import { RevueIniId } from '@cadre/domaine'
import { commeAdmin, INI, mondeRevues, PORTEUR, revuesDe, SEANCE, SEANCE_2, seance } from './revues-outils.ts'

const E1 = RevueIniId.parse('INI-001-E1')
const DUREE = { ecart: { dureeTrimestres: 2 } }

describe('preparerRevue', () => {
  it('prépare une porte B avec un identifiant attribué par le serveur et écrit l\'initiative', async () => {
    const m = await mondeRevues()
    const r = await preparerRevue(m.deps)({ id: INI, type: 'b', seance: SEANCE, budgetPropose: DUREE })
    expect(r.ok && r.valeur.revue.id).toBe('INI-001-E1')
    expect(r.ok && r.valeur.regularisation).toBe(false)
    const i = await revuesDe(m)
    expect(i?.revues.map((x) => x.id)).toEqual(['INI-001-E1'])
    expect(i?.compteurRevues).toBe(1)
    expect(i?.revues[0]?.budgetPropose?.ecart.dureeTrimestres).toBe(2)
  })

  it('refuse une seconde revue du même type tant que la première est ouverte (RG-REV-01)', async () => {
    const m = await mondeRevues()
    expect((await preparerRevue(m.deps)({ id: INI, type: 'b' })).ok).toBe(true)
    const r = await preparerRevue(m.deps)({ id: INI, type: 'b' })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'revue_refusee' } })
    expect((await revuesDe(m))?.revues).toHaveLength(1)
  })

  it('refuse une revue intermédiaire hors réalisation (RG-REV-03) et exige son motif', async () => {
    const m = await mondeRevues()
    expect(await preparerRevue(m.deps)({ id: INI, type: 'intermediaire', motif: 'budget' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee' } })
    const enRealisation = await mondeRevues(['architecte'], 'a.durand', { validation: 'en_realisation' })
    expect(await preparerRevue(enRealisation.deps)({ id: INI, type: 'intermediaire' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'motif' } })
    expect((await preparerRevue(enRealisation.deps)({ id: INI, type: 'intermediaire', motif: 'budget' })).ok).toBe(true)
  })

  it('refuse un motif sur une porte, un périmètre en lots pour la porte A et un lot inconnu', async () => {
    const m = await mondeRevues()
    expect(await preparerRevue(m.deps)({ id: INI, type: 'b', motif: 'budget' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'motif' } })
    expect((await preparerRevue(m.deps)({ id: INI, type: 'a', perimetre: { portee: 'lots', lots: ['INI-001-L1' as never] } })).ok).toBe(false)
    expect((await preparerRevue(m.deps)({ id: INI, type: 'b', perimetre: { portee: 'lots', lots: ['INI-001-L9' as never] } })).ok).toBe(false)
  })

  it('accepte une séance passée comme régularisation et refuse une séance d\'un autre type d\'instance (RG-REV-05)', async () => {
    const m = await mondeRevues()
    await m.poser(seance('INS-03', '2026-10-01'), seance('INS-04', '2027-02-01', { typeInstance: 'comite_dsi' }))
    const passee = await preparerRevue(m.deps)({ id: INI, type: 'b', seance: 'INS-03' as never })
    expect(passee.ok && passee.valeur.regularisation).toBe(true)
    const autre = await preparerRevue(m.deps)({ id: INI, type: 'a', seance: 'INS-04' as never })
    expect(autre).toMatchObject({ ok: false, erreur: { code: 'revue_refusee' } })
  })

  it('refuse un montant sans l\'extension Budget et une entrée hors schéma', async () => {
    const m = await mondeRevues()
    expect(await preparerRevue(m.deps)({ id: INI, type: 'b', budgetPropose: { ecart: { montant: 50_000 } } })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    expect(await preparerRevue(m.deps)({ id: INI, type: 'b', budgetPropose: { ecart: { montant: 1 }, total: { montant: 2 } } })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await preparerRevue(m.deps)({ id: INI, type: 'z' as never })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('retire les caractères de contrôle d\'un texte libre', async () => {
    const m = await mondeRevues()
    const r = await preparerRevue(m.deps)({ id: INI, type: 'b', precision: 'Lots\u0007 un et deux' })
    expect(r.ok && r.valeur.revue.precision).toBe('Lots  un et deux')
  })

  it('droits : le porteur agit sur sa propre initiative, pas sur celle d\'un autre ; le lecteur est refusé', async () => {
    const proprio = await mondeRevues(['porteur'], PORTEUR)
    expect((await preparerRevue(proprio.deps)({ id: INI, type: 'b' })).ok).toBe(true)
    const autre = await mondeRevues(['porteur'], 'p.autre')
    expect(await preparerRevue(autre.deps)({ id: INI, type: 'b' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'preparerRevue' } })
    expect((await revuesDe(autre))?.revues).toHaveLength(0)
    const lecteur = await mondeRevues(['lecteur'])
    expect(await preparerRevue(lecteur.deps)({ id: INI, type: 'b' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'preparerRevue' } })
    const sans = await mondeRevues([])
    expect(await preparerRevue({ ...sans.deps, identite: new IdentiteMemoire() })({ id: INI, type: 'b' })).toEqual({ ok: false, erreur: { code: 'non_authentifie' } })
  })

  it('refuse une initiative finale et une initiative inconnue', async () => {
    const m = await mondeRevues(['architecte'], 'a.durand', { statut: 'abandonnee', motifAbandon: 'Doublon', dateAbandon: '2026-11-01', statutAvantAbandon: 'en_instruction' })
    expect((await preparerRevue(m.deps)({ id: INI, type: 'b' })).ok).toBe(false)
    const m2 = await mondeRevues()
    expect(await preparerRevue(m2.deps)({ id: 'INI-099' as never, type: 'b' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('modifierRevue', () => {
  it('modifie la précision et la séance d\'une revue ouverte', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b', seance: SEANCE })
    const r = await modifierRevue(m.deps)({ id: INI, revue: E1, precision: 'Phase 1', seance: SEANCE_2 })
    expect(r.ok).toBe(true)
    const revue = (await revuesDe(m))?.revues[0]
    expect(revue?.precision).toBe('Phase 1')
    expect(revue?.seance).toBe(SEANCE_2)
  })

  it('déplace l\'inscription de la décision ouverte quand la séance change', async () => {
    const m = await mondeRevues()
    const a = commeAdmin(m)
    await preparerRevue(a)({ id: INI, type: 'b', seance: SEANCE, budgetPropose: DUREE })
    const d = await proposerDecisionRevue(a)({ revue: E1, issue: 'go' })
    expect(d.ok).toBe(true)
    await modifierRevue(a)({ id: INI, revue: E1, seance: SEANCE_2 })
    const lue = await m.index.lire(d.ok ? d.valeur.id : INI)
    const inscrites = lue?.type === 'decision' ? lue.liens.filter((l) => l.type === 'inscrit_a').map((l) => l.cible) : []
    expect(inscrites).toEqual([SEANCE_2])
  })

  it('refuse une revue inconnue, un champ inconnu, et un motif retiré à une intermédiaire', async () => {
    const m = await mondeRevues(['architecte'], 'a.durand', { validation: 'en_realisation' })
    expect(await modifierRevue(m.deps)({ id: INI, revue: E1, precision: 'x' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    await preparerRevue(m.deps)({ id: INI, type: 'intermediaire', motif: 'budget' })
    expect(await modifierRevue(m.deps)({ id: INI, revue: E1, motif: null })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'motif' } })
    expect(await modifierRevue(m.deps)({ id: INI, revue: E1, inconnu: 1 } as never)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('refuse une revue d\'une autre initiative que celle du chemin', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b' })
    expect(await modifierRevue(m.deps)({ id: 'INI-002' as never, revue: E1, precision: 'x' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'revue' } })
  })

  it('droits : un porteur étranger est refusé', async () => {
    const m = await mondeRevues(['architecte'])
    await preparerRevue(m.deps)({ id: INI, type: 'b' })
    const autre = { ...m.deps, identite: IdentiteMemoire.avecRoles('p.autre', 'porteur') }
    expect(await modifierRevue(autre)({ id: INI, revue: E1, precision: 'x' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'modifierRevue' } })
  })
})

describe('retirerRevue', () => {
  it('retire une revue ouverte avec son motif ; le compteur ne baisse pas', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b' })
    expect((await retirerRevue(m.deps)({ id: INI, revue: E1, motif: 'Demandée par erreur' })).ok).toBe(true)
    const i = await revuesDe(m)
    expect(i?.revues).toHaveLength(0)
    expect(i?.compteurRevues).toBe(1)
    const suite = await preparerRevue(m.deps)({ id: INI, type: 'b' })
    expect(suite.ok && suite.valeur.revue.id).toBe('INI-001-E2')
  })

  it('refuse sans motif, et tant qu\'une décision est ouverte', async () => {
    const m = await mondeRevues()
    await preparerRevue(m.deps)({ id: INI, type: 'b', budgetPropose: DUREE })
    expect(await retirerRevue(m.deps)({ id: INI, revue: E1, motif: '  ' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'motif' } })
    await proposerDecisionRevue(m.deps)({ revue: E1, issue: 'go' })
    expect(await retirerRevue(m.deps)({ id: INI, revue: E1, motif: 'Erreur' })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee' } })
    expect((await revuesDe(m))?.revues).toHaveLength(1)
  })

  it('droits : un porteur étranger est refusé', async () => {
    const m = await mondeRevues(['architecte'])
    await preparerRevue(m.deps)({ id: INI, type: 'b' })
    const autre = { ...m.deps, identite: IdentiteMemoire.avecRoles('p.autre', 'porteur') }
    expect(await retirerRevue(autre)({ id: INI, revue: E1, motif: 'x' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'retirerRevue' } })
  })
})
