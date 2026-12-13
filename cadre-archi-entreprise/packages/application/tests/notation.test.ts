import { describe, expect, it } from 'vitest'
import type { Application, Initiative, ObjetId } from '@cadre/domaine'
import {
  changerEtapeInitiative, changerStatutLot, IdentiteMemoire, lireNotationApplication, lireSeuilsNotation, marquerNotationRevue, mettreAJourApplication, modifierObjet,
  modifierSeuilsNotation, ParametrageNotationMemoire, renseignerCriteres, retenirNotes,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

// Données fictives (maquette 06). L'horloge de test démarre le 29/11/2026 ; `aujourdhui` la place au 06/12/2026.
const APP = 'APP-001'
const aujourdhui = (m: ReturnType<typeof monde>) => m.horloge.avancer(7 * 86_400)
const lireApp = async (m: ReturnType<typeof monde>, id = APP): Promise<Application> => {
  const lu = await m.depot.lire(id as ObjetId)
  if (!lu.ok || lu.valeur.type !== 'application') throw new Error('application absente')
  return lu.valeur
}
const lireIni = async (m: ReturnType<typeof monde>, id: string): Promise<Initiative> => {
  const lu = await m.depot.lire(id as ObjetId)
  if (!lu.ok || lu.valeur.type !== 'initiative') throw new Error('initiative absente')
  return lu.valeur
}
const derniereNote = async (m: ReturnType<typeof monde>, id = APP) => (await m.depot.versions(id as ObjetId)).at(-1)?.note ?? null

describe('UX-E10-F01 : renseignerCriteres', () => {
  it('écrit avec la trace, efface, garde la trace d\'une valeur inchangée, ne touche pas les notes retenues', async () => {
    const m = monde()
    await m.poser(objets.application({ santeTechnique: 4 }))
    const r = await renseignerCriteres(m.deps)({ id: APP, criteres: { dette: 'forte', completude: 'partielle' }, nombreUtilisateurs: 1400 })
    expect(r.ok).toBe(true)
    let app = await lireApp(m)
    expect(app.criteres.dette).toEqual({ valeur: 'forte', provenance: 'saisi', par: 'a.durand', le: '2026-11-29' })
    expect(app.nombreUtilisateurs).toEqual({ valeur: 1400, provenance: 'saisi', par: 'a.durand', le: '2026-11-29' })
    expect(app.santeTechnique).toBe(4)
    expect(app.retenueSante).toBeNull()
    expect(await derniereNote(m)).toMatchObject({ action: 'renseignerCriteres' })

    aujourdhui(m)
    await renseignerCriteres(m.deps)({ id: APP, criteres: { dette: 'forte', completude: null, satisfaction: 'moyenne' } })
    app = await lireApp(m)
    expect(app.criteres.dette?.le).toBe('2026-11-29')
    expect(app.criteres.completude).toBeNull()
    expect(app.criteres.satisfaction?.le).toBe('2026-12-06')
    expect(app.nombreUtilisateurs?.valeur).toBe(1400)
  })

  it('sans changement : rien n\'est écrit', async () => {
    const m = monde()
    await m.poser(objets.application())
    await renseignerCriteres(m.deps)({ id: APP, criteres: { dette: 'faible' } })
    const avant = (await m.depot.versions(APP as ObjetId)).length
    expect((await renseignerCriteres(m.deps)({ id: APP, criteres: { dette: 'faible' } })).ok).toBe(true)
    expect((await m.depot.versions(APP as ObjetId)).length).toBe(avant)
  })

  it('refus : aucun champ, valeur hors énumération, critère inconnu, application absente, rôle', async () => {
    const m = monde()
    await m.poser(objets.application())
    expect(await renseignerCriteres(m.deps)({ id: APP })).toMatchObject({ ok: false, erreur: { detail: 'aucun_champ' } })
    expect(await renseignerCriteres(m.deps)({ id: APP, criteres: { dette: 'enorme' } })).toMatchObject({ ok: false, erreur: { chemin: 'criteres.dette', detail: 'valeur_invalide' } })
    expect(await renseignerCriteres(m.deps)({ id: APP, criteres: { architecture: 'x' } as never })).toMatchObject({ ok: false, erreur: { detail: 'champ_non_modifiable' } })
    expect(await renseignerCriteres(m.deps)({ id: APP, nombreUtilisateurs: -1 })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await renseignerCriteres(m.deps)({ id: 'APP-404', criteres: { dette: 'faible' } })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await renseignerCriteres({ ...m.deps, identite: IdentiteMemoire.avecRoles('p', 'porteur') })({ id: APP, criteres: { dette: 'faible' } })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('UX-E10-F02 : retenirNotes', () => {
  it('force la santé avec motif, retient l\'adéquation proposée ; TIME proposé, ✎, date de revue', async () => {
    const m = monde()
    await m.poser(objets.application({ id: 'APP-002', time: 'migrate' }))
    await renseignerCriteres(m.deps)({ id: 'APP-002', criteres: { dette: 'faible', stabilite: 'moyenne', completude: 'partielle', satisfaction: 'moyenne' } })
    aujourdhui(m)
    const r = await retenirNotes(m.deps)({ id: 'APP-002', sante: { mode: 'forcee', note: 3, motif: 'Montée de version du socle planifiée en T1 2027 (INI-001)' }, adequation: { mode: 'proposee' } })
    expect(r.ok).toBe(true)
    const app = await lireApp(m, 'APP-002')
    expect(app).toMatchObject({ santeTechnique: 3, adequationFonctionnelle: 3, revueNotationLe: '2026-12-06' })
    expect(app.retenueSante).toEqual({ mode: 'forcee', proposee: 4, motif: 'Montée de version du socle planifiée en T1 2027 (INI-001)', provenance: 'saisi', par: 'a.durand', le: '2026-12-06' })
    expect(app.retenueAdequation).toMatchObject({ mode: 'proposee', proposee: 3, motif: null })
    expect(await derniereNote(m, 'APP-002')).toMatchObject({ action: 'retenirNotes', motif: 'Montée de version du socle planifiée en T1 2027 (INI-001)' })

    const n = await lireNotationApplication(m.deps)({ id: 'APP-002' })
    if (!n.ok) throw new Error('lecture')
    expect(n.valeur.time).toEqual({ propose: 'invest', decide: 'migrate', justification: null, ecart: true })
    expect(n.valeur.marques).toEqual({ placeeALaMain: false, forcee: true, sansMotif: false })
    expect(n.valeur.sante).toMatchObject({ retenue: 3, mode: 'forcee', implicite: false, proposeeAuGeste: 4, nouvelleProposition: null })
    expect(n.valeur.revue).toMatchObject({ statut: 'a_jour', prochaineRevue: '2027-12-06' })
  })

  it('note retenue figée : la proposée qui change est annoncée, la retenue reste', async () => {
    const m = monde()
    await m.poser(objets.application())
    await renseignerCriteres(m.deps)({ id: APP, criteres: { dette: 'moyenne' } })
    await retenirNotes(m.deps)({ id: APP, sante: { mode: 'proposee' } })
    await renseignerCriteres(m.deps)({ id: APP, criteres: { dette: 'forte' } })
    expect((await lireApp(m)).santeTechnique).toBe(3)
    const n = await lireNotationApplication(m.deps)({ id: APP })
    expect(n).toMatchObject({ ok: true, valeur: { sante: { retenue: 3, mode: 'proposee', nouvelleProposition: 1, proposition: { note: 1 } } } })
  })

  it('refus : proposée absente, égale à la proposée, manuelle alors qu\'une proposée existe, aucun axe ; rien n\'est écrit', async () => {
    const m = monde()
    await m.poser(objets.application())
    expect(await retenirNotes(m.deps)({ id: APP, sante: { mode: 'proposee' } })).toMatchObject({ ok: false, erreur: { chemin: 'sante', detail: 'note_proposee_absente' } })
    await renseignerCriteres(m.deps)({ id: APP, criteres: { completude: 'partielle' } })
    expect(await retenirNotes(m.deps)({ id: APP, sante: { mode: 'manuelle', note: 2 }, adequation: { mode: 'forcee', note: 3 } })).toMatchObject({ ok: false, erreur: { chemin: 'adequation', detail: 'note_egale_proposee' } })
    expect((await lireApp(m)).santeTechnique).toBeNull()
    expect(await retenirNotes(m.deps)({ id: APP, adequation: { mode: 'manuelle', note: 2 } })).toMatchObject({ ok: false, erreur: { detail: 'note_proposee_presente' } })
    expect(await retenirNotes(m.deps)({ id: APP })).toMatchObject({ ok: false, erreur: { detail: 'aucun_champ' } })
    expect(await retenirNotes(m.deps)({ id: APP, sante: { mode: 'manuelle', note: 2, motif: 'x'.repeat(501) } })).toMatchObject({ ok: false, erreur: { detail: 'trop_long' } })
  })

  it('manuelle, forcée sans motif (signalée), puis effacement', async () => {
    const m = monde()
    await m.poser(objets.application())
    await retenirNotes(m.deps)({ id: APP, sante: { mode: 'manuelle', note: 2 }, adequation: { mode: 'manuelle', note: 4 } })
    let n = await lireNotationApplication(m.deps)({ id: APP })
    expect(n).toMatchObject({ ok: true, valeur: { marques: { placeeALaMain: true, forcee: false }, time: { propose: 'migrate' } } })
    await renseignerCriteres(m.deps)({ id: APP, criteres: { dette: 'faible' } })
    await retenirNotes(m.deps)({ id: APP, sante: { mode: 'forcee', note: 4 } })
    n = await lireNotationApplication(m.deps)({ id: APP })
    expect(n).toMatchObject({ ok: true, valeur: { marques: { forcee: true, sansMotif: true } } })
    await retenirNotes(m.deps)({ id: APP, sante: null })
    expect(await lireApp(m)).toMatchObject({ santeTechnique: null, retenueSante: null, adequationFonctionnelle: 4 })
  })

  it('priorité de refonte (A8) : adéquation de 3 ou moins × criticité ; au-dessus de 3 aucune ; seuil d\'adéquation du paramétrage appliqué', async () => {
    const m = monde()
    await m.poser(objets.application({ id: 'APP-006', adequationFonctionnelle: 2, criticite: 'haute' }), objets.application({ id: 'APP-001', adequationFonctionnelle: 2, criticite: 'moyenne' }), objets.application({ id: 'APP-003', adequationFonctionnelle: 4, criticite: 'basse' }))
    await renseignerCriteres(m.deps)({ id: 'APP-006', nombreUtilisateurs: 2100 })
    await renseignerCriteres(m.deps)({ id: 'APP-001', nombreUtilisateurs: 850 })
    await renseignerCriteres(m.deps)({ id: 'APP-003', nombreUtilisateurs: 5000 })
    const prio = async (id: string, deps = m.deps) => {
      const n = await lireNotationApplication(deps)({ id })
      return n.ok ? n.valeur.prioriteRefonte : 'erreur'
    }
    expect([await prio('APP-006'), await prio('APP-001'), await prio('APP-003')]).toEqual(['haute', 'moyenne', null])
    const seuilsNotation = new ParametrageNotationMemoire()
    seuilsNotation.definir({ prioriteRefonte: { adequationMax: 4 } })
    expect(await prio('APP-003', { ...m.deps, seuilsNotation } as typeof m.deps)).toBe('basse')
  })

  it('application d\'avant l\'epic : notes lues en mode manuelle implicite', async () => {
    const m = monde()
    await m.poser(objets.application({ santeTechnique: 1, adequationFonctionnelle: 2, time: 'migrate' }))
    const n = await lireNotationApplication(m.deps)({ id: APP })
    expect(n).toMatchObject({ ok: true, valeur: { sante: { retenue: 1, mode: 'manuelle', implicite: true }, time: { propose: 'eliminate', decide: 'migrate', ecart: true }, criteres: { dette: null }, nombreUtilisateurs: null } })
  })

  it('lireNotationApplication : refus d\'un ID invalide ou d\'un objet qui n\'est pas une application', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    expect(await lireNotationApplication(m.deps)({ id: 'INI-001' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lireNotationApplication(m.deps)({ id: 'APP-404' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('mettreAJourApplication refuse les notes d\'une application existante, les accepte à la création ; modifierObjet ne les propose pas', async () => {
    const m = monde()
    await m.poser(objets.application())
    expect(await mettreAJourApplication(m.deps)({ id: APP as never, santeTechnique: 3 })).toMatchObject({ ok: false, erreur: { chemin: 'santeTechnique', detail: 'modifier_par_retenir_notes' } })
    expect(await mettreAJourApplication(m.deps)({ id: APP as never, adequationFonctionnelle: null })).toMatchObject({ ok: false, erreur: { detail: 'modifier_par_retenir_notes' } })
    expect((await mettreAJourApplication(m.deps)({ id: APP as never, titre: 'Autre titre' })).ok).toBe(true)
    expect(await mettreAJourApplication(m.deps)({ id: 'APP-020' as never, titre: 'Nouvelle', statut: 'actuelle', nature: 'saas', hebergement: 'saas', criticite: 'basse', santeTechnique: 4 })).toMatchObject({ ok: true, valeur: { santeTechnique: 4, retenueSante: null } })
    expect(await modifierObjet(m.deps)({ id: APP as never, champs: { santeTechnique: 3 } })).toMatchObject({ ok: false })
  })
})

describe('UX-E10-F03 : à revoir et marquerNotationRevue', () => {
  it('lot livré et initiative clôturée datés ; signal sur les seules applications touchées, après la revue', async () => {
    const m = monde()
    await m.poser(
      objets.application({ id: 'APP-002', santeTechnique: 3, adequationFonctionnelle: 3, revueNotationLe: '2026-11-20' }),
      objets.application({ id: 'APP-007', santeTechnique: 3, revueNotationLe: '2026-11-20' }),
      objets.application({ id: 'APP-010', santeTechnique: 3, revueNotationLe: '2026-11-20' }),
      objets.initiative({
        id: 'INI-014', statut: 'en_realisation', liens: [{ type: 'touche', cible: 'APP-002', nature: 'modifie' }], compteurLots: 1,
        lots: [{ id: 'INI-014-L1', titre: 'Lot 1', statut: 'en_cours', liens: [{ type: 'touche', cible: 'APP-007', nature: 'modifie' }] }],
      }),
    )
    const etat = async (id: string) => {
      const n = await lireNotationApplication(m.deps)({ id })
      return n.ok ? n.valeur.revue : null
    }
    expect((await etat('APP-002'))?.aRevoir).toBe(false)

    expect((await changerStatutLot(m.deps)({ lot: 'INI-014-L1' as never, vers: 'livre' })).ok).toBe(true)
    const ini = await lireIni(m, 'INI-014')
    expect(ini.lots[0]?.livreLe).toBe('2026-11-29')
    expect(ini.livreeLe).toBeNull()
    expect(await etat('APP-007')).toMatchObject({ aRevoir: true, motifs: [{ motif: 'livraison', ref: 'INI-014-L1', le: '2026-11-29' }] })
    expect((await etat('APP-002'))?.aRevoir).toBe(false)

    aujourdhui(m)
    expect((await changerEtapeInitiative(m.deps)({ id: 'INI-014' as never, vers: 'cloturee' })).ok).toBe(true)
    expect((await lireIni(m, 'INI-014')).livreeLe).toBe('2026-12-06')
    expect(await etat('APP-002')).toMatchObject({ aRevoir: true, motifs: [{ motif: 'livraison', ref: 'INI-014' }] })
    expect((await etat('APP-010'))?.aRevoir).toBe(false)

    // Marquer comme revue : plus de signal, notes inchangées, prochaine revue dans 12 mois.
    expect((await marquerNotationRevue(m.deps)({ id: 'APP-002' })).ok).toBe(true)
    expect(await etat('APP-002')).toMatchObject({ statut: 'a_jour', aRevoir: false, motifs: [], prochaineRevue: '2027-12-06' })
    expect(await lireApp(m, 'APP-002')).toMatchObject({ santeTechnique: 3, adequationFonctionnelle: 3, revueNotationLe: '2026-12-06' })
    expect(await derniereNote(m, 'APP-002')).toMatchObject({ action: 'marquerNotationRevue' })
  })

  it('initiative clôturée : date du passage, conservée ensuite', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-014', statut: 'en_realisation' }))
    await changerEtapeInitiative(m.deps)({ id: 'INI-014' as never, vers: 'cloturee' })
    aujourdhui(m)
    const lue = await lireIni(m, 'INI-014')
    expect(lue.livreeLe).toBe('2026-11-29')
  })

  it('revue planifiée dépassée (application notée le 14/09/2025) ; application non notée : à noter', async () => {
    const m = monde()
    await m.poser(objets.application({ santeTechnique: 1, adequationFonctionnelle: 2, revueNotationLe: '2025-09-14' }), objets.application({ id: 'APP-010' }))
    const n = await lireNotationApplication(m.deps)({ id: APP })
    expect(n).toMatchObject({ ok: true, valeur: { revue: { aRevoir: true, motifs: [{ motif: 'revue_planifiee', le: '2026-09-14' }] } } })
    const non = await lireNotationApplication(m.deps)({ id: 'APP-010' })
    expect(non).toMatchObject({ ok: true, valeur: { revue: { statut: 'a_noter', aRevoir: false } } })
  })

  it('date de revue implicite figée à la première écriture : ancienne modifieLe, si l\'application est notée et sans revue', async () => {
    const m = monde()
    await m.poser(objets.application({ santeTechnique: 2 }), objets.application({ id: 'APP-010' }))
    aujourdhui(m)
    await renseignerCriteres(m.deps)({ id: APP, criteres: { dette: 'forte' } })
    await renseignerCriteres(m.deps)({ id: 'APP-010', criteres: { dette: 'forte' } })
    expect(await lireApp(m)).toMatchObject({ modifieLe: '2026-12-06', revueNotationLe: '2026-11-28' })
    expect(await lireApp(m, 'APP-010')).toMatchObject({ revueNotationLe: null })
    // Une écriture suivante ne la déplace plus.
    m.horloge.avancer(86_400)
    await renseignerCriteres(m.deps)({ id: APP, criteres: { dette: 'faible' } })
    expect(await lireApp(m)).toMatchObject({ modifieLe: '2026-12-07', revueNotationLe: '2026-11-28' })
    expect(await lireNotationApplication(m.deps)({ id: APP })).toMatchObject({ ok: true, valeur: { revue: { revueLe: '2026-11-28', revueImplicite: false, prochaineRevue: '2027-11-28' } } })
  })

  it('retenirNotes qui ne fait qu\'effacer un axe ne vaut pas revue', async () => {
    const m = monde()
    await m.poser(objets.application({ santeTechnique: 3, adequationFonctionnelle: 3, revueNotationLe: '2026-01-10' }))
    expect((await retenirNotes(m.deps)({ id: APP, sante: null })).ok).toBe(true)
    expect(await lireApp(m)).toMatchObject({ santeTechnique: null, revueNotationLe: '2026-01-10' })
  })

  it('marquerNotationRevue : refuse une application non notée et hors rôle', async () => {
    const m = monde()
    await m.poser(objets.application())
    expect(await marquerNotationRevue(m.deps)({ id: APP })).toMatchObject({ ok: false, erreur: { detail: 'application_non_notee' } })
    expect(await marquerNotationRevue({ ...m.deps, identite: IdentiteMemoire.avecRoles('l', 'lecteur') })({ id: APP })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('UX-E10 : seuils de la notation', () => {
  it('lecture : défauts sans paramétrage ; modification partielle tracée ; validation', async () => {
    const m = monde()
    const seuilsNotation = new ParametrageNotationMemoire()
    const deps = { ...m.deps, seuilsNotation }
    expect(await lireSeuilsNotation(m.deps)()).toMatchObject({ ok: true, valeur: { source: 'defaut', seuils: { delaiRevueMois: 12 } } })
    const r = await modifierSeuilsNotation(deps)({ seuils: { delaiRevueMois: 6, prioriteRefonte: { utilisateursHaute: 2000 } }, motif: 'Revue semestrielle décidée en comité' })
    expect(r).toMatchObject({ ok: true, valeur: { source: 'fichier', seuils: { delaiRevueMois: 6, horizonFinSupportMois: 6, prioriteRefonte: { adequationMax: 3, utilisateursHaute: 2000, utilisateursMoyenne: 300 } } } })
    expect((await lireSeuilsNotation(deps)()).ok && (await seuilsNotation.lire()).modifications[0]).toMatchObject({ par: 'a.durand', motif: 'Revue semestrielle décidée en comité', le: '2026-11-29T10:00:00.000Z' })
    expect(await modifierSeuilsNotation(deps)({ seuils: { prioriteRefonte: { utilisateursMoyenne: 5000 } } })).toMatchObject({ ok: false, erreur: { chemin: 'seuils.prioriteRefonte.utilisateursMoyenne', detail: 'seuils_incoherents' } })
    expect(await modifierSeuilsNotation(deps)({ seuils: { delaiRevueMois: 'douze' } })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await modifierSeuilsNotation(m.deps)({ seuils: {} })).toMatchObject({ ok: false, erreur: { detail: 'seuils_non_modifiables' } })
    expect(await modifierSeuilsNotation({ ...deps, identite: IdentiteMemoire.avecRoles('d', 'decideur') })({ seuils: {} })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('fichier de paramétrage invalide : modification refusée en Result (yaml_invalide)', async () => {
    const m = monde()
    const seuilsNotation = new ParametrageNotationMemoire()
    seuilsNotation.rendreInvalide()
    expect(await modifierSeuilsNotation({ ...m.deps, seuilsNotation })({ seuils: { delaiRevueMois: 6 } })).toEqual({ ok: false, erreur: { code: 'validation', chemin: '', detail: 'yaml_invalide' } })
  })

  it('le délai de revue du paramétrage s\'applique à la lecture', async () => {
    const m = monde()
    await m.poser(objets.application({ santeTechnique: 3, revueNotationLe: '2026-04-01' }))
    const seuilsNotation = new ParametrageNotationMemoire()
    seuilsNotation.definir({ delaiRevueMois: 6 })
    const n = await lireNotationApplication({ ...m.deps, seuilsNotation })({ id: APP })
    expect(n).toMatchObject({ ok: true, valeur: { revue: { aRevoir: true, prochaineRevue: '2026-10-01' }, seuils: { delaiRevueMois: 6 } } })
  })
})
