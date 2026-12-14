import { describe, expect, it } from 'vitest'
import { apercuAdequationFonctionnelle, apercuAdequationTechnique, lireAdequationFonctionnelle, lireAdequationTechnique, lireNotationApplication, lireNotationParc, lireSyntheseAdequation, noterAdequationFonctionnelle, noterAdequationTechnique } from '../src/index.ts'
import { mondeParc } from './parc-fictif.ts'
import { objets } from './outils.ts'

// UX-E19-F02 : lectures des onglets d'adéquation. Données fictives ; l'horloge de test vaut le 06/12/2026.

const REGLES = [
  objets.regle({ id: 'REG-INT-01', famille: 'integration', niveau: 'principe', titre: 'Échanges par API' }),
  objets.regle({ id: 'REG-INT-02', famille: 'integration', niveau: 'standard_technique', titre: 'Pas de fichier plat' }),
  objets.regle({ id: 'REG-DON-01', famille: 'donnees', niveau: 'standard_technique', titre: 'Référentiel client unique' }),
  objets.regle({ id: 'REG-SEC-09', famille: 'securite', niveau: 'principe', statut: 'retiree', titre: 'Règle retirée' }),
]
const GRAPHE = {
  elements: [
    { cle: 'util', type: 'acteur', nom: 'Distributeur' },
    { cle: 'web', type: 'conteneur', nom: 'Portail web' },
    { cle: 'api', type: 'conteneur', nom: 'API remises' },
  ],
  echanges: [{ cle: 'e1', de: 'util', vers: 'web', mode: 'utilisation', libelle: 'Consulte' }, { cle: 'e2', de: 'web', vers: 'api', mode: 'api_synchrone', libelle: 'Appelle' }],
}
const monde = async (roles?: Parameters<typeof mondeParc>[0]) => {
  const m = await mondeParc(roles)
  await m.poser(...REGLES)
  return m
}

describe('lectures de l\'adéquation', () => {
  it('avant toute saisie : avis à rédiger, aucune note, familles du référentiel sans verdict', async () => {
    const m = await monde()
    const s = await lireSyntheseAdequation(m.deps)({ id: 'APP-009' })
    expect(s).toMatchObject({ ok: true, valeur: { fonctionnelle: { avis: null }, technique: { avis: null }, gestes: { noterFonctionnelle: { permis: true } } } })
    const t = await lireAdequationTechnique(m.deps)({ id: 'APP-009' })
    expect(t).toMatchObject({ ok: true, valeur: { conformite: { note: null, etat: null, comptes: { nonNotees: 3 } }, graphe: { valide: false, schemas: { c1: null, c2: null } } } })
    if (t.ok) expect(t.valeur.conformite.familles.map((f) => f.famille)).toEqual(['donnees', 'integration'])
  })

  it('propositions de verdicts de l\'assistant : seules celles en attente sont lues, avec le niveau que prendrait le verdict retenu', async () => {
    const m = await monde()
    await m.poser(objets.application({
      id: 'APP-050',
      conformite: {
        propositionsVerdicts: {
          demandeeLe: '2026-12-05', demandeePar: 'a.durand', modele: 'm', versionPrompt: '1',
          propositions: [
            { regle: 'REG-INT-01', statut: 'conforme', explication: 'Appels par API.' },
            { regle: 'REG-INT-02', statut: 'ecart', gravite: 'majeure', explication: 'Fichier plat nocturne.' },
            { regle: 'REG-DON-01', statut: 'a_confirmer', question: 'Qui est le maître ?' },
          ],
        },
      },
    }))
    const t = await lireAdequationTechnique(m.deps)({ id: 'APP-050' })
    expect(t.ok).toBe(true)
    if (!t.ok) return
    expect(t.valeur.propositionsVerdicts).toMatchObject({ demandeeLe: '2026-12-05', enAttente: 3 })
    expect(t.valeur.propositionsVerdicts?.propositions.map((p) => [p.regle, p.niveau])).toEqual([['REG-INT-01', 'conforme'], ['REG-INT-02', 'non_conforme'], ['REG-DON-01', null]])
    // Sans demande à l'assistant : aucun bloc.
    const sans = await lireAdequationTechnique(m.deps)({ id: 'APP-002' })
    expect(sans).toMatchObject({ ok: true, valeur: { propositionsVerdicts: null, gestes: { propositions: { permis: true } } } })
  })

  it('après écriture : avis, date de l\'onglet, cascade et comptes ; la règle retirée qui porte un verdict reste visible', async () => {
    const m = await monde()
    await noterAdequationTechnique(m.deps)({
      id: 'APP-002', avis: 'Intégration solide.', verdicts: [{ regle: 'REG-INT-01', niveau: 'conforme' }, { regle: 'REG-INT-02', niveau: 'conforme' }, { regle: 'REG-DON-01', niveau: 'non_conforme' }],
      familles: [{ famille: 'donnees', niveau: 'moyennement_conforme', motif: 'Reprise prévue' }],
    })
    await noterAdequationFonctionnelle(m.deps)({ id: 'APP-002', avis: 'Besoin couvert.' })
    const t = await lireAdequationTechnique(m.deps)({ id: 'APP-002' })
    expect(t.ok).toBe(true)
    if (!t.ok) return
    expect(t.valeur.avis).toMatchObject({ texte: 'Intégration solide.', par: 'a.durand' })
    expect(t.valeur.revue.revueLe).toBe('2026-12-06')
    // Intégration 5, données forcée 3 → (5 + 3) / 2 = 4 ; le calcul sans forçage donnerait (5 + 1) / 2 = 3.
    expect(t.valeur.conformite).toMatchObject({ note: 4, etat: 'calculee', calculee: 4, comptes: { conforme: 2, nonConforme: 1, nonNotees: 0 } })
    const donnees = t.valeur.conformite.familles.find((f) => f.famille === 'donnees')
    expect(donnees).toMatchObject({ calcule: 'non_conforme', effectif: 'moyennement_conforme', etat: 'force', saisie: { motif: 'Reprise prévue' } })
    expect(donnees?.regles.map((r) => r.id)).toEqual(['REG-DON-01'])
    const s = await lireSyntheseAdequation(m.deps)({ id: 'APP-002' })
    expect(s).toMatchObject({ ok: true, valeur: { fonctionnelle: { avis: { texte: 'Besoin couvert.' }, revue: { revueLe: '2026-12-06' } }, technique: { avis: { texte: 'Intégration solide.' } } } })
    const f = await lireAdequationFonctionnelle(m.deps)({ id: 'APP-002' })
    expect(f).toMatchObject({ ok: true, valeur: { avis: { texte: 'Besoin couvert.' }, utilisateurs: 1400, gestes: { noter: { permis: true } } } })
  })

  it('la note proposée de la santé suit la cascade partout : fiche, notation de l\'application, parc', async () => {
    const m = await monde()
    await noterAdequationTechnique(m.deps)({ id: 'APP-002', avis: 'Écarts partout.', verdicts: [{ regle: 'REG-INT-01', niveau: 'non_conforme' }, { regle: 'REG-DON-01', niveau: 'non_conforme' }] })
    const t = await lireAdequationTechnique(m.deps)({ id: 'APP-002' })
    if (!t.ok) throw new Error('lecture refusée')
    expect(t.valeur.conformite.note).toBe(1)
    const n = await lireNotationApplication(m.deps)({ id: 'APP-002' })
    expect(n.ok && n.valeur.sante.proposition).toEqual(t.valeur.apercu.proposition)
    const parc = await lireNotationParc(m.deps)({})
    const ligne = parc.ok ? parc.valeur.lignes.find((l) => l.application === 'APP-002') : undefined
    expect(ligne?.sante.proposee).toBe(t.valeur.apercu.proposition.note)
  })

  it('le graphe de l\'application donne C1 et C2, les échanges en question et les contradictions ouvertes', async () => {
    const m = await monde()
    await m.poser(objets.application({
      id: 'APP-020', titre: 'Application avec schéma', conformite: { graphe: { ...GRAPHE, contradictions: [{ cle: 'c1', sujet: 'Mode d\'échange', porteSur: 'e2', versions: [{ source: 'a' }, { source: 'b' }] }] } },
    }))
    const t = await lireAdequationTechnique(m.deps)({ id: 'APP-020' })
    expect(t.ok).toBe(true)
    if (!t.ok) return
    expect(t.valeur.graphe).toMatchObject({ valide: false, contradictionsOuvertes: ['c1'], echangesEnQuestion: [] })
    expect(t.valeur.graphe.schemas.c1).not.toBeNull()
    expect(t.valeur.graphe.schemas.c2?.noeuds.map((n) => n.cle).toSorted()).toEqual(['api', 'util', 'web'])
    expect(t.valeur.graphe.traits.c2?.map((x) => x.mode)).toEqual(['utilisation', 'api_synchrone'])
  })

  it('relecture Opus : actives par famille, barème et table des notes servis, geste « Valider le schéma » servi', async () => {
    const m = await monde()
    await m.poser(objets.application({
      id: 'APP-020', titre: 'Application avec schéma', conformite: { graphe: { ...GRAPHE, contradictions: [{ cle: 'c1', sujet: 'Mode d\'échange', porteSur: 'e2', versions: [{ source: 'a' }, { source: 'b' }] }] } },
    }))
    const t = await lireAdequationTechnique(m.deps)({ id: 'APP-020' })
    if (!t.ok) throw new Error('lecture refusée')
    expect(t.valeur.conformite.familles.find((f) => f.famille === 'integration')?.actives).toBe(2)
    expect(t.valeur.conformite.bareme).toEqual({ conforme: 5, moyennement_conforme: 3, non_conforme: 1 })
    expect(t.valeur.conformite.niveauxDesNotes).toEqual(['non_conforme', 'non_conforme', 'moyennement_conforme', 'conforme', 'conforme'])
    expect(t.valeur.gestes.validerGraphe).toEqual({ permis: false, raison: 'contradictions' })
    const sans = await lireAdequationTechnique(m.deps)({ id: 'APP-002' })
    expect(sans.ok && sans.valeur.gestes.validerGraphe).toEqual({ permis: true, raison: null })
    const lecteur = await monde(['lecteur'])
    const l = await lireAdequationTechnique(lecteur.deps)({ id: 'APP-002' })
    expect(l.ok && l.valeur.gestes.validerGraphe).toEqual({ permis: false, raison: 'role' })
  })

  it('lisibles par tout rôle, gestes refusés sans le rôle ; objet inconnu et identifiant invalide refusés', async () => {
    const m = await monde(['lecteur'])
    expect(await lireSyntheseAdequation(m.deps)({ id: 'APP-002' })).toMatchObject({ ok: true, valeur: { gestes: { noterFonctionnelle: { permis: false, raison: 'role' } } } })
    expect(await lireAdequationTechnique(m.deps)({ id: 'APP-002' })).toMatchObject({ ok: true, valeur: { gestes: { noter: { permis: false, raison: 'role' } } } })
    expect(await lireAdequationFonctionnelle(m.deps)({ id: 'APP-999' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lireAdequationFonctionnelle(m.deps)({ id: 'x' })).toMatchObject({ ok: false, erreur: { chemin: 'id' } })
  })

  it('aperçu du brouillon : la cascade du serveur suit la saisie, rien n\'est écrit, mêmes refus que l\'enregistrement', async () => {
    const m = await monde()
    const avant = await lireAdequationTechnique(m.deps)({ id: 'APP-002' })
    const a = await apercuAdequationTechnique(m.deps)({
      id: 'APP-002', verdicts: [{ regle: 'REG-INT-01', niveau: 'conforme' }, { regle: 'REG-INT-02', niveau: 'conforme' }, { regle: 'REG-DON-01', niveau: 'non_conforme' }],
      familles: [{ famille: 'donnees', niveau: 'moyennement_conforme', motif: 'Reprise prévue' }],
    })
    expect(a.ok && a.valeur.conformite.note).toBe(4)
    expect(a.ok && a.valeur.conformite.comptes).toMatchObject({ conforme: 2, nonConforme: 1, nonNotees: 0 })
    expect(a.ok && a.valeur.avis).toBeNull()
    expect(await lireAdequationTechnique(m.deps)({ id: 'APP-002' })).toEqual(avant)
    expect(await apercuAdequationTechnique(m.deps)({ id: 'APP-002', verdicts: [{ regle: 'REG-XXX-99', niveau: 'conforme' }] })).toMatchObject({ ok: false, erreur: { detail: 'regle_inconnue' } })
    const f = await apercuAdequationFonctionnelle(m.deps)({ id: 'APP-002', criticite: 'basse', criteres: { completude: 'complete', satisfaction: 'bonne' } })
    expect(f.ok && f.valeur.application.criticite).toBe('basse')
    expect(f.ok && f.valeur.apercu.proposition.note).not.toBeNull()
    expect(await apercuAdequationFonctionnelle(m.deps)({ id: 'APP-002', criteres: { dette: 'forte' } as never })).toMatchObject({ ok: false, erreur: { detail: 'champ_non_modifiable' } })
  })
})
