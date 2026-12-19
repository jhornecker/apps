import type { DecisionId, InstanceId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { exporterSlideDecision, genererPackRevue, genererSlideDecision } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const ADR = 'ADR-001' as DecisionId
const REV = 'REV-2026-12' as InstanceId

const CORPS = '## Contexte\nLe SaaS actuel est limité.\n\n## Options\n- A\n- B\n\n## Décision\nRetenir A.\n\n## Conséquences\nMigration.\n'

const initiativeEnEcart = () =>
  objets.initiative({ liens: [{ type: 'evaluee_sur', cible: 'REG-SAAS-02', evaluation: 'ecart' }] })

describe('GenererSlideDecision', () => {
  it('rassemble les faits (sections, initiative, règles en écart) et joint le pptx à l\'ADR', async () => {
    const m = monde()
    await m.poser(initiativeEnEcart(), objets.regle(), objets.adr({ statut: 'soumise', corps: CORPS, liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }] }))
    const r = await genererSlideDecision({ ...m.deps, rendu: m.rendu })({ adr: ADR })
    expect(r).toMatchObject({ ok: true, valeur: { nom: 'decision-ADR-001.pptx', ajoutePar: 'a.durand' } })
    expect(m.rendu.slides[0]?.adr).toMatchObject({
      id: ADR, statut: 'soumise', decideur: 'DSI', initiative: 'INI-001 · Portail distributeur',
      contexte: 'Le SaaS actuel est limité.', options: '- A\n- B', decision: 'Retenir A.', consequences: 'Migration.',
      reglesEnEcart: [{ id: 'REG-SAAS-02', titre: 'Réversibilité SaaS' }],
    })
    const lu = await m.depot.lire(ADR)
    expect(lu.ok && lu.valeur.piecesJointes).toHaveLength(1)
    if (r.ok) expect(await m.documents.lire(r.valeur.chemin)).toBeDefined()
  })

  it('« télécharger seulement » : la même slide est rendue et renvoyée, sans pièce jointe (rejeu 19/12, E5)', async () => {
    const m = monde()
    await m.poser(objets.adr({ statut: 'soumise', corps: CORPS }))
    const r = await exporterSlideDecision({ ...m.deps, rendu: m.rendu })({ adr: ADR })
    expect(r).toMatchObject({ ok: true, valeur: { nom: 'decision-ADR-001.pptx' } })
    expect(m.rendu.slides).toHaveLength(1)
    const lu = await m.depot.lire(ADR)
    expect(lu.ok && lu.valeur.piecesJointes).toHaveLength(0)
  })

  it('les titres de section tolèrent espaces et fins de ligne ; un titre pathologique reste en temps linéaire (non-régression ReDoS)', async () => {
    const m = monde()
    const corps = `##  Contexte  \r\nTexte A\r\n## Décision\nRetenir A.\n## Piège${' '.repeat(100_000)}x\nfin\n##\nsans titre\n`
    await m.poser(objets.adr({ corps }))
    const debut = Date.now()
    await genererSlideDecision({ ...m.deps, rendu: m.rendu })({ adr: ADR })
    expect(Date.now() - debut).toBeLessThan(1000)
    expect(m.rendu.slides[0]?.adr).toMatchObject({ contexte: 'Texte A', decision: 'Retenir A.' })
  })

  it('régénérer remplace la pièce jointe et supprime l\'ancien fichier', async () => {
    const m = monde()
    await m.poser(objets.adr({ corps: CORPS }))
    const cas = genererSlideDecision({ ...m.deps, rendu: m.rendu })
    const a = await cas({ adr: ADR })
    const b = await cas({ adr: ADR })
    const lu = await m.depot.lire(ADR)
    expect(lu.ok && lu.valeur.piecesJointes.map((p) => p.chemin)).toEqual([b.ok && b.valeur.chemin])
    if (a.ok) expect(await m.documents.lire(a.valeur.chemin)).toBeUndefined()
  })

  it('un ADR sans initiative ni sections reste rendu (sections vides)', async () => {
    const m = monde()
    await m.poser(objets.adr())
    await genererSlideDecision({ ...m.deps, rendu: m.rendu })({ adr: ADR })
    expect(m.rendu.slides[0]?.adr).toMatchObject({ initiative: undefined, contexte: '', reglesEnEcart: [] })
  })

  it.each(['rendu_indisponible', 'rendu_refuse'] as const)('service en erreur (%s) : aucune pièce jointe', async (code) => {
    const m = monde()
    await m.poser(objets.adr({ corps: CORPS }))
    m.rendu.erreur = { code }
    expect(await genererSlideDecision({ ...m.deps, rendu: m.rendu })({ adr: ADR })).toEqual({ ok: false, erreur: { code } })
    const lu = await m.depot.lire(ADR)
    expect(lu.ok && lu.valeur.piecesJointes).toEqual([])
  })

  it('refuse un ADR inconnu, un ID invalide et les rôles non architecte', async () => {
    const m = monde()
    expect(await genererSlideDecision({ ...m.deps, rendu: m.rendu })({ adr: ADR })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const autre = monde([role])
      expect(await genererSlideDecision({ ...autre.deps, rendu: autre.rendu })({ adr: ADR })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
  })
})

describe('GenererPackRevue', () => {
  it('liste les ADR inscrits dans l\'ordre puis les initiatives traitées, une slide par ADR, joint à la revue', async () => {
    const m = monde()
    const inscrit = (id: string, ordre: number, dureeMin: number | null) => ({ type: 'inscrit_a', cible: REV, ordre, dureeMin, issue: null }) as const
    await m.poser(
      initiativeEnEcart(), objets.regle(),
      objets.revue({ liens: [{ type: 'traite', cible: 'INI-001', sujet: 'information' }] }),
      objets.adr({ id: 'ADR-001', statut: 'soumise', corps: CORPS, liens: [inscrit('ADR-001', 2, null)] }),
      objets.adr({ id: 'ADR-002', statut: 'soumise', titre: 'Autre', corps: CORPS, liens: [inscrit('ADR-002', 1, 20), { type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }] }),
      objets.adr({ id: 'ADR-003', statut: 'soumise', titre: 'Non inscrit' }),
    )
    const r = await genererPackRevue({ ...m.deps, rendu: m.rendu })({ revue: REV })
    expect(r).toMatchObject({ ok: true, valeur: { nom: 'pack-REV-2026-12.pptx' } })
    const pack = m.rendu.packs[0]
    expect(pack?.revue).toMatchObject({ id: REV, instance: 'design_authority', date: '2026-12-03', dureeMin: 90 })
    expect(pack?.sujets.map((s) => [s.ordre, s.id, s.type])).toEqual([[1, 'ADR-002', 'decision'], [2, 'ADR-001', 'decision'], [3, 'INI-001', 'initiative']])
    expect(pack?.sujets[0]).toMatchObject({ dureeMin: 20, decideur: 'DSI', statut: 'soumise' })
    expect(pack?.adrs.map((a) => a.id)).toEqual(['ADR-002', 'ADR-001'])
    expect(pack?.adrs[0]?.reglesEnEcart).toHaveLength(1)
    const lu = await m.depot.lire(REV)
    expect(lu.ok && lu.valeur.piecesJointes.map((p) => p.nom)).toEqual(['pack-REV-2026-12.pptx'])
  })

  it('une revue sans sujet donne un pack valide ; une régénération remplace', async () => {
    const m = monde()
    await m.poser(objets.revue())
    const cas = genererPackRevue({ ...m.deps, rendu: m.rendu })
    await cas({ revue: REV })
    await cas({ revue: REV })
    const lu = await m.depot.lire(REV)
    expect(lu.ok && lu.valeur.piecesJointes).toHaveLength(1)
    expect(m.rendu.packs[0]).toMatchObject({ sujets: [], adrs: [] })
  })

  it('service indisponible : erreur, rien d\'écrit ; rôle non architecte refusé ; revue inconnue', async () => {
    const m = monde()
    expect(await genererPackRevue({ ...m.deps, rendu: m.rendu })({ revue: REV })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    await m.poser(objets.revue())
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await genererPackRevue({ ...m.deps, rendu: m.rendu })({ revue: REV })).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
    const lu = await m.depot.lire(REV)
    expect(lu.ok && lu.valeur.piecesJointes).toEqual([])
    const autre = monde(['decideur'])
    expect(await genererPackRevue({ ...autre.deps, rendu: autre.rendu })({ revue: REV })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})
