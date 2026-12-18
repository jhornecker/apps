import { describe, expect, it } from 'vitest'
import type { ExerciceId, IniId } from '@cadre/domaine'
import {
  creerExercice, definirFonctionTransverse, definirParametresExercice, definirParametresPortefeuilleExercice, lireExercice, lireFiche, listerExercices, listerObjets, modifierObjet,
  ParametragePortefeuillesMemoire, rechercher, exerciceParDefaut, listerHistoriqueExercice,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

const EXE = 'EXE-2027' as ExerciceId
const BUDGET = ['architecture', 'budget'] as const
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: ['digital', 'finance', 'data', 'socle'].map((code) => ({ code, libelle: code })) })
/** Le même paramétrage avec des équipes : la capacité staffée en ETP s'en déduit (LLD exercice-budgetaire § 2.2). */
const PTF_EQUIPES = new ParametragePortefeuillesMemoire({
  // UX-E34 : les TJ internes de Finance (650) et de Data (750) viennent du Paramétrage, plus de l'exercice ; mêmes chiffres qu'avant la conversion.
  portefeuilles: ['digital', 'finance', 'data', 'socle'].map((code) => ({ code, libelle: code, ...(code === 'finance' ? { tjmInterne: 650 } : code === 'data' ? { tjmInterne: 750 } : {}) })),
  equipes: [
    { code: 'dig', libelle: 'Digital', portefeuille: 'digital', personnes: 9 },
    { code: 'fin', libelle: 'Finance', portefeuille: 'finance', personnes: 4 },
    { code: 'fin_renfort', libelle: 'Renfort finance', portefeuille: 'finance', personnes: 2, debut: '2027-T3' },
    { code: 'dat', libelle: 'Data', portefeuille: 'data', personnes: 6, active: false },
  ],
})

const avecBudget = (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand') => {
  const m = monde(roles, id)
  return { m, deps: { ...m.deps, extensions: BUDGET, portefeuilles: PTF } }
}
const lire = async (m: ReturnType<typeof monde>, id: string) => {
  const r = await m.depot.lire(id as ExerciceId)
  return r.ok && r.valeur.type === 'exercice' ? r.valeur : null
}
const reliquat = (id: string, portefeuille: string, interne: number, externe: number, debut: string, duree: number, run: number) =>
  objets.initiative({
    id, portefeuille, statut: 'en_realisation', validation: 'en_realisation', statutBudget: 'engagee', demarrage: debut, dureeTrimestres: duree,
    sousEnveloppes: [{ montant: interne, nature: 'capex', source: 'interne' }, ...(externe > 0 ? [{ montant: externe, nature: 'capex', source: 'externe' }] : [])],
    run: { annuel: run, debut: 'livraison', nature: 'tma' },
  })

describe('extension Budget inactive : aucune trace', () => {
  it('chaque use case répond extension_inactive, sans rien écrire', async () => {
    const m = monde()
    await m.poser(objets.exercice())
    const attendu = { ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } }
    expect(await listerExercices(m.deps)()).toEqual(attendu)
    expect(await lireExercice(m.deps)({ id: EXE })).toEqual(attendu)
    expect(await creerExercice(m.deps)({ annee: 2028, titre: 'Budget 2028' })).toEqual(attendu)
    expect(await definirParametresExercice(m.deps)({ id: EXE, enveloppe: 1 })).toEqual(attendu)
    expect(await definirParametresPortefeuilleExercice(m.deps)({ id: EXE, portefeuille: 'digital', enveloppe: 1 })).toEqual(attendu)
    expect(await definirFonctionTransverse(m.deps)({ id: EXE, code: 'pmo', pourcentage: 1 })).toEqual(attendu)
    expect((await lire(m, 'EXE-2027'))?.enveloppe).toBe(7_200_000)
    expect(await lire(m, 'EXE-2028')).toBeNull()
  })

  it('l’exercice est invisible : listes, recherche, fiche et modification de titre', async () => {
    const m = monde()
    await m.poser(objets.exercice(), objets.initiative())
    const liste = await listerObjets(m.deps)({ type: 'exercice' })
    expect(liste.ok && liste.valeur).toEqual([])
    const trouve = await rechercher(m.deps)({ texte: 'Budget 2027' })
    expect(JSON.stringify(trouve)).not.toContain('EXE-2027')
    expect(await lireFiche(m.deps)({ id: EXE })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2027' } })
    expect(await modifierObjet(m.deps)({ id: EXE, champs: { titre: 'X' } })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
  })

  it('la fiche d’une initiative chiffrée ne porte aucune valeur budget et ne l’annonce pas modifiable', async () => {
    const m = monde()
    await m.poser(objets.initiative({ statutBudget: 'qualifiee', sousEnveloppes: [{ montant: 10 }], demarrage: '2027-T1' }))
    const fiche = await lireFiche(m.deps)({ id: 'INI-001' as IniId })
    expect(fiche.ok && fiche.valeur.objet.type === 'initiative' && fiche.valeur.objet.sousEnveloppes).toEqual([])
    expect(fiche.ok && fiche.valeur.objet.type === 'initiative' && fiche.valeur.objet.statutBudget).toBeNull()
    expect(fiche.ok && fiche.valeur.modifiable).not.toContain('demarrage')
  })
})

describe('creerExercice', () => {
  it('crée EXE-AAAA ouvert, avec les défauts de la spec', async () => {
    const { m, deps } = avecBudget()
    const r = await creerExercice(deps)({ annee: 2028, titre: 'Budget 2028' })
    expect(r.ok && r.valeur).toMatchObject({ id: 'EXE-2028', statut: 'ouvert', annee: 2028, debutMois: 1, tjmFige: null, joursProductifsEtpAn: 210, accompagnementExternePct: 15, plafondMonteeChargePct: 20, coutIntegrationEtpJours: 20, creePar: 'a.durand' })
    expect(r.ok && r.valeur.transverses.map((t) => [t.code, t.pourcentage])).toEqual([['architecture', 5], ['securite', 3], ['devops', 5], ['production', 5], ['data', 3], ['pmo', 2]])
    expect((await lire(m, 'EXE-2028'))?.titre).toBe('Budget 2028')
  })

  it('accepte un début en avril, refuse un mois hors trimestre civil', async () => {
    const { deps } = avecBudget()
    const ok = await creerExercice(deps)({ annee: 2028, debutMois: 4, titre: 'Budget' })
    expect(ok.ok && ok.valeur.debutMois).toBe(4)
    const ko = await creerExercice(deps)({ annee: 2029, debutMois: 5 as never, titre: 'Budget' })
    expect(ko.ok).toBe(false)
  })

  it('refuse un exercice qui existe déjà, une année invalide et un titre vide', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    expect(await creerExercice(deps)({ annee: 2027, titre: 'Autre' })).toEqual({ ok: false, erreur: { code: 'objet_deja_existant', id: 'EXE-2027' } })
    expect((await creerExercice(deps)({ annee: 1850, titre: 'x' })).ok).toBe(false)
    expect((await creerExercice(deps)({ annee: 2030, titre: '  ' })).ok).toBe(false)
    expect(await lire(m, 'EXE-2030')).toBeNull()
  })
})

describe('definirParametresExercice', () => {
  it('valeur posée, champ absent inchangé, null efface', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    const a = await definirParametresExercice(deps)({ id: EXE, enveloppe: 8_000_000, joursProductifsEtpAn: 180 })
    expect(a.ok && a.valeur).toMatchObject({ enveloppe: 8_000_000, joursProductifsEtpAn: 180, fraisStructure: 1_500_000, runExistant: 2_600_000 })
    const b = await definirParametresExercice(deps)({ id: EXE, fraisStructure: null })
    expect(b.ok && b.valeur).toMatchObject({ enveloppe: 8_000_000, fraisStructure: null })
    expect((await lire(m, 'EXE-2027'))?.fraisStructure).toBeNull()
  })

  it('refuse les valeurs hors bornes, un null sur un champ non nullable et un champ inconnu', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    // UX-E34 : `tjInterne` (et `tjmFige`) ne se saisissent plus ici : refusés par l'entrée stricte, comme tout champ inconnu.
    for (const entree of [{ tjInterne: 700 }, { tjInterne: null }, { tjmFige: null }, { accompagnementExternePct: 101 }, { enveloppe: -1 }, { enveloppe: 1.5 }, { debutMois: 5 }, { joursProductifsEtpAn: 400 }, { inconnu: 1 }]) {
      const r = await definirParametresExercice(deps)({ id: EXE, ...entree } as never)
      expect(r.ok, JSON.stringify(entree)).toBe(false)
      expect(r.ok === false && r.erreur.code).toBe('validation')
    }
    expect((await lire(m, 'EXE-2027'))?.tjmFige).toBeNull()
  })

  it('valide l’entrée avant de charger l’exercice : validation, jamais objet_introuvable', async () => {
    const { deps } = avecBudget()
    const absent = 'EXE-2099' as ExerciceId
    const attendu = (chemin: string) => ({ ok: false, erreur: { code: 'validation', chemin, detail: 'valeur_invalide' } })
    expect(await definirParametresExercice(deps)({ id: absent, joursProductifsEtpAn: 400 })).toEqual(attendu('joursProductifsEtpAn'))
    expect(await definirParametresPortefeuilleExercice(deps)({ id: absent, portefeuille: 'digital', enveloppe: -1 })).toEqual(attendu('enveloppe'))
    expect(await definirFonctionTransverse(deps)({ id: absent, code: 'pmo', pourcentage: 101 })).toEqual(attendu('pourcentage'))
    // Entrée valide sur un exercice absent : introuvable.
    expect(await definirParametresExercice(deps)({ id: absent, enveloppe: 1 })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2099' } })
  })

  it('l’historique de l’objet trace chaque saisie (transfert d’enveloppe compris)', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    await definirParametresExercice(deps)({ id: EXE, enveloppe: 7_500_000 })
    await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'digital', enveloppe: 900_000 })
    await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'digital', enveloppe: 800_000 })
    const versions = await m.depot.versions(EXE)
    expect(versions.length).toBeGreaterThanOrEqual(3)
  })

  it('refuse un exercice introuvable, clos, ou modifié depuis la lecture', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    expect(await definirParametresExercice(deps)({ id: 'EXE-2099' as ExerciceId, enveloppe: 1 })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const lu = await lireExercice(deps)({ id: EXE })
    expect(lu.ok).toBe(true)
    const empreinte = lu.ok ? lu.valeur.empreinte : ''
    expect((await definirParametresExercice(deps)({ id: EXE, empreinte, enveloppe: 1 })).ok).toBe(true)
    expect(await definirParametresExercice(deps)({ id: EXE, empreinte, enveloppe: 2 })).toEqual({ ok: false, erreur: { code: 'conflit_modification', id: 'EXE-2027' } })
    await m.poser(objets.exercice({ statut: 'clos' }))
    expect(await definirParametresExercice(deps)({ id: EXE, enveloppe: 3 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })

  it('l’auteur et la date viennent du serveur', async () => {
    const { m, deps } = avecBudget(['decideur'], 'd.martin')
    await m.poser(objets.exercice())
    const r = await definirParametresExercice(deps)({ id: EXE, enveloppe: 5 })
    expect(r.ok && r.valeur.modifiePar).toBe('d.martin')
  })

  it('refuse le lecteur et le porteur', async () => {
    for (const role of ['lecteur', 'porteur'] as const) {
      const { m, deps } = avecBudget([role])
      await m.poser(objets.exercice())
      expect(await definirParametresExercice(deps)({ id: EXE, enveloppe: 1 })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'definirParametresExercice' } })
      expect(await creerExercice(deps)({ annee: 2040, titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect(m.journal.refus_).toHaveLength(2)
    }
  })
})

describe('definirParametresPortefeuilleExercice', () => {
  it('crée la ligne puis la complète sans perdre les autres champs', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    const a = await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'data', enveloppe: 600_000 })
    expect(a.ok && a.valeur.portefeuilles).toEqual([{ portefeuille: 'data', enveloppe: 600_000, enveloppeLignes: [] }])
    // UX-E34 : le TJ ne se saisit plus par portefeuille d'exercice (il vient du Paramétrage) ; la clé est refusée par l'entrée stricte (400).
    const tj = await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'data', tj: 750 } as never)
    expect(tj).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    // LLD exercice-budgetaire § 2.2 : la capacité ne se saisit plus par portefeuille (elle se déduit des équipes) ; la clé est refusée
    const b = await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'data', capaciteEtp: 6 } as never)
    expect(b).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    // UX-E04-L9 (F16 Q1) : la cadence est retirée ; la clé est refusée par l'entrée stricte
    const cad = await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'data', cadence: 'trimestre' } as never)
    expect(cad).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    const c = await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'data' })
    expect(c.ok && c.valeur.portefeuilles[0]?.enveloppe).toBe(600_000)
    await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'digital', enveloppe: 900_000 })
    expect((await lire(m, 'EXE-2027'))?.portefeuilles.map((p) => p.portefeuille)).toEqual(['data', 'digital'])
  })

  it('refuse un portefeuille inconnu du paramétrage et un code invalide', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    expect(await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'inconnu', enveloppe: 1 })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'portefeuille', detail: 'portefeuille_inconnu' } })
    expect((await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: '../x', enveloppe: 1 })).ok).toBe(false)
  })

  it('n’accepte plus de run existant par portefeuille', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    const r = await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'data', runExistant: 1 } as never)
    expect(r.ok).toBe(false)
  })
})

describe('ventilation des enveloppes en lignes (UX-E04-F21, RG-VEN-01, 02)', () => {
  const LIGNES = [{ libelle: 'Licences', nature: 'opex' as const, montant: 400_000 }, { libelle: null, nature: 'capex' as const, montant: 1_100_000 }]

  it('l\'option est fausse par défaut ; le rôle qui saisit les paramètres la pose, le lecteur non', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    expect((await lire(m, 'EXE-2027'))?.ventilation).toBe(false)
    const a = await definirParametresExercice(deps)({ id: EXE, ventilation: true })
    expect(a.ok && a.valeur.ventilation).toBe(true)
    const lecteur = avecBudget(['lecteur'])
    await lecteur.m.poser(objets.exercice())
    expect(await definirParametresExercice(lecteur.deps)({ id: EXE, ventilation: true })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await definirParametresExercice(deps)({ id: EXE, ventilation: 'oui' } as never)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('des lignes posent le total (leur somme) et sont écrites ; nature capex par défaut', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    const r = await definirParametresExercice(deps)({ id: EXE, enveloppeLignes: [{ libelle: null, montant: 500_000 }, ...LIGNES] })
    expect(r.ok && r.valeur.enveloppe).toBe(2_000_000)
    expect((await lire(m, 'EXE-2027'))?.enveloppeLignes).toEqual([
      { libelle: null, nature: 'capex', montant: 500_000 }, { libelle: 'Licences', nature: 'opex', montant: 400_000 }, { libelle: null, nature: 'capex', montant: 1_100_000 },
    ])
  })

  it('lignes non vides avec `enveloppe` dans le même envoi : champs_exclusifs, rien d\'écrit', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    expect(await definirParametresExercice(deps)({ id: EXE, enveloppe: 1, enveloppeLignes: LIGNES })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'enveloppe', detail: 'champs_exclusifs' } })
    expect((await lire(m, 'EXE-2027'))?.enveloppe).toBe(7_200_000)
  })

  it('lignes vides : les lignes sont retirées, le total reste', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    await definirParametresExercice(deps)({ id: EXE, enveloppeLignes: LIGNES })
    const r = await definirParametresExercice(deps)({ id: EXE, enveloppeLignes: [] })
    expect(r.ok && [r.valeur.enveloppe, r.valeur.enveloppeLignes]).toEqual([1_500_000, []])
  })

  it('un total seul, ou nul, retire les lignes ; l\'historique les garde', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    await definirParametresExercice(deps)({ id: EXE, enveloppeLignes: LIGNES })
    const a = await definirParametresExercice(deps)({ id: EXE, enveloppe: 1_800_000 })
    expect(a.ok && [a.valeur.enveloppe, a.valeur.enveloppeLignes]).toEqual([1_800_000, []])
    await definirParametresExercice(deps)({ id: EXE, enveloppeLignes: LIGNES })
    const b = await definirParametresExercice(deps)({ id: EXE, enveloppe: null })
    expect(b.ok && [b.valeur.enveloppe, b.valeur.enveloppeLignes]).toEqual([null, []])
    expect((await m.depot.versions(EXE)).length).toBeGreaterThanOrEqual(4)
  })

  it('désactiver l\'option garde les lignes et les totaux', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    await definirParametresExercice(deps)({ id: EXE, ventilation: true })
    await definirParametresExercice(deps)({ id: EXE, enveloppeLignes: LIGNES })
    const r = await definirParametresExercice(deps)({ id: EXE, ventilation: false })
    expect(r.ok && [r.valeur.ventilation, r.valeur.enveloppe, r.valeur.enveloppeLignes.length]).toEqual([false, 1_500_000, 2])
  })

  it('refuse plus de 20 lignes, un montant négatif ou décimal, une nature inconnue, une clé inconnue', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    const vingtEtUne = Array.from({ length: 21 }, () => ({ montant: 1 }))
    for (const enveloppeLignes of [vingtEtUne, [{ montant: -1 }], [{ montant: 1.5 }], [{ montant: 1, nature: 'autre' }], [{ montant: 1, inconnu: 1 }]]) {
      const r = await definirParametresExercice(deps)({ id: EXE, enveloppeLignes } as never)
      expect(r, JSON.stringify(enveloppeLignes)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    }
    expect((await lire(m, 'EXE-2027'))?.enveloppeLignes).toEqual([])
  })

  it('l\'historique de l\'exercice trace l\'option et les lignes', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    await definirParametresExercice(deps)({ id: EXE, ventilation: true })
    await definirParametresExercice(deps)({ id: EXE, enveloppeLignes: LIGNES })
    m.horloge.avancer()
    await definirParametresExercice(deps)({ id: EXE, enveloppe: 1 })
    const h = await listerHistoriqueExercice(deps)({ exercice: EXE })
    const champs = h.ok ? h.valeur.lignes.map((l) => l.champ) : []
    expect(champs).toContain('ventilation')
    expect(champs).toContain('enveloppeLignes')
  })

  it('portefeuille : mêmes règles (lignes, exclusivité, retrait, total seul)', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    const a = await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'digital', enveloppeLignes: LIGNES })
    expect(a.ok && a.valeur.portefeuilles).toEqual([{ portefeuille: 'digital', enveloppe: 1_500_000, enveloppeLignes: LIGNES }])
    expect(await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'digital', enveloppe: 1, enveloppeLignes: LIGNES }))
      .toEqual({ ok: false, erreur: { code: 'validation', chemin: 'enveloppe', detail: 'champs_exclusifs' } })
    // Un envoi qui ne parle d'aucun champ ne touche ni le total ni les lignes.
    const tj = await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'digital' })
    expect(tj.ok && [tj.valeur.portefeuilles[0]?.enveloppe, tj.valeur.portefeuilles[0]?.enveloppeLignes.length]).toEqual([1_500_000, 2])
    const vide = await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'digital', enveloppeLignes: [] })
    expect(vide.ok && [vide.valeur.portefeuilles[0]?.enveloppe, vide.valeur.portefeuilles[0]?.enveloppeLignes]).toEqual([1_500_000, []])
    await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'digital', enveloppeLignes: LIGNES })
    const seul = await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'digital', enveloppe: 900_000 })
    expect(seul.ok && [seul.valeur.portefeuilles[0]?.enveloppe, seul.valeur.portefeuilles[0]?.enveloppeLignes]).toEqual([900_000, []])
    await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'data', enveloppeLignes: LIGNES })
    const nul = await definirParametresPortefeuilleExercice(deps)({ id: EXE, portefeuille: 'data', enveloppe: null })
    expect(nul.ok && [nul.valeur.portefeuilles[1]?.enveloppe, nul.valeur.portefeuilles[1]?.enveloppeLignes]).toEqual([null, []])
  })

  it('le fichier de l\'exercice garde la clé ventilation et les lignes dans la lecture', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    await definirParametresExercice(deps)({ id: EXE, ventilation: true, enveloppe: null })
    await definirParametresExercice(deps)({ id: EXE, enveloppeLignes: LIGNES })
    const lu = await lireExercice(deps)({ id: EXE })
    expect(lu.ok && [lu.valeur.exercice.ventilation, lu.valeur.exercice.enveloppeLignes.length, lu.valeur.synthese.detail.enveloppe]).toEqual([true, 2, 1_500_000])
  })
})

describe('definirFonctionTransverse', () => {
  it('modifie, désactive et crée sans jamais supprimer', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    const a = await definirFonctionTransverse(deps)({ id: EXE, code: 'pmo', pourcentage: 4 })
    expect(a.ok && a.valeur.transverses.find((t) => t.code === 'pmo')).toMatchObject({ pourcentage: 4, active: true })
    const b = await definirFonctionTransverse(deps)({ id: EXE, code: 'pmo', active: false, capaciteEtp: 1.5 })
    expect(b.ok && b.valeur.transverses.find((t) => t.code === 'pmo')).toMatchObject({ pourcentage: 4, active: false, capaciteEtp: 1.5 })
    const c = await definirFonctionTransverse(deps)({ id: EXE, code: 'qualite', pourcentage: 2, libelle: 'Qualité' })
    expect(c.ok && c.valeur.transverses).toHaveLength(7)
    expect((await lire(m, 'EXE-2027'))?.transverses.map((t) => t.code)).toContain('qualite')
  })

  it('la création exige un pourcentage', async () => {
    const { m, deps } = avecBudget()
    await m.poser(objets.exercice())
    expect(await definirFonctionTransverse(deps)({ id: EXE, code: 'qualite' })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'pourcentage', detail: 'pourcentage_requis' } })
    expect((await definirFonctionTransverse(deps)({ id: EXE, code: 'pmo', pourcentage: 120 })).ok).toBe(false)
  })
})

describe('listerExercices et lireExercice', () => {
  it('liste du plus récent au plus ancien', async () => {
    const { m, deps } = avecBudget(['lecteur'])
    await m.poser(objets.exercice(), objets.exercice({ id: 'EXE-2028', annee: 2028, titre: 'Budget 2028', statut: 'ouvert' }), objets.exercice({ id: 'EXE-2026', annee: 2026, titre: 'Budget 2026', statut: 'clos' }))
    const r = await listerExercices(deps)()
    expect(r.ok && r.valeur.exercices.map((e) => [e.id, e.statut])).toEqual([['EXE-2028', 'ouvert'], ['EXE-2027', 'ouvert'], ['EXE-2026', 'clos']])
  })

  it('désigne l\'exercice de la page de la campagne : le plus récent ouvert qui a une campagne en cours, sinon le plus récent ouvert', async () => {
    const { m, deps } = avecBudget(['lecteur'])
    const enCours = { periode: 'annuelle', portefeuilles: [], etat: 'en_cours', cloture: null } as const
    await m.poser(objets.exercice({ campagnes: [enCours] }), objets.exercice({ id: 'EXE-2028', annee: 2028, titre: 'Budget 2028', statut: 'ouvert' }), objets.exercice({ id: 'EXE-2026', annee: 2026, titre: 'Budget 2026', statut: 'clos' }))
    const r = await listerExercices(deps)()
    expect(r.ok && r.valeur.campagneParDefaut).toBe('EXE-2027')
    const sans = avecBudget(['lecteur'])
    await sans.m.poser(objets.exercice(), objets.exercice({ id: 'EXE-2028', annee: 2028, titre: 'Budget 2028', statut: 'ouvert' }))
    const r2 = await listerExercices(sans.deps)()
    expect(r2.ok && r2.valeur.campagneParDefaut).toBe('EXE-2028')
  })

  it('exerciceParDefaut : même règle, sur des exercices lus (en cours, ouvert, plus récent ; rien sans exercice)', async () => {
    const { m } = avecBudget(['lecteur'])
    const enCours = { periode: 'annuelle', portefeuilles: [], etat: 'en_cours', cloture: null } as const
    await m.poser(objets.exercice({ campagnes: [enCours] }), objets.exercice({ id: 'EXE-2028', annee: 2028, titre: 'Budget 2028', statut: 'ouvert' }), objets.exercice({ id: 'EXE-2026', annee: 2026, titre: 'Budget 2026', statut: 'clos' }))
    const lus = await Promise.all(['EXE-2026', 'EXE-2027', 'EXE-2028'].map((id) => lire(m, id)))
    const exercices = lus.flatMap((e) => (e === null ? [] : [e]))
    expect(exerciceParDefaut(exercices)?.id).toBe('EXE-2027')
    expect(exerciceParDefaut(exercices.filter((e) => e.id !== 'EXE-2027'))?.id).toBe('EXE-2028')
    expect(exerciceParDefaut(exercices.filter((e) => e.statut === 'clos'))?.id).toBe('EXE-2026')
    expect(exerciceParDefaut([])).toBeUndefined()
  })

  it('annonce si l\'utilisateur peut ouvrir un exercice, même sans aucun exercice : architecte et décideur, ni le porteur ni le lecteur', async () => {
    for (const [role, attendu] of [['architecte', true], ['decideur', true], ['lecteur', false], ['porteur', false]] as const) {
      const { m, deps } = avecBudget([role])
      expect(await listerExercices(deps)()).toEqual({ ok: true, valeur: { exercices: [], peutCreer: attendu, campagneParDefaut: null } })
      await m.poser(objets.exercice())
      const r = await listerExercices(deps)()
      expect(r.ok && r.valeur.peutCreer).toBe(attendu)
      // L'annonce et la commande disent la même chose : le serveur revalide.
      expect((await creerExercice(deps)({ annee: 2028, titre: 'Budget 2028' })).ok).toBe(attendu)
    }
  })

  it('exercice introuvable', async () => {
    const { deps } = avecBudget(['lecteur'])
    expect(await lireExercice(deps)({ id: EXE })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2027' } })
  })

  const monde2027 = async (extensions: readonly ('architecture' | 'capacite' | 'budget')[]) => {
    const m = monde(['lecteur'])
    await m.poser(
      objets.exercice({
        portefeuilles: [
          { portefeuille: 'digital', enveloppe: 900_000 }, { portefeuille: 'finance', enveloppe: 400_000 },
          { portefeuille: 'data', enveloppe: 600_000 }, { portefeuille: 'socle' },
        ],
      }),
      reliquat('INI-101', 'digital', 600_000, 200_000, '2026-T3', 4, 60_000),
      reliquat('INI-102', 'finance', 300_000, 300_000, '2026-T4', 3, 40_000),
      objets.initiative({ id: 'INI-001', portefeuille: 'digital', statutBudget: 'qualifiee', demarrage: '2027-T1', dureeTrimestres: 2, sousEnveloppes: [{ montant: 400_000 }], run: { annuel: 30_000, debut: 'livraison', nature: 'tma' } }),
    )
    return { m, deps: { ...m.deps, extensions, portefeuilles: PTF_EQUIPES } }
  }

  it('disponible 2 205 000 avec les deux reliquats du prototype, réserve 305 000, run nouveau défalqué', async () => {
    const { deps } = await monde2027(['architecture', 'budget'])
    const r = await lireExercice(deps)({ id: EXE })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const s = r.valeur.synthese
    expect(s.detail).toEqual({ enveloppe: 7_200_000, fraisStructure: 1_500_000, runExistant: 2_600_000, reliquatsEngages: 895_000, disponible: 2_205_000 })
    expect(r.valeur.complements.reliquatsInitiatives).toBe(2)
    expect(s.sommeEnveloppes).toBe(1_900_000)
    expect(s.reserve).toBe(305_000)
    // INI-001 : 400 000 sur 2 T depuis 2027-T1, run 30 000/an à la livraison (2027-T3) : 2 trimestres = 15 000
    const dig = s.portefeuilles.find((p) => p.portefeuille === 'digital')
    expect(dig).toMatchObject({ reference: 900_000, runNouveau: 15_000, referenceApresRun: 885_000, reliquatsEngages: 445_000 })
    expect(s.portefeuilles.find((p) => p.portefeuille === 'data')).toMatchObject({ tjEffectif: 750 })
    expect(s.portefeuilles.find((p) => p.portefeuille === 'socle')).toMatchObject({ surReserve: true, reference: 305_000 })
    expect(s.alertes).toEqual([])
    expect(r.valeur.empreinte).toMatch(/^[0-9a-f]+$/)
  })

  it('les ETP ne sortent pas sans l’extension Capacité', async () => {
    const sans = await monde2027(['architecture', 'budget'])
    const a = await lireExercice(sans.deps)({ id: EXE })
    expect(a.ok && a.valeur.synthese.portefeuilles.every((p) => p.capaciteEtp === null)).toBe(true)
    const avec = await monde2027(['architecture', 'capacite', 'budget'])
    const b = await lireExercice(avec.deps)({ id: EXE })
    // Capacité staffée moyenne sur l'exercice : Digital 9 ; Finance 4 puis 6 à partir de T3 (5) ; Data sans équipe active (0) ; Socle sans équipe (nulle)
    expect(b.ok && b.valeur.synthese.portefeuilles.map((p) => p.capaciteEtp)).toEqual([9, 5, 0, null])
  })

  it('le serveur annonce la consommation de chaque référence : enveloppe, ou réserve pour le portefeuille sans enveloppe', async () => {
    const { deps } = await monde2027(['architecture', 'budget'])
    const r = await lireExercice(deps)({ id: EXE })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const p = r.valeur.complements.portefeuilles
    // INI-001 (400 000 sur 2 T) dans l'enveloppe Digital de 900 000 ; les autres portefeuilles n'ont pas de demande
    expect(p['digital']?.consommation).toEqual({ niveau: 'ok', pourcent: Math.round(((p['digital']?.demande ?? 0) / 900_000) * 100), ecart: 0 })
    expect(p['finance']?.consommation).toEqual({ niveau: 'ok', pourcent: 0, ecart: 0 })
    // Socle n'a pas d'enveloppe : sa référence est la réserve (305 000)
    expect(p['socle']?.consommation).toMatchObject({ niveau: 'ok' })
  })

  it('niveaux de consommation : attention dès 95 %, dépassement avec son écart', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      objets.exercice({ portefeuilles: [{ portefeuille: 'digital', enveloppe: 100_000 }, { portefeuille: 'data', enveloppe: 100_000 }] }),
      objets.initiative({ id: 'INI-001', portefeuille: 'digital', statutBudget: 'qualifiee', demarrage: '2027-T1', dureeTrimestres: 1, sousEnveloppes: [{ montant: 96_000 }] }),
      objets.initiative({ id: 'INI-002', portefeuille: 'data', statutBudget: 'qualifiee', demarrage: '2027-T1', dureeTrimestres: 1, sousEnveloppes: [{ montant: 130_000 }] }),
    )
    const r = await lireExercice({ ...m.deps, extensions: BUDGET, portefeuilles: PTF })({ id: EXE })
    expect(r.ok && r.valeur.complements.portefeuilles['digital']?.consommation).toEqual({ niveau: 'attention', pourcent: 96, ecart: 0 })
    expect(r.ok && r.valeur.complements.portefeuilles['data']?.consommation).toEqual({ niveau: 'depasse', pourcent: 130, ecart: 30_000 })
  })

  it('modifiable : exercice ouvert et rôle architecte ou décideur seulement', async () => {
    for (const [roles, statut, attendu] of [
      [['architecte'], 'ouvert', true], [['decideur'], 'ouvert', true], [['porteur'], 'ouvert', false], [['lecteur'], 'ouvert', false], [['architecte'], 'clos', false],
    ] as const) {
      const m = monde([...roles])
      await m.poser(objets.exercice({ statut }))
      const r = await lireExercice({ ...m.deps, extensions: BUDGET, portefeuilles: PTF })({ id: EXE })
      expect(r.ok && r.valeur.modifiable, `${roles.join()} ${statut}`).toBe(attendu)
    }
  })

  it('une enveloppe nulle laisse le disponible indéfini, sans alerte de dépassement', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.exercice({ enveloppe: null, portefeuilles: [{ portefeuille: 'digital', enveloppe: 100 }] }))
    const r = await lireExercice({ ...m.deps, extensions: BUDGET, portefeuilles: PTF })({ id: EXE })
    expect(r.ok && r.valeur.synthese.detail.disponible).toBeNull()
    expect(r.ok && r.valeur.synthese.reserve).toBeNull()
    expect(r.ok && r.valeur.synthese.alertes.some((a) => a.code === 'enveloppes_depassent_disponible')).toBe(false)
  })
})
