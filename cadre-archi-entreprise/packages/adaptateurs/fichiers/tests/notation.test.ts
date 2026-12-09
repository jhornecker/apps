import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Objet, SEUILS_NOTATION_PAR_DEFAUT, SeuilsNotation } from '@cadre/domaine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { analyser, ParametrageNotationFichiers, serialiser } from '../src/index.ts'

let racine = ''
beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'cadre-notation-')) })
afterEach(async () => { await rm(racine, { recursive: true, force: true }) })

const communs = { titre: 'Portail distributeurs', creeLe: '2026-01-01', creePar: 'a.durand', modifieLe: '2026-12-01', modifiePar: 'a.durand' }
const application = (s: object = {}) => Objet.parse({ ...communs, id: 'APP-002', type: 'application', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute', ...s })

describe('UX-E10-L1 : fichiers de l\'application et de l\'initiative', () => {
  it('application sans notation : aucune clé nouvelle dans le fichier', () => {
    const texte = serialiser(application({ santeTechnique: 3 }))
    for (const cle of ['criteres', 'nombre_utilisateurs', 'retenue_sante', 'retenue_adequation', 'revue_notation_le']) expect(texte).not.toContain(cle)
    expect(analyser(texte)).toEqual({ ok: true, valeur: application({ santeTechnique: 3 }) })
  })

  it('aller-retour : critères renseignés seuls, retenue, revue ; clés snake_case', () => {
    const app = application({
      santeTechnique: 3,
      criteres: { dette: { valeur: 'forte', provenance: 'saisi', par: 'a.durand', le: '2026-12-01' } },
      nombreUtilisateurs: { valeur: 1400, provenance: 'importe', par: 'a.durand', le: '2026-12-01' },
      retenueSante: { mode: 'forcee', proposee: 2, motif: 'Socle migré en T1', par: 'a.durand', le: '2026-12-03' },
      revueNotationLe: '2026-12-03',
    })
    const texte = serialiser(app)
    expect(texte).toContain('criteres:\n  dette:\n    valeur: forte')
    expect(texte).not.toContain('stabilite')
    expect(texte).toContain('nombre_utilisateurs:')
    expect(texte).toContain('retenue_sante:')
    expect(texte).not.toContain('retenue_adequation')
    expect(texte).toContain("revue_notation_le: 2026-12-03")
    expect(analyser(texte)).toEqual({ ok: true, valeur: app })
  })

  it('initiative : dates de livraison omises tant que nulles, relues sinon', () => {
    const lot = { id: 'INI-014-L1', titre: 'Lot 1', statut: 'livre' }
    const ini = Objet.parse({ ...communs, id: 'INI-014', type: 'initiative', statut: 'en_realisation', categorie: 'evolution', compteurLots: 1, lots: [lot] })
    expect(serialiser(ini)).not.toMatch(/livree?_le/)
    const livree = Objet.parse({ ...ini, statut: 'cloturee', livreeLe: '2026-12-08', lots: [{ ...lot, livreLe: '2026-11-29' }] })
    const texte = serialiser(livree)
    expect(texte).toContain('livree_le: 2026-12-08')
    expect(texte).toContain('livre_le: 2026-11-29')
    expect(analyser(texte)).toEqual({ ok: true, valeur: livree })
  })
})

describe('UX-E10-L3 : note d\'architecture et évaluation', () => {
  it('application : clé architecture omise tant que vide, aller-retour sinon (commentaire nul omis)', () => {
    expect(serialiser(application())).not.toContain('architecture')
    const app = application({
      architecture: {
        noteArchitecte: { note: 3, commentaire: null, provenance: 'saisi', par: 'a.durand', le: '2026-12-04' },
        avisFamilles: [{ cible: 'integration', avis: 'ecart_majeur', par: 'a.durand', le: '2026-12-04' }],
      },
    })
    const texte = serialiser(app)
    expect(texte).toContain('architecture:\n  note_architecte:\n    note: 3')
    expect(texte).toContain('avis_familles:')
    expect(texte).not.toMatch(/\bcommentaire:/)
    expect(analyser(texte)).toEqual({ ok: true, valeur: app })
  })

  it('évaluation : aller-retour, clés snake_case, clés nulles omises', () => {
    const brouillon = Objet.parse({ ...communs, id: 'EVA-001', type: 'evaluation', statut: 'brouillon', liens: [{ type: 'porte_sur', cible: 'APP-002' }] })
    const vide = serialiser(brouillon)
    for (const cle of ['graphe_valide_le', 'graphe_valide_par', 'validee_le', 'validee_par', 'null']) expect(vide).not.toContain(cle)
    expect(analyser(vide)).toEqual({ ok: true, valeur: brouillon })
    const validee = Objet.parse({
      ...brouillon, statut: 'validee', grapheValideLe: '2026-12-03', grapheValidePar: 'a.durand', valideeLe: '2026-12-04', valideePar: 'a.durand',
      graphe: {
        elements: [{ cle: 'front', type: 'conteneur', nom: 'Front' }, { cle: 'crm', type: 'systeme_externe', nom: 'CRM', application: 'APP-001', confiance: 'haute' }],
        echanges: [{ cle: 'e1', de: 'front', vers: 'crm', mode: 'batch', libelle: 'Export', preuve: { source: 'Dossier', repere: 'diapositive 4' } }],
        contradictions: [{ cle: 'k1', sujet: 'Mode', porteSur: 'e1', versions: [{ source: 'Dossier' }, { source: 'Entretien' }], issue: 'retenue', retenue: 0 }],
      },
      verdicts: [{ regle: 'REG-INT-01', statut: 'ecart', gravite: 'majeure', appui: 'e1', nc: 'NC-011', par: 'a.durand', le: '2026-12-04' }],
    })
    const texte = serialiser(validee)
    expect(texte).toContain('graphe_valide_le: 2026-12-03')
    expect(texte).toContain('porte_sur: e1')
    expect(texte).not.toContain('null')
    expect(analyser(texte)).toEqual({ ok: true, valeur: validee })
  })
})

describe('ParametrageNotationFichiers', () => {
  const fichier = () => join(racine, 'parametrage', 'notation.yaml')

  it('sans fichier : défauts, sans erreur', async () => {
    expect(await new ParametrageNotationFichiers(racine).lire()).toEqual({ seuils: SEUILS_NOTATION_PAR_DEFAUT, source: 'defaut', erreur: null, modifications: [] })
  })

  it('seuil manquant : défaut ; clés snake_case', async () => {
    await mkdir(join(racine, 'parametrage'))
    await writeFile(fichier(), 'priorite_refonte:\n  utilisateurs_haute: 2000\ndelai_revue_mois: 6\n')
    const lu = await new ParametrageNotationFichiers(racine).lire()
    expect(lu).toMatchObject({ source: 'fichier', erreur: null, seuils: { delaiRevueMois: 6, horizonFinSupportMois: 6, prioriteRefonte: { adequationMax: 3, utilisateursHaute: 2000, utilisateursMoyenne: 300 } } })
  })

  it('fichier invalide (YAML, valeur, incohérence) : défauts et erreur, jamais d\'exception', async () => {
    await mkdir(join(racine, 'parametrage'))
    const p = new ParametrageNotationFichiers(racine)
    for (const contenu of ['delai_revue_mois: [', 'delai_revue_mois: douze\n', 'priorite_refonte:\n  utilisateurs_haute: 100\n', 'inconnu: 1\n']) {
      await writeFile(fichier(), contenu)
      const lu = await p.lire()
      expect(lu.seuils).toEqual(SEUILS_NOTATION_PAR_DEFAUT)
      expect(lu.source).toBe('defaut')
      expect(lu.erreur).not.toBeNull()
    }
  })

  it('écriture atomique, trace en tête (50 au plus), relue par une autre instance', async () => {
    const p = new ParametrageNotationFichiers(racine)
    const s1 = { delaiRevueMois: 6 }
    expect(await p.ecrire(s1, { le: '2026-12-06T10:00:00.000Z', par: 'a.durand', motif: 'Revue semestrielle' })).toEqual({ ok: true, valeur: SeuilsNotation.parse(s1) })
    await p.ecrire({ delaiRevueMois: 9 }, { le: '2026-12-07T10:00:00.000Z', par: 'b.martin', motif: null })
    const lu = await new ParametrageNotationFichiers(racine).lire()
    expect(lu.seuils).toEqual(SeuilsNotation.parse({ delaiRevueMois: 9 }))
    expect(lu.modifications.map((m) => [m.par, m.seuils.delaiRevueMois])).toEqual([['b.martin', 9], ['a.durand', 6]])
    const texte = await readFile(fichier(), 'utf8')
    expect(texte).toContain('delai_revue_mois: 9')
    expect(texte).toContain('modifications:')
    for (let i = 0; i < 55; i += 1) await p.ecrire(s1, { le: '2026-12-08T10:00:00.000Z', par: 'a.durand', motif: null })
    expect((await p.lire()).modifications).toHaveLength(50)
  })

  it('écritures concurrentes : chaque partiel fusionné dans la file, aucune mise à jour perdue', async () => {
    const p = new ParametrageNotationFichiers(racine)
    const trace = { le: '2026-12-06T10:00:00.000Z', par: 'a.durand', motif: null }
    const [a, b] = await Promise.all([p.ecrire({ delaiRevueMois: 6 }, trace), p.ecrire({ horizonFinSupportMois: 3 }, trace)])
    expect(a.ok && b.ok).toBe(true)
    expect((await p.lire()).seuils).toMatchObject({ delaiRevueMois: 6, horizonFinSupportMois: 3 })
    expect(await p.ecrire({ prioriteRefonte: { utilisateursMoyenne: 1000 } }, trace)).toMatchObject({ ok: false, erreur: { detail: 'seuils_incoherents' } })
  })

  it('fichier existant invalide : écriture refusée (yaml_invalide), fichier jamais écrasé', async () => {
    await mkdir(join(racine, 'parametrage'))
    await writeFile(fichier(), 'delai_revue_mois: [')
    const p = new ParametrageNotationFichiers(racine)
    expect(await p.ecrire({ delaiRevueMois: 6 }, { le: '2026-12-06T10:00:00.000Z', par: 'a.durand', motif: null })).toEqual({ ok: false, erreur: { code: 'validation', chemin: '', detail: 'yaml_invalide' } })
    expect(await readFile(fichier(), 'utf8')).toBe('delai_revue_mois: [')
  })

  it('fichier illisible (autre panne que l\'absence) : défauts et fichier_illisible, sans exception', async () => {
    await mkdir(fichier(), { recursive: true })
    expect(await new ParametrageNotationFichiers(racine).lire()).toEqual({ seuils: SEUILS_NOTATION_PAR_DEFAUT, source: 'defaut', erreur: 'fichier_illisible', modifications: [] })
  })
})

describe('UX-E12-L1 : dates de l\'initiative et de ses lots', () => {
  const communsIni = { ...communs, id: 'INI-014', type: 'initiative', statut: 'en_realisation', categorie: 'evolution', compteurLots: 2 }
  const lots = [{ id: 'INI-014-L1', titre: 'Lot 1', statut: 'a_planifier' }, { id: 'INI-014-L2', titre: 'Lot 2', statut: 'a_planifier' }]

  it('clés nulles omises : un fichier d\'avant est relu puis réécrit à l\'identique', () => {
    const ini = Objet.parse({ ...communsIni, lots })
    const texte = serialiser(ini)
    for (const cle of ['demarrage', 'equipe']) expect(texte).not.toContain(cle)
    const relu = analyser(texte)
    expect(relu).toEqual({ ok: true, valeur: ini })
    expect(relu.ok && serialiser(relu.valeur)).toBe(texte)
  })

  it('dates et équipe renseignées : écrites en snake_case et relues', () => {
    const ini = Objet.parse({ ...communsIni, demarrage: '2027-T2', lots: [{ ...lots[0], demarrage: '2027-T1', equipe: 'Squad Paiement' }, lots[1]] })
    const texte = serialiser(ini)
    expect(texte).toContain('demarrage: 2027-T2')
    expect(texte).toContain('demarrage: 2027-T1')
    expect(texte).toContain('equipe: Squad Paiement')
    expect(texte.match(/demarrage/g)).toHaveLength(2)
    expect(analyser(texte)).toEqual({ ok: true, valeur: ini })
  })

  it('sans l\'extension Budget, le démarrage reste écrit (plus une clé budget)', () => {
    expect(serialiser(Objet.parse({ ...communsIni, demarrage: '2027-T2' }))).toContain('demarrage: 2027-T2')
  })
})
