import { describe, expect, it } from 'vitest'
import {
  apercuSeuilsNotation, IdentiteMemoire, lireEcranSeuils, lireEcranTechnologies, lireEvaluation, lireOngletEvaluations, modifierSeuilsNotation,
} from '../src/index.ts'
import { mondeL5 } from './l5-fictif.ts'
import { objets } from './outils.ts'

// Requêtes des écrans du lot UX-E10-L5 (F10, F11, maquette 08), sur le monde fictif des maquettes. Aujourd'hui : 2026-12-06.

const lecteur = (m: Awaited<ReturnType<typeof mondeL5>>) => ({ ...m.deps, identite: IdentiteMemoire.avecRoles('l.lecteur', 'lecteur') })

describe('lireEcranTechnologies (F10)', () => {
  it('groupe le catalogue par catégorie, compte, regroupe les changements et annonce les gestes', async () => {
    const m = await mondeL5()
    const r = await lireEcranTechnologies(m.deps)({})
    if (!r.ok) throw new Error(JSON.stringify(r.erreur))
    const e = r.valeur
    expect(e.groupes.map((g) => g.categorie)).toEqual(['socle_execution', 'base_de_donnees', 'systeme', 'integration_plateforme', 'framework', 'progiciel', 'autre'])
    expect(e.compteurs.parPosition).toEqual({ invest: 3, strategic: 3, tolerate: 4, decommission: 3 })
    expect(e.changements.map((c) => `${c.titre} ${c.cycle}:${c.aRevoir.map((a) => a.id).join(',')}`)).toEqual(['Node.js 22:APP-002', 'Windows Server 2016:', 'PostgreSQL 17:'])
    expect(e.nouvellesVersions).toEqual([{ technologie: 'TEC-002', titre: 'PostgreSQL', cycle: '18' }])
    expect(e.manuelles.map((x) => `${x.titre}:${x.cycle ?? '-'}:${x.etat}:${x.produitPropose ?? '-'}`)).toEqual([
      'GED documentaire:7:saisie:ged-documentaire', 'Kafka:3:sans_calendrier:kafka', 'Kubernetes managé:-:a_saisir:kubernetes-manage', 'Progiciel ERP:6:saisie:progiciel-erp', 'Vue:3:sans_calendrier:-',
    ])
    expect(e.gestes).toEqual({ creer: { permis: true, raison: null }, modifier: { permis: true, raison: null }, synchroniser: { permis: true, raison: null }, rattacher: { permis: true, raison: null } })
  })

  it('filtre (catégorie, position, fin, recherche) et trie dans chaque groupe', async () => {
    const m = await mondeL5()
    const parFin = await lireEcranTechnologies(m.deps)({ fin: 'hors_support' })
    expect(parFin.ok && parFin.valeur.groupes.flatMap((g) => g.lignes.map((l) => `${l.titre} ${l.cycle ?? ''}`))).toEqual(['Java 8', 'Node.js 20', 'Ancien socle 1'])
    const nonPos = await lireEcranTechnologies(m.deps)({ position: 'aucune', q: 'redis' })
    expect(nonPos.ok && nonPos.valeur.lignesFiltrees).toBe(1)
    // `classee` : seulement les lignes qui ont une position ; ensemble avec `aucune`, les deux se complètent.
    const toutes = await lireEcranTechnologies(m.deps)({})
    const classees = await lireEcranTechnologies(m.deps)({ position: 'classee' })
    const sans = await lireEcranTechnologies(m.deps)({ position: 'aucune' })
    if (!toutes.ok || !classees.ok || !sans.ok) throw new Error('refus')
    expect(classees.valeur.filtres.position).toBe('classee')
    expect(classees.valeur.groupes.flatMap((g) => g.lignes).every((l) => l.position !== null)).toBe(true)
    expect(classees.valeur.lignesFiltrees + sans.valeur.lignesFiltrees).toBe(toutes.valeur.lignesFiltrees)
    expect(classees.valeur.lignesFiltrees).toBeGreaterThan(0)
    expect(toutes.valeur.compteurs.classees).toBeGreaterThan(0)
    expect(toutes.valeur.compteurs.classees).toBeLessThanOrEqual(toutes.valeur.compteurs.technologies)
    // Les technologies affichées sous `classee` sont exactement celles que la case compte.
    const technologiesDe = (e: Awaited<ReturnType<ReturnType<typeof lireEcranTechnologies>>>) => (e.ok ? new Set(e.valeur.groupes.flatMap((g) => g.lignes.map((l) => l.technologie))).size : -1)
    expect(technologiesDe(classees)).toBe(toutes.valeur.compteurs.classees)
    // Une technologie retirée qui garde une version positionnée n'est ni comptée ni listée sous `classee` (elle reste dans la liste complète).
    await m.poser(objets.technologie({ id: 'TEC-099', titre: 'Ancien bus', statut: 'retiree', produitEndoflife: null, categorie: 'autre', versions: [{ cycle: '2', finSecurite: '2024-01-31', source: 'manuelle', motif: 'Fin annoncée', position: 'decommission' }] }))
    const avecRetiree = await lireEcranTechnologies(m.deps)({ position: 'classee' })
    expect(avecRetiree.ok && avecRetiree.valeur.compteurs.classees).toBe(toutes.valeur.compteurs.classees)
    expect(technologiesDe(avecRetiree)).toBe(toutes.valeur.compteurs.classees)
    const tout = await lireEcranTechnologies(m.deps)({ q: 'ancien bus' })
    expect(tout.ok && tout.valeur.lignesFiltrees).toBe(1)
    const trie = await lireEcranTechnologies(m.deps)({ categorie: 'socle_execution', tri: 'fin', sens: 'desc' })
    expect(trie.ok && trie.valeur.groupes[0]?.lignes.map((l) => `${l.titre} ${l.cycle ?? ''}`)).toEqual(['Java 21', 'Node.js 24', 'Java 11', 'Node.js 22', 'Java 8', 'Node.js 20'])
    expect(trie.ok && trie.valeur.tri).toEqual({ cle: 'fin', sens: 'desc' })
    // Un filtre inconnu est ignoré, jamais une erreur.
    const inconnu = await lireEcranTechnologies(m.deps)({ categorie: 'mainframe', tri: 'couleur' })
    expect(inconnu.ok && [inconnu.valeur.filtres.categorie, inconnu.valeur.tri]).toEqual([null, null])
  })

  it('hors architecte : lecture seule ; synchronisation désactivée : geste refusé avec sa raison', async () => {
    const m = await mondeL5()
    const l = await lireEcranTechnologies(lecteur(m))({})
    expect(l.ok && l.valeur.gestes.modifier).toEqual({ permis: false, raison: 'role' })
    await modifierSeuilsNotation(m.deps)({ seuils: { synchronisationAuto: false } })
    const d = await lireEcranTechnologies(m.deps)({})
    expect(d.ok && d.valeur.gestes.synchroniser).toEqual({ permis: false, raison: 'desactivee' })
    expect(d.ok && d.valeur.synchronisation.etat).toBe('inactif')
  })
})

describe('lireEvaluation : gestes et créations (F11)', () => {
  it('graphe à trancher : validation refusée tant qu\'une contradiction est ouverte', async () => {
    const m = await mondeL5()
    const r = await lireEvaluation(m.deps)({ id: 'EVA-001' })
    if (!r.ok) throw new Error('lecture')
    expect(r.valeur.gestes.validerGraphe).toEqual({ permis: false, raison: 'contradictions' })
    expect(r.valeur.gestes.modifierGraphe).toEqual({ permis: true, raison: null })
    expect(r.valeur.gestes.verdicts).toEqual({ permis: false, raison: 'graphe_non_valide' })
    expect(r.valeur.gestes.assistant).toEqual({ permis: false, raison: 'assistant_inactif' })
    expect(r.valeur.gestes.propositions).toEqual({ permis: false, raison: 'graphe_non_valide' })
    // Aperçus : chaque lien porte le mode de son échange ; C1 projette les conteneurs sur le système étudié.
    const c2 = r.valeur.schemas.c2?.liens.map((l, i) => `${l.de}>${l.vers}:${r.valeur.traits.c2?.[i]?.mode ?? '-'}`)
    expect(c2).toContain('api>bus:evenement')
    expect(r.valeur.traits.c1?.length).toBe(r.valeur.schemas.c1?.liens.length)
  })

  it('graphe validé : NC à créer, questions, prochaine séance ; règle par règle « Créer la NC »', async () => {
    const m = await mondeL5()
    const r = await lireEvaluation(m.deps)({ id: 'EVA-002' })
    if (!r.ok) throw new Error('lecture')
    expect(r.valeur.creations).toEqual({ nc: 2, questions: 3, points: 6, prochaineSeance: { id: 'REV-2026-12', titre: 'Design authority du 17/12/2026', date: '2026-12-17' } })
    const regles = r.valeur.familles.flatMap((f) => f.regles)
    // REG-DON-01 a déjà sa NC ; REG-SEC-01 s'appuie sur e5, échange laissé en question : indéterminée.
    expect(regles.filter((x) => x.ncACreer).map((x) => x.id)).toEqual(['REG-INT-01', 'REG-INT-03'])
    expect(regles.find((x) => x.id === 'REG-SEC-01')?.effectif).toBe('a_confirmer')
    const i = r.valeur.schemas.c2?.liens.findIndex((l) => l.libelle === 'Créer la commande') ?? -1
    expect(r.valeur.traits.c2?.[i]).toEqual({ mode: 'api_synchrone', enQuestion: true })
    expect(r.valeur.gestes.modifierGraphe).toEqual({ permis: false, raison: 'graphe_valide' })
    expect(r.valeur.gestes.creerNc?.permis).toBe(true)
    expect(r.valeur.gestes.noterArchitecture).toEqual({ permis: true, raison: null })
    expect(r.valeur.architecture?.application).toBe('APP-002')
    expect(r.valeur.sources.nombre).toBe(r.valeur.sources.citees.length + 1)
    // Sans l'extension Architecture : aucun geste ni compteur de NC (M1, aucune trace à l'écran).
    const sansArchi = await lireEvaluation({ ...m.deps, extensions: [] })({ id: 'EVA-002' })
    expect(sansArchi.ok && sansArchi.valeur.gestes.creerNc).toBeNull()
    expect(sansArchi.ok && sansArchi.valeur.creations.nc).toBeNull()
    const l = await lireEvaluation(lecteur(m))({ id: 'EVA-002' })
    expect(l.ok && l.valeur.gestes.validerEvaluation).toEqual({ permis: false, raison: 'role' })
    expect(l.ok && l.valeur.gestes.noterArchitecture).toEqual({ permis: false, raison: 'role' })
  })
})

describe('lireOngletEvaluations (F11, RG-VEV-01)', () => {
  it('liste datée (auteur, compteurs) et geste « Nouvelle évaluation » selon le rôle', async () => {
    const m = await mondeL5()
    const r = await lireOngletEvaluations(m.deps)({ id: 'APP-002' })
    expect(r.ok && r.valeur.evaluations.map((e) => `${e.id}:${e.etape}:${e.creePar}:${e.note ?? '-'}`)).toEqual(['EVA-001:graphe:a.durand:-', 'EVA-002:verdicts:a.durand:-'])
    expect(r.ok && r.valeur.gestes.lancer.permis).toBe(true)
    const l = await lireOngletEvaluations(lecteur(m))({ id: 'APP-002' })
    expect(l.ok && l.valeur.gestes.lancer).toEqual({ permis: false, raison: 'role' })
    expect(await lireOngletEvaluations(m.deps)({ id: 'APP-404' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('écran des seuils (maquette 08)', () => {
  it('seuils, défauts, historique lisible (ancienne → nouvelle valeur), droits', async () => {
    const m = await mondeL5()
    const r = await lireEcranSeuils(m.deps)()
    if (!r.ok) throw new Error('lecture')
    expect(r.valeur.seuils.delaiRevueMois).toBe(12)
    expect(r.valeur.historique.map((h) => h.changements)).toEqual([[{ cle: 'delaiRevueMois', avant: 18, apres: 12 }], [{ cle: 'delaiRevueMois', avant: 12, apres: 18 }]])
    expect(r.valeur.modifier.permis).toBe(true)
    expect(r.valeur.synchronisation).toEqual({ verrouille: false, derniere: '2026-12-06T06:00:00.000Z' })
    const l = await lireEcranSeuils(lecteur(m))()
    expect(l.ok && l.valeur.modifier).toEqual({ permis: false, raison: 'role' })
  })

  it('aperçu : effet des seuils saisis sur le parc, refus d\'une saisie incohérente', async () => {
    const m = await mondeL5()
    const r = await apercuSeuilsNotation(m.deps)({ utilisateursHaute: '2000', delaiRevueMois: '6', horizonFinSupportMois: '12' })
    if (!r.ok) throw new Error('lecture')
    // A8 : la priorité suit la criticité ; les seuils d'utilisateurs saisis ne la changent plus, seules les revues bougent.
    expect(r.valeur.actuel).toMatchObject({ haute: 3, moyenne: 1, basse: 0 })
    expect(r.valeur.apercu).toMatchObject({ haute: 3, moyenne: 1 })
    expect((r.valeur.apercu?.aRevoir ?? 0) >= r.valeur.actuel.aRevoir).toBe(true)
    expect(r.valeur.ecart?.aRevoir).toBe((r.valeur.apercu?.aRevoir ?? 0) - r.valeur.actuel.aRevoir)
    expect((r.valeur.apercu?.finProche ?? 0) >= r.valeur.actuel.finProche).toBe(true)
    const ko = await apercuSeuilsNotation(m.deps)({ utilisateursMoyenne: '5000' })
    expect(ko.ok && [ko.valeur.apercu, ko.valeur.erreur?.detail]).toEqual([null, 'seuils_incoherents'])
    const texte = await apercuSeuilsNotation(m.deps)({ delaiRevueMois: 'douze' })
    expect(texte.ok && texte.valeur.erreur?.detail).toBe('valeur_invalide')
  })
})
