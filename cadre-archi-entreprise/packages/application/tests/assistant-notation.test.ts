import { describe, expect, it } from 'vitest'
import type { Application, ObjetId } from '@cadre/domaine'
import {
  AssistantFactice, CALIBRAGE_NOTATION, demanderPropositionsNotation, ecarterPropositionNotation, IdentiteMemoire, JournalIaMemoire,
  lireNotationParc, lireOngletNotation, retenirPropositionsNotation, sourcesApplication,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E10-F12, F13 (LLD docs/lld/UX-E10-F12.md). Données fictives ; l'horloge de test vaut le 29/11/2026.

const INITIATIVE = objets.initiative({
  id: 'INI-004', titre: 'Refonte du portail', statut: 'en_instruction', corps: 'Le portail n’a aucun test automatisé et deux incidents majeurs ce trimestre.',
  liens: [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }],
})
const citation = { source: 'initiative_INI_004', repere: null, extrait: 'aucun test automatisé' }
const SORTIE = JSON.stringify({
  propositions: [
    { critere: 'dette', valeur: 'forte', motif: 'Pas de tests automatisés.', citations: [citation] },
    { critere: 'stabilite', valeur: 'mauvaise', motif: 'Deux incidents majeurs.', citations: [{ ...citation, extrait: 'deux incidents majeurs' }] },
    { critere: 'completude', valeur: 'partielle', motif: 'Invérifiable.', citations: [{ ...citation, extrait: 'texte absent de la source' }] },
  ],
})

const preparer = async (reponses: (string | { code: 'assistant_indisponible' })[] = [SORTIE], roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(objets.application(), objets.application({ id: 'APP-002', titre: 'CRM' }), INITIATIVE)
  const assistant = new AssistantFactice(reponses)
  const traces = new JournalIaMemoire()
  return { ...m, assistant, traces, d: { ...m.deps, assistant, traces } }
}
const app = async (m: Awaited<ReturnType<typeof preparer>>, id = 'APP-001'): Promise<Application> => {
  const lu = await m.depot.lire(id as ObjetId)
  if (!lu.ok || lu.valeur.type !== 'application') throw new Error('application absente')
  return lu.valeur
}

describe('UX-E10-F12 : propositions de l\'assistant pour la notation', () => {
  it('sources : fiche puis initiative qui touche l\'application, en données délimitées bornées', async () => {
    const m = await preparer()
    const s = await sourcesApplication(m.d, await app(m), '2026-11-29')
    expect(s.donnees.map((d) => d.nom)).toEqual(['fiche', 'initiative_INI_004'])
    expect(s.donnees[0]?.contenu).toContain('Application APP-001 : Gestion des contrats')
  })

  it('demander : citations vérifiées, invérifiable écartée et comptée, appel tracé, bloc stocké', async () => {
    const m = await preparer()
    const r = await demanderPropositionsNotation(m.d)({ applications: ['APP-001'] })
    expect(r).toEqual({ ok: true, valeur: { degrade: false, resultats: [{ application: 'APP-001', statut: 'propose', propositions: 2, ecartees: 1 }], propositions: 2 } })
    const a = await app(m)
    expect(a.propositionsNotation?.propositions.map((p) => `${p.critere}:${p.statut}`)).toEqual(['dette:propose', 'stabilite:propose'])
    expect(a.propositionsNotation?.sources).toEqual([
      { nom: 'fiche', nature: 'fiche', objet: 'APP-001', titre: 'Gestion des contrats', date: null },
      expect.objectContaining({ nom: 'initiative_INI_004', nature: 'initiative', objet: 'INI-004' }),
    ])
    expect(m.traces.traces).toMatchObject([{ usage: 'noter_application', objet: 'APP-001', modele: 'modele-test', versionPrompt: '1', statut: 'ok', jetonsEntree: 100 }])
    expect(m.assistant.demandes[0]?.donnees.map((d) => d.nom)).toEqual(['consigne', 'fiche', 'initiative_INI_004'])
  })

  it('demander : sortie invalide rejetée entière, indisponible arrête le lot, mode dégradé sans appel, refus hors rôle', async () => {
    const invalide = await preparer([JSON.stringify({ propositions: [{ critere: 'dette', valeur: 'bonne', motif: 'x', citations: [citation] }] })])
    expect(await demanderPropositionsNotation(invalide.d)({ applications: ['APP-001'] })).toMatchObject({ ok: true, valeur: { resultats: [{ statut: 'sortie_invalide' }] } })
    expect((await app(invalide)).propositionsNotation).toBeNull()
    const lot = await preparer([{ code: 'assistant_indisponible' }])
    const r = await demanderPropositionsNotation(lot.d)({ sansNote: true })
    expect(r.ok && r.valeur.resultats.map((x) => `${x.application}:${x.statut}`)).toEqual(['APP-001:indisponible', 'APP-002:indisponible'])
    expect(lot.assistant.demandes).toHaveLength(1)
    const degrade = await preparer([], ['architecte'])
    const inactif = { ...degrade.d, assistant: new AssistantFactice([], false) }
    expect(await demanderPropositionsNotation(inactif)({ applications: ['APP-001'] })).toEqual({ ok: true, valeur: { degrade: true, resultats: [], propositions: 0 } })
    expect(await demanderPropositionsNotation({ ...degrade.d, identite: IdentiteMemoire.avecRoles('p.porteur', 'porteur') })({ applications: ['APP-001'] }))
      .toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await demanderPropositionsNotation(degrade.d)({ applications: Array.from({ length: 21 }, (_, i) => `APP-${String(i + 100)}`) })).toMatchObject({ ok: false, erreur: { detail: 'trop_long' } })
  })

  it('retenir un critère (provenance assistant), rejeter, puis l\'axe en une écriture (case ✓ du parc)', async () => {
    const m = await preparer()
    await demanderPropositionsNotation(m.d)({ applications: ['APP-001'] })
    const r = await retenirPropositionsNotation(m.d)({ id: 'APP-001', criteres: ['dette'] })
    expect(r.ok && r.valeur.criteres.dette).toEqual({ valeur: 'forte', provenance: 'assistant', par: 'a.durand', le: '2026-11-29' })
    expect(r.ok && r.valeur.santeTechnique).toBeNull()
    expect((await ecarterPropositionNotation(m.d)({ id: 'APP-001', critere: 'stabilite' })).ok).toBe(true)
    const a = await app(m)
    expect(a.criteres.stabilite).toBeNull()
    expect(a.propositionsNotation?.propositions.map((p) => p.statut)).toEqual(['retenue', 'ecartee'])
    expect(await ecarterPropositionNotation(m.d)({ id: 'APP-001', critere: 'stabilite' })).toMatchObject({ ok: false, erreur: { detail: 'aucune_proposition' } })
    // Nouvelle demande, puis la case ✓ de l'axe santé : critères et note retenue, mode proposée, provenance assistant.
    m.assistant.demandes.length = 0
    const m2 = await preparer([JSON.stringify({ propositions: [{ critere: 'stabilite', valeur: 'mauvaise', motif: 'Incidents.', citations: [{ ...citation, extrait: 'deux incidents majeurs' }] }] })])
    await demanderPropositionsNotation(m2.d)({ applications: ['APP-001'] })
    const parc = await lireNotationParc(m2.d)()
    const ligne = parc.ok ? parc.valeur.lignes.find((l) => l.application === 'APP-001') : undefined
    expect(ligne?.sante.assistant).toEqual({ note: 1, propositions: 1 })
    expect(parc.ok && parc.valeur.compteurs.propositions).toBe(1)
    const axe = await retenirPropositionsNotation(m2.d)({ id: 'APP-001', axe: 'sante' })
    expect(axe.ok && { note: axe.valeur.santeTechnique, retenue: axe.valeur.retenueSante?.provenance, mode: axe.valeur.retenueSante?.mode }).toEqual({ note: 1, retenue: 'assistant', mode: 'proposee' })
    expect((await m2.depot.versions('APP-001' as ObjetId)).at(-1)?.note?.action).toBe('retenirPropositionsNotation')
    expect(await retenirPropositionsNotation({ ...m2.d, identite: IdentiteMemoire.avecRoles('p.porteur', 'porteur') })({ id: 'APP-001' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('onglet : effet de chaque proposition, « déjà retenue », gestes ; mode dégradé : assistant_inactif', async () => {
    const m = await preparer()
    await m.poser({ ...objets.application(), criteres: { stabilite: { valeur: 'mauvaise', provenance: 'saisi', par: 'a.durand', le: '2026-11-01' } } } as Application)
    await demanderPropositionsNotation(m.d)({ applications: ['APP-001'] })
    const o = await lireOngletNotation(m.d)({ id: 'APP-001' })
    expect(o.ok && o.valeur.propositions?.liste.map((p) => `${p.critere}:${p.etat}:${String(p.effet?.note ?? '-')}`)).toEqual(['dette:propose:1', 'stabilite:deja:-'])
    expect(o.ok && o.valeur.gestes.assistant).toEqual({ permis: true, raison: null })
    const inactif = await lireOngletNotation({ ...m.d, assistant: new AssistantFactice([], false) })({ id: 'APP-001' })
    expect(inactif.ok && inactif.valeur.gestes.assistant).toEqual({ permis: false, raison: 'assistant_inactif' })
  })
})

describe('UX-E10-F12 : jeu de calibrage (rejoué ; le modèle réel : scripts/calibrer-notation.ts, hors CI)', () => {
  it('chaque cas rend ses propositions attendues, citations vérifiées', async () => {
    const m = monde()
    for (const c of CALIBRAGE_NOTATION) {
      await m.poser(
        objets.application({ ...c.application, id: c.application.id }),
        objets.initiative({ id: c.initiative.id, titre: c.initiative.titre, corps: c.initiative.corps, statut: 'en_instruction', liens: [{ type: 'touche', cible: c.application.id, nature: 'modifie' }] }),
      )
    }
    const d = { ...m.deps, assistant: AssistantFactice.calibrage(), traces: new JournalIaMemoire() }
    const r = await demanderPropositionsNotation(d)({ applications: CALIBRAGE_NOTATION.map((c) => c.application.id) })
    expect(r.ok && r.valeur.resultats.every((x) => x.statut === 'propose' && x.ecartees === 0)).toBe(true)
    for (const c of CALIBRAGE_NOTATION) {
      const lu = await m.depot.lire(c.application.id as ObjetId)
      const props = lu.ok && lu.valeur.type === 'application' ? lu.valeur.propositionsNotation?.propositions ?? [] : []
      expect(Object.fromEntries(props.map((p) => [p.critere, p.valeur]))).toEqual(c.attendus)
    }
  })
})
