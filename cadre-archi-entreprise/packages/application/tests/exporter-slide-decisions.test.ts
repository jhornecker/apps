import { describe, expect, it } from 'vitest'
import { exporterSlideDecisions, nomExportSlideDecisions, resumeCorps } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// La slide Décisions rend les décisions en attente : statut, premier paragraphe, décideur, initiative bloquée, attente en jours.

describe('resumeCorps', () => {
  it('garde le premier paragraphe, sans titre ni emphase markdown, borné', () => {
    expect(resumeCorps('# Contexte\n\nUn **choix** de `socle`.\n\nSuite')).toBe('Un choix de socle.')
    expect(resumeCorps('')).toBe('')
    expect(resumeCorps('a'.repeat(400)).length).toBe(300)
  })
})

describe('exporterSlideDecisions : slide Décisions par le port RenduDocuments', () => {
  it('rend les décisions soumises, les plus anciennes d\'abord, avec décideur et initiative bloquée', async () => {
    const m = monde()
    await m.poser(
      objets.initiative({ id: 'INI-001' }),
      objets.adr({ id: 'ADR-001', titre: 'Choix du SaaS', statut: 'soumise', decideur: 'DSI', corps: 'Un **SaaS** plutôt qu\'un développement.', liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: true, requisAvant: null }] }),
      objets.adr({ id: 'ADR-002', titre: 'Déjà acceptée', statut: 'acceptee' }),
    )
    const r = await exporterSlideDecisions(m.deps)()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportSlideDecisions(m.horloge.aujourdhui()))
    const f = m.rendu.slidesObjet[0]
    expect(f?.type).toBe('decisions')
    expect(f?.contenu['cartes']).toEqual([
      { titre: 'Choix du SaaS', statut: 'soumise', texte: 'Un SaaS plutôt qu\'un développement.', decideur: 'DSI', reference: 'ADR-001', bloque: 'INI-001', attente_jours: expect.any(Number) },
    ])
  })

  it('sans décision en attente la slide s\'exporte vide ; une erreur du rendu est relayée', async () => {
    const m = monde()
    expect((await exporterSlideDecisions(m.deps)()).ok).toBe(true)
    expect(m.rendu.slidesObjet[0]?.contenu['cartes']).toEqual([])
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterSlideDecisions(m.deps)()).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })
})
