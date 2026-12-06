import { describe, expect, it } from 'vitest'
import type { Evaluation, ObjetId } from '@cadre/domaine'
import {
  creerNcDepuisEvaluation, enregistrerVerdict, evaluerFamilles, IdentiteMemoire, importerGrapheMarkdown, lancerEvaluation, lireEvaluation, lireNoteArchitecture,
  lireNotationApplication, listerEvaluations, modifierGraphe, noterArchitecture, redigerAdrEvaluation, retenirNotes, telechargerSchemaEvaluation, trancherContradiction,
  validerEvaluation, validerGraphe,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

// Données fictives. L'horloge de test vaut le 29/11/2026.

const REGLES = [
  objets.regle({ id: 'REG-INT-01', famille: 'integration', niveau: 'principe', titre: 'Échanges par API' }),
  objets.regle({ id: 'REG-INT-02', famille: 'integration', niveau: 'standard_technique', titre: 'Pas de fichier plat' }),
  objets.regle({ id: 'REG-DON-01', famille: 'donnees', niveau: 'standard_technique', titre: 'Référentiel client unique' }),
  objets.regle({ id: 'REG-SEC-01', famille: 'securite', niveau: 'standard_technique', titre: 'Authentification unique' }),
  objets.regle({ id: 'REG-SEC-09', famille: 'securite', niveau: 'principe', statut: 'retiree', titre: 'Règle retirée' }),
]

const GRAPHE = {
  elements: [
    { cle: 'gestionnaire', type: 'acteur', nom: 'Gestionnaire' },
    { cle: 'front', type: 'conteneur', nom: 'Front' },
    { cle: 'api', type: 'conteneur', nom: 'API' },
    { cle: 'crm', type: 'systeme_externe', nom: 'CRM', application: 'APP-002' },
  ],
  echanges: [
    { cle: 'e1', de: 'gestionnaire', vers: 'front', mode: 'utilisation', libelle: 'Saisit les contrats' },
    { cle: 'e2', de: 'front', vers: 'api', mode: 'api_synchrone', libelle: 'Appelle' },
    { cle: 'e3', de: 'api', vers: 'crm', mode: 'batch', libelle: 'Export nocturne' },
  ],
  contradictions: [
    { cle: 'k1', sujet: 'Mode de l\'export vers le CRM', porteSur: 'e3', versions: [{ source: 'Dossier d\'architecture', repere: 'diapositive 4' }, { source: 'Entretien' }] },
  ],
}

const preparer = async (roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(...REGLES, objets.application(), objets.application({ id: 'APP-002', titre: 'CRM' }))
  return m
}

const lire = async (m: Awaited<ReturnType<typeof preparer>>, id = 'EVA-001'): Promise<Evaluation> => {
  const lu = await m.depot.lire(id as ObjetId)
  if (!lu.ok || lu.valeur.type !== 'evaluation') throw new Error('évaluation absente')
  return lu.valeur
}

const derniereNote = async (m: Awaited<ReturnType<typeof preparer>>, id: string) => (await m.depot.versions(id as ObjetId)).at(-1)?.note?.action ?? null

/** Évaluation au graphe validé (contradiction tranchée : retenue). */
const grapheValide = async (m: Awaited<ReturnType<typeof preparer>>) => {
  await lancerEvaluation(m.deps)({ application: 'APP-001' })
  await modifierGraphe(m.deps)({ id: 'EVA-001', graphe: GRAPHE })
  await trancherContradiction(m.deps)({ id: 'EVA-001', cle: 'k1', issue: 'retenue', retenue: 1 })
  expect((await validerGraphe(m.deps)({ id: 'EVA-001' })).ok).toBe(true)
}

const porteur = (m: Awaited<ReturnType<typeof preparer>>) => ({ ...m.deps, identite: IdentiteMemoire.avecRoles('p.porteur', 'porteur') })

describe('UX-E10-F06 : note d\'architecture à trois niveaux', () => {
  it('noterArchitecture : niveau 1 saisi, rien d\'écrit sans changement, effacement ; refus note, rôle', async () => {
    const m = await preparer()
    const r = await noterArchitecture(m.deps)({ id: 'APP-001', note: 3, commentaire: '  Couplage fort au CRM ' })
    expect(r).toMatchObject({ ok: true, valeur: { architecture: { noteArchitecte: { note: 3, commentaire: 'Couplage fort au CRM', provenance: 'saisi', par: 'a.durand', le: '2026-11-29' } } } })
    expect(await derniereNote(m, 'APP-001')).toBe('noterArchitecture')
    const versions = (await m.depot.versions('APP-001' as ObjetId)).length
    await noterArchitecture(m.deps)({ id: 'APP-001', note: 3, commentaire: 'Couplage fort au CRM' })
    expect((await m.depot.versions('APP-001' as ObjetId)).length).toBe(versions)
    expect(await noterArchitecture(m.deps)({ id: 'APP-001', note: null })).toMatchObject({ ok: true, valeur: { architecture: { noteArchitecte: null } } })
    expect(await noterArchitecture(m.deps)({ id: 'APP-001', note: 6 })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await noterArchitecture(porteur(m))({ id: 'APP-001', note: 2 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('evaluerFamilles : avis par famille ou principe actif, retrait, autres avis conservés ; refus famille, règle, doublon', async () => {
    const m = await preparer()
    const r = await evaluerFamilles(m.deps)({ id: 'APP-001', avis: [{ cible: 'integration', avis: 'ecart_majeur' }, { cible: 'donnees', avis: 'ecarts_mineurs' }, { cible: 'REG-INT-01', avis: 'conforme' }] })
    expect(r.ok && r.valeur.architecture.avisFamilles.map((a) => a.cible)).toEqual(['integration', 'donnees', 'REG-INT-01'])
    const retire = await evaluerFamilles(m.deps)({ id: 'APP-001', avis: [{ cible: 'REG-INT-01', avis: null }, { cible: 'securite', avis: 'conforme' }] })
    expect(retire.ok && retire.valeur.architecture.avisFamilles.map((a) => `${a.cible}:${a.avis}`)).toEqual(['integration:ecart_majeur', 'donnees:ecarts_mineurs', 'securite:conforme'])
    expect(await evaluerFamilles(m.deps)({ id: 'APP-001', avis: [{ cible: 'api', avis: 'conforme' }] })).toMatchObject({ ok: false, erreur: { detail: 'famille_inconnue' } })
    expect(await evaluerFamilles(m.deps)({ id: 'APP-001', avis: [{ cible: 'REG-INT-02', avis: 'conforme' }] })).toMatchObject({ ok: false, erreur: { detail: 'regle_inconnue' } })
    expect(await evaluerFamilles(m.deps)({ id: 'APP-001', avis: [{ cible: 'REG-SEC-09', avis: 'conforme' }] })).toMatchObject({ ok: false, erreur: { detail: 'regle_inconnue' } })
    expect(await evaluerFamilles(m.deps)({ id: 'APP-001', avis: [{ cible: 'donnees', avis: 'conforme' }, { cible: 'donnees', avis: null }] })).toMatchObject({ ok: false, erreur: { detail: 'cible_en_double' } })
    expect(await evaluerFamilles(porteur(m))({ id: 'APP-001', avis: [{ cible: 'donnees', avis: 'conforme' }] })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('lireNoteArchitecture : la plus fine compte ; évaluation brouillon ignorée ; critère de la santé alimenté', async () => {
    const m = await preparer()
    await noterArchitecture(m.deps)({ id: 'APP-001', note: 4 })
    expect(await lireNoteArchitecture(m.deps)({ id: 'APP-001' })).toMatchObject({ ok: true, valeur: { note: 4, niveau: 'architecte', evaluation: null, comptesParFamille: [] } })
    const notation = await lireNotationApplication(m.deps)({ id: 'APP-001' })
    expect(notation.ok && notation.valeur.sante.proposition.note).toBe(4)
    await evaluerFamilles(m.deps)({ id: 'APP-001', avis: [{ cible: 'integration', avis: 'ecart_majeur' }, { cible: 'donnees', avis: 'ecarts_mineurs' }, { cible: 'securite', avis: 'conforme' }] })
    const familles = await lireNoteArchitecture(m.deps)({ id: 'APP-001' })
    expect(familles).toMatchObject({ ok: true, valeur: { note: 3, niveau: 'familles', architecte: { note: 4 } } })
    expect(familles.ok && familles.valeur.cibles).toEqual(['donnees', 'integration', 'build', 'saas', 'code', 'securite', 'REG-INT-01'])
    await grapheValide(m)
    await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-01', statut: 'conforme' })
    await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-DON-01', statut: 'ecart', gravite: 'majeure' })
    expect(await lireNoteArchitecture(m.deps)({ id: 'APP-001' })).toMatchObject({ ok: true, valeur: { niveau: 'familles', regles: null } })
    await validerEvaluation(m.deps)({ id: 'EVA-001' })
    const fine = await lireNoteArchitecture(m.deps)({ id: 'APP-001' })
    expect(fine).toMatchObject({ ok: true, valeur: { note: 3, niveau: 'regles', regles: { conformes: 1, ecarts: 1, comptees: 2, evaluation: 'EVA-001' }, evaluation: { id: 'EVA-001', valideeLe: '2026-11-29' } } })
    expect(fine.ok && fine.valeur.comptesParFamille.map((c) => c.famille)).toEqual(['donnees', 'integration'])
    // Les avis du niveau 2 restent (RG-NAR-05).
    expect(fine.ok && fine.valeur.familles?.avis.length).toBe(3)
    expect(await lireNoteArchitecture(m.deps)({ id: 'APP-999' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('retenirNotes : la proposée recopiée tient compte de la note d\'architecture', async () => {
    const m = await preparer()
    await noterArchitecture(m.deps)({ id: 'APP-001', note: 2 })
    expect(await retenirNotes(m.deps)({ id: 'APP-001', sante: { mode: 'proposee' } })).toMatchObject({ ok: true, valeur: { santeTechnique: 2, retenueSante: { mode: 'proposee', proposee: 2 } } })
  })
})

describe('UX-E10-F07 : évaluation d\'architecture datée', () => {
  it('lancerEvaluation : brouillon, lien porte_sur, titre par défaut ; refus application inconnue, rôle', async () => {
    const m = await preparer()
    const r = await lancerEvaluation(m.deps)({ application: 'APP-001' })
    expect(r).toMatchObject({ ok: true, valeur: { id: 'EVA-001', statut: 'brouillon', titre: 'Gestion des contrats · 2026-11-29', liens: [{ type: 'porte_sur', cible: 'APP-001' }] } })
    expect(await lancerEvaluation(m.deps)({ application: 'APP-001', titre: 'Seconde' })).toMatchObject({ ok: true, valeur: { id: 'EVA-002', titre: 'Seconde' } })
    expect(await lancerEvaluation(m.deps)({ application: 'APP-404' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lancerEvaluation(porteur(m))({ application: 'APP-001' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('modifierGraphe et importerGrapheMarkdown : remplacement, applications vérifiées, .md relu ; refus', async () => {
    const m = await preparer()
    await lancerEvaluation(m.deps)({ application: 'APP-001' })
    expect(await modifierGraphe(m.deps)({ id: 'EVA-001', graphe: GRAPHE })).toMatchObject({ ok: true, valeur: { graphe: { elements: { length: 4 }, echanges: { length: 3 } } } })
    const inconnue = { ...GRAPHE, elements: GRAPHE.elements.map((e) => (e.cle === 'crm' ? { ...e, application: 'APP-404' } : e)) }
    expect(await modifierGraphe(m.deps)({ id: 'EVA-001', graphe: inconnue })).toMatchObject({ ok: false, erreur: { chemin: 'graphe.elements.3.application', detail: 'objet_introuvable' } })
    const boucle = { elements: GRAPHE.elements, echanges: [{ cle: 'x', de: 'api', vers: 'inconnu', mode: 'batch', libelle: 'X' }] }
    expect(await modifierGraphe(m.deps)({ id: 'EVA-001', graphe: boucle })).toMatchObject({ ok: false, erreur: { detail: 'relation_inconnue' } })
    const md = `# Graphe\n\n\`\`\`json\n${JSON.stringify({ elements: GRAPHE.elements.slice(0, 2), echanges: GRAPHE.echanges.slice(0, 1) })}\n\`\`\`\n`
    expect(await importerGrapheMarkdown(m.deps)({ id: 'EVA-001', markdown: md })).toMatchObject({ ok: true, valeur: { graphe: { elements: { length: 2 }, contradictions: [] } } })
    expect(await derniereNote(m, 'EVA-001')).toBe('importerGrapheMarkdown')
    expect(await importerGrapheMarkdown(m.deps)({ id: 'EVA-001', markdown: 'aucun bloc' })).toMatchObject({ ok: false, erreur: { detail: 'source_invalide' } })
    expect(await importerGrapheMarkdown(m.deps)({ id: 'EVA-001', markdown: 'x'.repeat(200_001) })).toMatchObject({ ok: false, erreur: { detail: 'trop_long' } })
    expect(await modifierGraphe(porteur(m))({ id: 'EVA-001', graphe: GRAPHE })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('trancherContradiction puis validerGraphe : contradictions ouvertes refusées, graphe figé', async () => {
    const m = await preparer()
    await lancerEvaluation(m.deps)({ application: 'APP-001' })
    await modifierGraphe(m.deps)({ id: 'EVA-001', graphe: GRAPHE })
    expect(await validerGraphe(m.deps)({ id: 'EVA-001' })).toMatchObject({ ok: false, erreur: { detail: 'contradictions_ouvertes' } })
    expect(await trancherContradiction(m.deps)({ id: 'EVA-001', cle: 'k1', issue: 'retenue' })).toMatchObject({ ok: false, erreur: { detail: 'issue_incoherente' } })
    expect(await trancherContradiction(m.deps)({ id: 'EVA-001', cle: 'zz', issue: 'ignoree' })).toMatchObject({ ok: false, erreur: { detail: 'relation_inconnue' } })
    expect(await trancherContradiction(m.deps)({ id: 'EVA-001', cle: 'k1', issue: 'question', question: 'Batch ou API ?' })).toMatchObject({ ok: true, valeur: { graphe: { contradictions: [{ issue: 'question', question: 'Batch ou API ?' }] } } })
    expect(await validerGraphe(m.deps)({ id: 'EVA-001' })).toMatchObject({ ok: true, valeur: { grapheValideLe: '2026-11-29', grapheValidePar: 'a.durand' } })
    expect(await modifierGraphe(m.deps)({ id: 'EVA-001', graphe: GRAPHE })).toMatchObject({ ok: false, erreur: { detail: 'graphe_valide' } })
    expect(await trancherContradiction(m.deps)({ id: 'EVA-001', cle: 'k1', issue: 'ignoree' })).toMatchObject({ ok: false, erreur: { detail: 'graphe_valide' } })
    expect(await validerGraphe(m.deps)({ id: 'EVA-001' })).toMatchObject({ ok: false, erreur: { detail: 'graphe_valide' } })
  })

  it('enregistrerVerdict : graphe validé exigé, règle active, cohérence, retrait ; NC créée figée', async () => {
    const m = await preparer()
    await lancerEvaluation(m.deps)({ application: 'APP-001' })
    expect(await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-01', statut: 'conforme' })).toMatchObject({ ok: false, erreur: { detail: 'graphe_non_valide' } })
    await modifierGraphe(m.deps)({ id: 'EVA-001', graphe: GRAPHE })
    await trancherContradiction(m.deps)({ id: 'EVA-001', cle: 'k1', issue: 'retenue', retenue: 0 })
    await validerGraphe(m.deps)({ id: 'EVA-001' })
    expect(await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-SEC-09', statut: 'conforme' })).toMatchObject({ ok: false, erreur: { detail: 'regle_inconnue' } })
    expect(await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-02', statut: 'ecart' })).toMatchObject({ ok: false, erreur: { detail: 'verdict_incoherent' } })
    expect(await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-02', statut: 'non_applicable' })).toMatchObject({ ok: false, erreur: { detail: 'verdict_incoherent' } })
    expect(await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-02', statut: 'conforme', appui: 'zz' })).toMatchObject({ ok: false, erreur: { detail: 'relation_inconnue' } })
    const ecart = await enregistrerVerdict(m.deps)({
      id: 'EVA-001', regle: 'REG-INT-02', statut: 'ecart', gravite: 'majeure', explication: 'Export par fichier plat', appui: 'e3', preuve: { source: 'Dossier d\'architecture', repere: 'diapositive 4' },
    })
    expect(ecart).toMatchObject({ ok: true, valeur: { verdicts: [{ regle: 'REG-INT-02', statut: 'ecart', gravite: 'majeure', appui: 'e3', par: 'a.durand', le: '2026-11-29' }] } })
    await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-SEC-01', statut: 'non_applicable', raison: 'Aucun accès utilisateur' })
    expect(await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-SEC-01', statut: null })).toMatchObject({ ok: true, valeur: { verdicts: { length: 1 } } })
    await creerNcDepuisEvaluation(m.deps)({ id: 'EVA-001' })
    expect(await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-02', statut: 'conforme' })).toMatchObject({ ok: false, erreur: { detail: 'nc_creee' } })
    expect(await enregistrerVerdict(porteur(m))({ id: 'EVA-001', regle: 'REG-INT-01', statut: 'conforme' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('creerNcDepuisEvaluation : NC ouvertes, source evaluation, liens, ID noté ; refus aucune_nc_a_creer', async () => {
    const m = await preparer()
    await grapheValide(m)
    expect(await creerNcDepuisEvaluation(m.deps)({ id: 'EVA-001' })).toMatchObject({ ok: false, erreur: { detail: 'aucune_nc_a_creer' } })
    await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-02', statut: 'ecart', gravite: 'majeure', explication: 'Export par fichier plat' })
    await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-DON-01', statut: 'ecart', gravite: 'mineure' })
    const r = await creerNcDepuisEvaluation(m.deps)({ id: 'EVA-001', regles: ['REG-INT-02'] })
    expect(r).toMatchObject({
      ok: true,
      valeur: {
        nc: [{ id: 'NC-001', statut: 'ouverte', source: 'evaluation', gravite: 'majeure', liens: [{ type: 'viole', cible: 'REG-INT-02' }, { type: 'concerne', cible: 'APP-001' }] }],
        evaluation: { verdicts: [{ regle: 'REG-INT-02', nc: 'NC-001' }, { regle: 'REG-DON-01', nc: null }] },
      },
    })
    expect(r.ok && r.valeur.nc[0]?.corps).toContain('Export par fichier plat')
    expect(await creerNcDepuisEvaluation({ ...m.deps, extensions: [] })({ id: 'EVA-001' })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive', extension: 'architecture' } })
    await validerEvaluation(m.deps)({ id: 'EVA-001' })
    // Après validation, seules les créations restent permises.
    expect(await creerNcDepuisEvaluation(m.deps)({ id: 'EVA-001' })).toMatchObject({ ok: true, valeur: { nc: [{ id: 'NC-002', gravite: 'mineure' }] } })
    expect(await creerNcDepuisEvaluation(m.deps)({ id: 'EVA-001' })).toMatchObject({ ok: false, erreur: { detail: 'aucune_nc_a_creer' } })
  })

  it('creerNcDepuisEvaluation : interrompue après la première NC, la relance ne crée pas de doublon', async () => {
    const m = await preparer()
    await grapheValide(m)
    await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-02', statut: 'ecart', gravite: 'majeure' })
    await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-DON-01', statut: 'ecart', gravite: 'mineure' })
    const reel = m.depot.ecrire.bind(m.depot)
    m.depot.ecrire = async (o, a, note) => {
      if (o.id === 'NC-002') throw new Error('panne simulée')
      return reel(o, a, note)
    }
    await expect(creerNcDepuisEvaluation(m.deps)({ id: 'EVA-001' })).rejects.toThrow('panne simulée')
    m.depot.ecrire = reel
    expect((await lire(m)).verdicts.map((v) => v.nc)).toEqual(['NC-001', null])
    const relance = await creerNcDepuisEvaluation(m.deps)({ id: 'EVA-001' })
    expect(relance).toMatchObject({ ok: true, valeur: { nc: [{ id: 'NC-002', liens: [{ cible: 'REG-DON-01' }, { cible: 'APP-001' }] }] } })
    expect((await lire(m)).verdicts.map((v) => v.nc)).toEqual(['NC-001', 'NC-002'])
    expect((await m.depot.lister('nc')).map((n) => n.id)).toEqual(['NC-001', 'NC-002'])
  })

  it('redigerAdrEvaluation : ADR brouillon qui cite l\'évaluation, inscrit à la séance ; refus aucun_point, adr_deja_redige, extension', async () => {
    const m = await preparer()
    await m.poser(objets.revue({ date: '2026-12-10' }))
    await grapheValide(m)
    expect(await redigerAdrEvaluation(m.deps)({ id: 'EVA-001', decideur: 'DSI' })).toMatchObject({ ok: false, erreur: { detail: 'aucun_point' } })
    await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-01', statut: 'a_confirmer', question: 'Le batch est-il toléré ?' })
    await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-02', statut: 'ecart', gravite: 'majeure' })
    expect(await redigerAdrEvaluation({ ...m.deps, extensions: [] })({ id: 'EVA-001', decideur: 'DSI' })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    const r = await redigerAdrEvaluation(m.deps)({ id: 'EVA-001', decideur: 'DSI', seance: 'REV-2026-12' })
    expect(r).toMatchObject({
      ok: true,
      valeur: { id: 'DEC-001', typeDecision: 'adr', statut: 'brouillon', decideur: 'DSI', liens: [{ type: 'cite', cible: 'EVA-001' }, { type: 'inscrit_a', cible: 'REV-2026-12' }] },
    })
    expect(r.ok && r.valeur.corps).toContain('REG-INT-01 · Échanges par API : Le batch est-il toléré ?')
    expect(r.ok && r.valeur.corps).toContain('## Écarts')
    for (const section of ['## Contexte', '## Options\n_À compléter._', '## Décision\n_À compléter._']) expect(r.ok && r.valeur.corps).toContain(section)
    expect(await redigerAdrEvaluation(m.deps)({ id: 'EVA-001', decideur: 'DSI' })).toMatchObject({ ok: false, erreur: { detail: 'adr_deja_redige' } })
    const lue = await lireEvaluation(m.deps)({ id: 'EVA-001' })
    expect(lue).toMatchObject({ ok: true, valeur: { decision: { id: 'DEC-001', statut: 'brouillon' } } })
    expect(await lireEvaluation({ ...m.deps, extensions: [] })({ id: 'EVA-001' })).toMatchObject({ ok: true, valeur: { decision: null } })
  })

  it('validerEvaluation : graphe validé exigé, puis tout est figé ; note 3 et signal revue_architecture', async () => {
    const m = await preparer()
    await m.poser(objets.application({ id: 'APP-001', santeTechnique: 3, revueNotationLe: '2026-11-01' }))
    await lancerEvaluation(m.deps)({ application: 'APP-001' })
    expect(await validerEvaluation(m.deps)({ id: 'EVA-001' })).toMatchObject({ ok: false, erreur: { detail: 'graphe_non_valide' } })
    await modifierGraphe(m.deps)({ id: 'EVA-001', graphe: GRAPHE })
    await trancherContradiction(m.deps)({ id: 'EVA-001', cle: 'k1', issue: 'ignoree' })
    await validerGraphe(m.deps)({ id: 'EVA-001' })
    for (const regle of ['REG-INT-01', 'REG-DON-01', 'REG-SEC-01']) await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle, statut: 'conforme' })
    await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-02', statut: 'ecart', gravite: 'moyenne' })
    expect(await validerEvaluation(m.deps)({ id: 'EVA-001' })).toMatchObject({ ok: true, valeur: { statut: 'validee', valideeLe: '2026-11-29', valideePar: 'a.durand' } })
    expect(await validerEvaluation(m.deps)({ id: 'EVA-001' })).toMatchObject({ ok: false, erreur: { detail: 'evaluation_validee' } })
    expect(await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-01', statut: null })).toMatchObject({ ok: false, erreur: { detail: 'evaluation_validee' } })
    expect(await modifierGraphe(m.deps)({ id: 'EVA-001', graphe: GRAPHE })).toMatchObject({ ok: false, erreur: { detail: 'evaluation_validee' } })
    expect((await lire(m)).statut).toBe('validee')
    // (5 + 5 + 5 + 1) / 4 = 4 ; la notation reçoit le critère et le signal.
    const notation = await lireNotationApplication(m.deps)({ id: 'APP-001' })
    expect(notation).toMatchObject({ ok: true, valeur: { sante: { proposition: { note: 4 } }, revue: { statut: 'a_revoir', motifs: [{ motif: 'revue_architecture', ref: 'EVA-001', le: '2026-11-29' }] } } })
  })

  it('lireEvaluation : étape, aperçus C1 / C2, règles par famille, compteurs, échange en question', async () => {
    const m = await preparer()
    await lancerEvaluation(m.deps)({ application: 'APP-001' })
    await modifierGraphe(m.deps)({ id: 'EVA-001', graphe: GRAPHE })
    const brouillon = await lireEvaluation(m.deps)({ id: 'EVA-001' })
    expect(brouillon).toMatchObject({ ok: true, valeur: { etape: 'graphe', application: { id: 'APP-001', titre: 'Gestion des contrats' }, contradictionsOuvertes: ['k1'] } })
    expect(brouillon.ok && brouillon.valeur.schemas.c1?.noeuds.map((e) => e.cle).toSorted()).toEqual(['crm', 'gestionnaire', 'systeme'])
    expect(brouillon.ok && brouillon.valeur.schemas.c2?.noeuds.length).toBe(4)
    await trancherContradiction(m.deps)({ id: 'EVA-001', cle: 'k1', issue: 'question', question: 'Batch ou API ?' })
    await validerGraphe(m.deps)({ id: 'EVA-001' })
    await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-INT-02', statut: 'ecart', gravite: 'majeure', appui: 'e3' })
    await enregistrerVerdict(m.deps)({ id: 'EVA-001', regle: 'REG-SEC-01', statut: 'non_applicable', raison: 'Sans objet' })
    const r = await lireEvaluation(m.deps)({ id: 'EVA-001' })
    expect(r).toMatchObject({ ok: true, valeur: { etape: 'verdicts', echangesEnQuestion: ['e3'], compteurs: { applicables: 3, conformes: 0, ecarts: 0, aConfirmer: 1, nonApplicables: 1, nonEvaluees: 2 } } })
    const integration = r.ok ? r.valeur.familles.find((f) => f.famille === 'integration') : undefined
    expect(integration?.regles.map((x) => `${x.id}:${x.effectif ?? '-'}`)).toEqual(['REG-INT-01:-', 'REG-INT-02:a_confirmer'])
    expect(r.ok && r.valeur.familles.map((f) => f.famille)).toEqual(['donnees', 'integration', 'securite'])
    expect(await lireEvaluation(porteur(m))({ id: 'EVA-001' })).toMatchObject({ ok: true })
    expect(await lireEvaluation(m.deps)({ id: 'EVA-404' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('listerEvaluations : évaluations de l\'application, plus récente d\'abord', async () => {
    const m = await preparer()
    await m.poser(objets.evaluation({ id: 'EVA-001', creeLe: '2026-10-01' }), objets.evaluation({ id: 'EVA-002', creeLe: '2026-11-15' }), objets.evaluation({ id: 'EVA-003', liens: [{ type: 'porte_sur', cible: 'APP-002' }] }))
    const r = await listerEvaluations(m.deps)({ application: 'APP-001' })
    expect(r.ok && r.valeur.map((e) => e.id)).toEqual(['EVA-002', 'EVA-001'])
    expect(r.ok && r.valeur[0]?.compteurs.nonEvaluees).toBe(4)
    expect(await listerEvaluations(porteur(m))({ application: 'APP-002' })).toMatchObject({ ok: true, valeur: [{ id: 'EVA-003' }] })
    // Même date : départage par le numéro de l'ID (EVA-1000 avant EVA-999).
    await m.poser(objets.evaluation({ id: 'EVA-999', creeLe: '2026-11-20' }), objets.evaluation({ id: 'EVA-1000', creeLe: '2026-11-20' }))
    const milliers = await listerEvaluations(m.deps)({ application: 'APP-001' })
    expect(milliers.ok && milliers.valeur.map((e) => e.id)).toEqual(['EVA-1000', 'EVA-999', 'EVA-002', 'EVA-001'])
  })

  it('telechargerSchemaEvaluation : pptx du C2 par le service de rendu ; refus schema_indisponible', async () => {
    const m = await preparer()
    await lancerEvaluation(m.deps)({ application: 'APP-001' })
    expect(await telechargerSchemaEvaluation(m.deps)({ id: 'EVA-001', niveau: 'c1' })).toMatchObject({ ok: false, erreur: { detail: 'schema_indisponible' } })
    await modifierGraphe(m.deps)({ id: 'EVA-001', graphe: GRAPHE })
    const r = await telechargerSchemaEvaluation(m.deps)({ id: 'EVA-001', niveau: 'c2' })
    expect(r).toMatchObject({ ok: true, valeur: { nom: 'EVA-001-C2.pptx' } })
    expect(m.rendu.schemas.at(-1)).toMatchObject({ niveau: 'c2', titre: 'Gestion des contrats · 2026-11-29' })
    expect(await telechargerSchemaEvaluation(m.deps)({ id: 'EVA-001', niveau: 'c3' })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
  })
})
