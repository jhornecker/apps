/* eslint-disable @typescript-eslint/no-explicit-any -- objets lus du dépôt, relus par propriétés dans les assertions */
import { Decision, DecisionId, err, ok, RevueIniId, type ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  deposerDossierPresente, IdentiteMemoire, lireGesteDecision, soumettreDecision, telechargerDossierPresente, type DepsDeposerDossierPresente, type LecteurDocuments,
} from '../src/index.ts'
import { lireRevues } from '../src/requetes/revues-vue.ts'
import { preparerDossierRevue } from '../src/commandes/dossier-porte.ts'
import { preparerRevue } from '../src/commandes/revues-gestion.ts'
import { proposerDecisionRevue, rendreDecisionRevue } from '../src/commandes/revues-decision.ts'
import { definirDocumentDecision } from '../src/commandes/revues-options.ts'
import { commeAdmin, commeDecideur, INI, mondeRevues, PORTEUR, revuesDe, SEANCE } from './revues-outils.ts'
import type { Monde } from './outils.ts'

// UX-E35-P3 : geste « Proposer », dossier présenté déposé ou généré, téléchargement après la clôture.

const E1 = RevueIniId.parse('INI-001-E1')
const lu = async (m: Monde, id: string) => ((await m.depot.lire(id as ObjetId)) as unknown as { valeur: Record<string, any> }).valeur

/** Un « pptx » fictif : la signature d'un zip suivie d'un marqueur (le lecteur est un double : le vrai lecteur est testé dans l'adaptateur documents). */
const pptx = (marque = 'dossier fictif'): Uint8Array<ArrayBuffer> => new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...Array.from(marque, (c) => c.codePointAt(0) ?? 0)])
const lecteur: LecteurDocuments = {
  lire: ({ octets }) => (octets[0] === 0x50 ? ok({ format: 'pptx', passages: [{ repere: 'diapositive 1', texte: 'Trois scénarios' }] }) : err({ code: 'import_refuse', raison: 'format' })),
}
const avec = (m: Monde, identite: IdentiteMemoire = m.deps.identite as IdentiteMemoire): DepsDeposerDossierPresente => ({ ...m.deps, identite, lecteurDocuments: lecteur })
const commeArchi = (m: Monde) => avec(m, IdentiteMemoire.avecRoles('a.durand', 'architecte', 'decideur'))

/** Porte B de INI-001 (porteur p.martin), sa décision en brouillon inscrite à la séance. */
const porteB = async (seance: string | null = SEANCE) => {
  const m = await mondeRevues()
  const a = commeAdmin(m)
  const r = await preparerRevue(a)({ id: INI, type: 'b', ...(seance === null ? {} : { seance }), budgetPropose: { ecart: { dureeTrimestres: 2 } } })
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  const d = await proposerDecisionRevue(a)({ revue: E1, issue: 'go' })
  if (!d.ok) throw new Error(JSON.stringify(d.erreur))
  return { m, a, id: d.valeur.id }
}

describe('geste « Proposer » et document, servis par la lecture du geste (UX-E35 § 4.3)', () => {
  it('permis en brouillon pour l\'architecte ; refusé selon l\'état, le rôle ou l\'absence de texte', async () => {
    const { m, id } = await porteB()
    const geste = async (deps: object = m.deps) => { const r = await lireGesteDecision(deps as never)({ id }); return r.ok ? r.valeur.proposer : r }
    expect(await geste()).toEqual({ permis: true, raison: null })
    expect(await geste({ ...m.deps, identite: IdentiteMemoire.avecRoles('x.lecteur', 'lecteur') })).toEqual({ permis: false, raison: 'role' })
    expect((await soumettreDecision(commeAdmin(m))({ id })).ok).toBe(true)
    expect(await geste()).toEqual({ permis: false, raison: 'etat' })
    await m.poser(Decision.parse({ ...(await lu(m, id)), statut: 'brouillon', corps: '  ', trace: [] }))
    const r = await lireGesteDecision(m.deps)({ id })
    expect(r.ok && r.valeur.proposer).toEqual({ permis: false, raison: 'decision_sans_texte' })
  })

  it('sert le document : un lien, ou un fichier (son nom, jamais son chemin de stockage)', async () => {
    const { m, id } = await porteB()
    expect((await lireGesteDecision(m.deps)({ id }))).toMatchObject({ ok: true, valeur: { document: null } })
    await definirDocumentDecision(commeAdmin(m))({ decision: id, document: { nature: 'lien', url: 'https://exemple.fr/dossier', libelle: 'Dossier partagé' } })
    expect(await lireGesteDecision(m.deps)({ id })).toMatchObject({ ok: true, valeur: { document: { nature: 'lien', url: 'https://exemple.fr/dossier', libelle: 'Dossier partagé', par: 'admin.setup' } } })
    await deposerDossierPresente(commeArchi(m))({ decision: id, nom: 'Dossier choix.pptx', contenu: pptx() })
    const r = await lireGesteDecision(m.deps)({ id })
    expect(r.ok && r.valeur.document).toMatchObject({ nature: 'fichier', nom: 'Dossier choix.pptx' })
    expect(JSON.stringify(r.ok && r.valeur.document)).not.toContain('documents/')
  })
})

describe('deposerDossierPresente (UX-E35 § 4.4)', () => {
  it('joint le pptx à la décision et le pose comme dossier présenté', async () => {
    const { m, id } = await porteB()
    const r = await deposerDossierPresente(commeArchi(m))({ decision: id, nom: '../Dossier de choix.pptx', contenu: pptx() })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    if (!r.ok) return
    expect(r.valeur).toMatchObject({ piece: { nom: 'Dossier de choix.pptx', ajoutePar: 'a.durand' }, document: { nature: 'fichier', par: 'a.durand' }, passages: 1 })
    const d = await lu(m, id)
    expect(d.piecesJointes).toHaveLength(1)
    expect(d.document).toMatchObject({ nature: 'fichier', chemin: d.piecesJointes[0].chemin })
    expect(await m.documents.lire(d.piecesJointes[0].chemin)).toEqual(pptx())
  })

  it('le format est lu aux octets : un nom .pptx sur un autre contenu est refusé, rien n\'est déposé', async () => {
    const { m, id } = await porteB()
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    expect(await deposerDossierPresente(commeArchi(m))({ decision: id, nom: 'faux.pptx', contenu: png })).toMatchObject({ ok: false, erreur: { code: 'piece_jointe_refusee', raison: 'type' } })
    expect(await deposerDossierPresente(commeArchi(m))({ decision: id, nom: 'vide.pptx', contenu: new Uint8Array() })).toMatchObject({ ok: false, erreur: { raison: 'vide' } })
    expect(await deposerDossierPresente({ ...commeArchi(m), tailleMax: 8 })({ decision: id, nom: 'gros.pptx', contenu: pptx() })).toMatchObject({ ok: false, erreur: { raison: 'taille' } })
    expect((await lu(m, id)).piecesJointes).toEqual([])
  })

  it('un fichier que le lecteur borné refuse (macros, archive piégée) est refusé sans rien écrire', async () => {
    const { m, id } = await porteB()
    const refuse: LecteurDocuments = { lire: () => err({ code: 'import_refuse', raison: 'macros' }) }
    expect(await deposerDossierPresente({ ...commeArchi(m), lecteurDocuments: refuse })({ decision: id, nom: 'a.pptx', contenu: pptx() })).toMatchObject({ ok: false, erreur: { code: 'import_refuse', raison: 'macros' } })
    expect((await lu(m, id)).document).toBeNull()
  })

  it('droits : l\'architecte, ou le porteur d\'une décision de revue de SON initiative ; refus pour les autres', async () => {
    const { m, id } = await porteB()
    const entree = { decision: id, nom: 'a.pptx', contenu: pptx() }
    expect((await deposerDossierPresente(avec(m, IdentiteMemoire.avecRoles(PORTEUR, 'porteur')))(entree)).ok).toBe(true)
    expect(await deposerDossierPresente(avec(m, IdentiteMemoire.avecRoles('p.autre', 'porteur')))(entree)).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'deposerDossierPresente' } })
    for (const role of ['decideur', 'lecteur'] as const) {
      expect(await deposerDossierPresente(avec(m, IdentiteMemoire.avecRoles('x.autre', role)))(entree)).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'deposerDossierPresente' } })
    }
  })

  it('refusé une fois la décision rendue : le dossier présenté est figé', async () => {
    const { m, id } = await porteB()
    await deposerDossierPresente(commeArchi(m))({ decision: id, nom: 'a.pptx', contenu: pptx('v1') })
    await soumettreDecision(commeAdmin(m))({ id })
    expect((await rendreDecisionRevue(commeDecideur(m))({ decision: id, optionRetenue: 'O1' as never, choix: 'valide' })).ok).toBe(true)
    expect(await deposerDossierPresente(commeArchi(m))({ decision: id, nom: 'b.pptx', contenu: pptx('v2') })).toMatchObject({ ok: false, erreur: { code: 'decision_figee' } })
    const d = await lu(m, id)
    expect(d.piecesJointes).toHaveLength(1)
    expect(await m.documents.lire(d.document.chemin)).toEqual(pptx('v1'))
  })

  it('un second dépôt remplace le dossier présenté, l\'ancienne pièce reste jointe', async () => {
    const { m, id } = await porteB()
    await deposerDossierPresente(commeArchi(m))({ decision: id, nom: 'a.pptx', contenu: pptx('v1') })
    await deposerDossierPresente(commeArchi(m))({ decision: id, nom: 'b.pptx', contenu: pptx('v2') })
    const d = await lu(m, id)
    expect(d.piecesJointes.map((p: any) => p.nom)).toEqual(['a.pptx', 'b.pptx'])
    expect(await m.documents.lire(d.document.chemin)).toEqual(pptx('v2'))
  })
})

describe('le dossier généré devient le dossier présenté (UX-E35 § 2.3)', () => {
  const deps = (m: Monde) => ({ ...commeAdmin(m), documents: m.documents, rendu: m.rendu, parametrage: m.parametrage } as never)

  it('posé sur la décision ouverte, copie jointe à la décision, version gardée sur l\'initiative', async () => {
    const { m, id } = await porteB()
    const r = await preparerDossierRevue(deps(m))({ revue: E1 })
    expect(r.ok, JSON.stringify(r)).toBe(true)
    const d = await lu(m, id)
    expect(d.document).toMatchObject({ nature: 'fichier' })
    expect(d.piecesJointes[0].nom).toMatch(/^dossier-porte-INI-001-b-v1\.pptx$/)
    expect((await revuesDe(m))?.piecesJointes).toHaveLength(1)
    // Une seconde version remplace le document de la décision (un généré remplace un généré).
    await preparerDossierRevue(deps(m))({ revue: E1 })
    const d2 = await lu(m, id)
    expect(d2.piecesJointes.map((p: any) => p.nom)).toEqual(['dossier-porte-INI-001-b-v1.pptx', 'dossier-porte-INI-001-b-v2.pptx'])
    expect(d2.piecesJointes[1].chemin).toBe(d2.document.chemin)
  })

  it('un dossier déposé par une personne reste le dossier présenté ; le généré reste une version de l\'initiative', async () => {
    const { m, id } = await porteB()
    await deposerDossierPresente(commeArchi(m))({ decision: id, nom: 'Mon dossier.pptx', contenu: pptx('humain') })
    const avant = (await lu(m, id)).document
    expect((await preparerDossierRevue(deps(m))({ revue: E1 })).ok).toBe(true)
    const d = await lu(m, id)
    expect(d.document).toEqual(avant)
    expect(d.piecesJointes).toHaveLength(1)
    expect((await revuesDe(m))?.piecesJointes).toHaveLength(1)
  })

  it('un lien posé par une personne n\'est pas remplacé non plus ; sans décision ouverte, rien de plus', async () => {
    const { m, id } = await porteB()
    await definirDocumentDecision(commeAdmin(m))({ decision: id, document: { nature: 'lien', url: 'https://exemple.fr/d', libelle: 'Dossier' } })
    await preparerDossierRevue(deps(m))({ revue: E1 })
    expect((await lu(m, id)).document).toMatchObject({ nature: 'lien' })
    const sans = await mondeRevues()
    await preparerRevue(commeAdmin(sans))({ id: INI, type: 'b' })
    expect((await preparerDossierRevue({ ...commeAdmin(sans), documents: sans.documents, rendu: sans.rendu } as never)({ revue: E1 })).ok).toBe(true)
  })
})

describe('télécharger le dossier présenté, avant et après la clôture (UX-E35 § 4.6)', () => {
  it('sert le fichier d\'une porte tranchée, sans le regénérer ; le geste de la revue le permet', async () => {
    const { m, id } = await porteB()
    expect((await lireRevues(m.deps)({ id: INI }))).toMatchObject({ ok: true, valeur: { revues: [{ gestes: { telechargerDossier: { permis: false, raison: 'aucun_dossier', decision: null } } }] } })
    await deposerDossierPresente(commeArchi(m))({ decision: id, nom: 'Dossier de choix.pptx', contenu: pptx('final') })
    await soumettreDecision(commeAdmin(m))({ id })
    expect((await rendreDecisionRevue(commeDecideur(m))({ decision: id, optionRetenue: 'O1' as never, choix: 'valide' })).ok).toBe(true)
    const vue = await lireRevues(m.deps)({ id: INI })
    expect(vue.ok && vue.valeur.revues[0]?.gestes.telechargerDossier).toEqual({ permis: true, raison: null, decision: id })
    expect(vue.ok && vue.valeur.revues[0]?.gestes.preparerDossier).toMatchObject({ permis: false, raison: 'revue_tranchee' })
    const lecteurSeul = { ...m.deps, identite: IdentiteMemoire.avecRoles('l.petit', 'lecteur') }
    const f = await telechargerDossierPresente(lecteurSeul)({ decision: id })
    expect(f).toMatchObject({ ok: true, valeur: { nature: 'fichier', nom: 'Dossier de choix.pptx', type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' } })
    expect(f.ok && f.valeur.nature === 'fichier' && f.valeur.contenu).toEqual(pptx('final'))
  })

  it('un document lien rend le lien ; sans dossier ou décision inconnue : introuvable', async () => {
    const { m, id } = await porteB()
    expect(await telechargerDossierPresente(m.deps)({ decision: id })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    await definirDocumentDecision(commeAdmin(m))({ decision: id, document: { nature: 'lien', url: 'https://exemple.fr/d', libelle: 'Dossier' } })
    expect(await telechargerDossierPresente(m.deps)({ decision: id })).toEqual({ ok: true, valeur: { nature: 'lien', url: 'https://exemple.fr/d', libelle: 'Dossier' } })
    expect(await telechargerDossierPresente(m.deps)({ decision: DecisionId.parse('DEC-099') })).toMatchObject({ ok: false })
  })
})
