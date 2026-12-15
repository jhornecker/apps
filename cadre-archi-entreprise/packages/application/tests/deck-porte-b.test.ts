import type { IniId, RevueIniId } from '@cadre/domaine'
import { avecAttenduManuel } from './revues-outils.ts'
import { describe, expect, it } from 'vitest'
import { AssistantFactice, chiffresInconnus, JournalIaMemoire, nombresAutorises, preparerDossierRevue, resoudreDeckPorteB, SortieDeckPorteB, type FaitsPorteB } from '../src/index.ts'
import { avecEquipes, monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const B = 'INI-001-E1' as RevueIniId

const recit = (surcharge: object = {}) => ({
  garde: null,
  enjeux: 'L\'initiative sert 1 enjeu opérationnel, sous 1 enjeu stratégique.',
  okr: 'Le résultat clé Actes en self-care est à 8 sur 12.',
  budget: 'Budget non lu.',
  porteurs: 'Le porteur IT renseigne les attendus.',
  trajectoire: { dependances: 'Aucune dépendance bloquante.', alertes: 'Aucune alerte de roadmap.' },
  decision: { issue: 'go_avec_reserves', titre: 'Franchir la porte B avec réserves', conditions: ['Clore l\'analyse sécurité'] },
  ...surcharge,
})
const sortie = (surcharge: object = {}, libres: unknown[] = []) => JSON.stringify({ recit: recit(surcharge), libres })
const libre = (surcharge: object = {}) => ({
  apres: 'decision', titre: 'Focus : le HLD n\'est que partiel', sousTitre: null,
  gauche: [{ type: 'citation', ref: 'attendu.note_comite.note' }, { type: 'faits', titre: 'Faits', lignes: [{ libelle: 'Séance du comité', ref: 'garde.seance' }, { libelle: 'Statut du HLD', ref: 'attendu.note_comite' }] }],
  droite: [{ type: 'texte', titre: null, contenu: 'Proposition : faire de la clôture du HLD une condition du go.' }],
  ...surcharge,
})

const avec = (assistant: AssistantFactice | undefined) => {
  const m = monde(['architecte'])
  const traces = new JournalIaMemoire()
  const deps = { ...avecAttenduManuel(avecEquipes(m, [{ code: 'portail', libelle: 'Équipe Portail', portefeuille: 'digital', personnes: 6 }])), assistant, traces }
  return { m, deps, traces }
}
const poser = (m: ReturnType<typeof monde>) =>
  m.poser(
    objets.enjeu({ id: 'ENJ-01', niveau: 'strategique', titre: 'Améliorer l\'expérience client' }),
    objets.enjeu({ id: 'ENJ-02', titre: 'Parcours en ligne', liens: [{ type: 'repond_a', cible: 'ENJ-01' }], resultatsCles: [{ id: 'KR-1', libelle: 'Actes en self-care', mode: 'saisi', unite: 'nombre', depart: 8, actuel: 8, cible: 12 }] }),
    objets.revue({ id: 'INS-01', typeInstance: 'comite_investissement', organe: null, date: '2027-01-14' }),
    objets.initiative({
      portefeuille: 'digital', equipe: 'portail', validation: 'avant_projet', complexite: 'complexe', porteur: 'p.martin',
      revues: [{ id: B, type: 'b', creeLe: '2026-11-20', creePar: 'a.durand', seance: 'INS-01', attendus: [{ code: 'note_comite', statut: 'partiel', note: 'v0.6' }] }], compteurRevues: 1,
      liens: [{ type: 'sert', cible: 'ENJ-02' }],
    }),
  )
const pieces = async (m: ReturnType<typeof monde>) => {
  const r = await m.depot.lire(INI as never)
  if (!r.ok) throw new Error('introuvable')
  return r.valeur.piecesJointes
}

describe('deck de la porte B (D2)', () => {
  it('récit et slide libre de l\'assistant : références remplacées par les valeurs du code, version jointe, trace tracée', async () => {
    const a = new AssistantFactice([sortie({}, [libre()])])
    const { m, deps, traces } = avec(a)
    await poser(m)
    const r = await preparerDossierRevue(deps)({ revue: B })
    expect(r).toMatchObject({ ok: true, valeur: { degrade: false, motif: null, textesRetires: [], version: 1, piece: { nom: 'dossier-porte-INI-001-b-v1.pptx' } } })
    expect(m.rendu.dossiersPorte).toHaveLength(0)
    const d = m.rendu.decksPorteB[0]
    expect(d).toMatchObject({ narrationParIa: true, recit: { decision: { issue: 'go_avec_reserves' } } })
    expect(d?.libres[0]).toMatchObject({
      apres: 'decision',
      gauche: [{ type: 'citation', texte: 'v0.6', origine: 'validation' }, { type: 'faits', lignes: [{ libelle: 'Séance du comité', valeur: '2027-01-14', origine: 'instance' }, { libelle: 'Statut du HLD', valeur: 'partiel' }] }],
    })
    expect(traces.traces[0]).toMatchObject({ usage: 'deck_porte_b', statut: 'ok' })
    const donnees = a.demandes[0]?.donnees ?? []
    expect(donnees.map((x) => x.nom)).toEqual(['consigne', 'faits', 'references'])
    expect(donnees.find((x) => x.nom === 'references')?.contenu).toContain('attendu.note_comite.note | note_comite | v0.6')
    expect(await pieces(m)).toHaveLength(1)
  })
  it('un nombre absent des faits remplace ce texte seul par « À compléter » ; le reste du récit est gardé et le résultat le dit', async () => {
    const { m, deps } = avec(new AssistantFactice([sortie({ budget: 'Le budget atteint 999 k€.', porteurs: 'Le porteur IT renseigne les attendus.' })]))
    await poser(m)
    const r = await preparerDossierRevue(deps)({ revue: B })
    expect(r).toMatchObject({ ok: true, valeur: { degrade: false, textesRetires: ['recit.budget'] } })
    expect(m.rendu.decksPorteB[0]?.recit).toMatchObject({ budget: 'À compléter.', porteurs: 'Le porteur IT renseigne les attendus.' })
  })
  it('référence inconnue, plafond dépassé, champ en trop, JSON illisible : le deck est refusé entier, mode dégradé (faits seuls, aucune slide libre)', async () => {
    const mauvaises = [
      sortie({}, [libre({ gauche: [{ type: 'citation', ref: 'attendu.inconnu.note' }] })]),
      sortie({}, [libre(), libre(), libre(), libre()]),
      JSON.stringify({ recit: recit(), libres: [], extra: 1 }),
      'pas du json',
    ]
    for (const brut of mauvaises) {
      const { m, deps } = avec(new AssistantFactice([brut]))
      await poser(m)
      const r = await preparerDossierRevue(deps)({ revue: B })
      expect(r).toMatchObject({ ok: true, valeur: { degrade: true, motif: 'sortie_invalide' } })
      expect(m.rendu.decksPorteB[0]).toMatchObject({ narrationParIa: false, recit: null, libres: [] })
      expect(await pieces(m)).toHaveLength(1)
    }
  })
  it('une référence inconnue est tracée au diagnostic sans aucun texte rédigé', async () => {
    const { m, deps } = avec(new AssistantFactice([sortie({}, [libre({ gauche: [{ type: 'citation', ref: 'attendu.inconnu.note' }] })])]))
    const lignes: Record<string, unknown>[] = []
    await poser(m)
    await preparerDossierRevue({ ...deps, diagnostic: (e) => void lignes.push(e) })({ revue: B })
    expect(lignes).toContainEqual({ evenement: 'assistant_sortie_refusee', usage: 'deck_porte_b', objet: INI, raison: 'ref_inconnue', ref: 'attendu.inconnu.note' })
    expect(JSON.stringify(lignes)).not.toContain('HLD')
  })
  it('sans assistant, indisponible ou quota : mode dégradé, le deck existe', async () => {
    const cas: [AssistantFactice | undefined, string][] = [
      [undefined, 'assistant_absent'], [new AssistantFactice([], false), 'assistant_absent'],
      [new AssistantFactice([{ code: 'assistant_indisponible' }]), 'assistant_indisponible'], [new AssistantFactice([{ code: 'quota_atteint' }]), 'assistant_indisponible'],
    ]
    for (const [assistant, motif] of cas) {
      const { m, deps } = avec(assistant)
      await poser(m)
      expect(await preparerDossierRevue(deps)({ revue: B })).toMatchObject({ ok: true, valeur: { degrade: true, motif } })
      expect(m.rendu.decksPorteB[0]).toMatchObject({ narrationParIa: false, recit: null })
    }
  })
  it('rendu en échec : rien n\'est joint', async () => {
    const { m, deps } = avec(new AssistantFactice([sortie()]))
    await poser(m)
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await preparerDossierRevue(deps)({ revue: B })).toMatchObject({ ok: false, erreur: { code: 'rendu_indisponible' } })
    expect(await pieces(m)).toHaveLength(0)
  })
})

describe('résolution des références et contrôle des chiffres (pures)', () => {
  const faits = (): FaitsPorteB => ({
    garde: { initiative: { id: 'INI-014', titre: 'Portail', validation: 'avant_projet', complexite: null }, portefeuille: null, porte: { code: 'b', libelle: 'Lancement', etat: 'prevue', issue: null, prevue: '2027-01-14', instance: 'comite_dsi' }, score: { fournis: 5, total: 6, pourcent: 83 }, photographie: { date: '2026-12-10', version: 1 } },
    enjeux: { statut: 'inaccessible' }, okr: { statut: 'inaccessible' },
    budget: { statut: 'ok', donnees: { exercice: 'EXE-2027', maturite: 'macro', coutTotalAlloue: 140_000, trimestres: [{ ref: 'budget.2027-T1', trimestre: '2027-T1', build: 45_000, run: 0, total: 45_000 }], enveloppePortefeuille: 420_000, situation: null, equipes: null } },
    porteurs: { statut: 'inaccessible' }, trajectoire: { statut: 'inaccessible' }, decision: { attendus: [], alertes: [] },
  })
  const base = (libres: unknown[]) => SortieDeckPorteB.parse(JSON.parse(sortie({ enjeux: 'Texte.', okr: 'Texte.' }, libres)))
  it('les nombres autorisés viennent des faits : valeurs, k€, dates, comptes ; tout autre est inconnu', () => {
    const autorises = nombresAutorises(faits())
    expect(chiffresInconnus('83 % des attendus, 140 k€, séance le 14 janvier 2027, 420 k€ d\'enveloppe', autorises)).toEqual([])
    expect(chiffresInconnus('Un écart de 40 k€', autorises)).toEqual(['40'])
    expect(chiffresInconnus('4,5 puis 77,0', autorises)).toEqual(['4.5', '77'])
  })
  it('le disponible et le signal des équipes du portefeuille rendent citables les chiffres de la slide Budget validée', () => {
    const f = faits()
    const avecSituation: FaitsPorteB = { ...f, budget: { statut: 'ok', donnees: { ...(f.budget.statut === 'ok' ? f.budget.donnees : ({} as never)), situation: { enveloppe: 420_000, arbitre: 380_000, consomme: 210_000, dontInitiative: 140_000, disponible: 40_000, voyant: 'proche_plafond' }, equipes: { trimestre: '2027-T1', coutAnnuel: 380_000, capaciteAnnuelle: 420_000, ecartAnnuel: 40_000, statut: 'disponible' } } } }
    expect(chiffresInconnus('Un écart de 40 k€ ; 380 k€ arbitrés, 210 k€ consommés', nombresAutorises(avecSituation))).toEqual([])
  })
  it('un graphique n\'accepte que des valeurs numériques, une citation que du texte', () => {
    const f = faits()
    expect(resoudreDeckPorteB(base([libre({ gauche: [{ type: 'graphique', forme: 'barres', refs: ['budget.2027-T1', 'budget.total'] }], droite: [] })]), f)).toMatchObject({ ok: true, valeur: { libres: [{ gauche: [{ type: 'graphique', points: [{ valeur: 45 }, { valeur: 140 }] }] }] } })
    expect(resoudreDeckPorteB(base([libre({ gauche: [{ type: 'graphique', forme: 'barres', refs: ['garde.seance'] }] })]), f)).toMatchObject({ ok: false, erreur: { code: 'ref_incompatible', ref: 'garde.seance' } })
    expect(resoudreDeckPorteB(base([libre({ gauche: [{ type: 'citation', ref: 'budget.total' }] })]), f)).toMatchObject({ ok: false, erreur: { code: 'ref_incompatible' } })
  })
  it('une slide au titre contenant un nombre inconnu est retirée, une puce fautive aussi ; une slide vide est comptée', () => {
    const f = faits()
    const r = resoudreDeckPorteB(base([
      libre({ titre: 'Écart de 77 k€', gauche: [{ type: 'texte', titre: null, contenu: 'Texte' }] }),
      libre({ gauche: [{ type: 'puces', titre: null, puces: ['Séance le 14 janvier', 'Écart de 77 k€'] }], droite: [] }),
      libre({ gauche: [{ type: 'texte', titre: null, contenu: 'Écart de 77 k€' }], droite: [] }),
    ]), f)
    expect(r).toMatchObject({ ok: true, valeur: { libres: [{ gauche: [{ type: 'puces', puces: ['Séance le 14 janvier'] }] }], textesRetires: ['libres.0.titre', 'libres.1.gauche.0.1', 'libres.2.gauche.0', 'libres.2.vide'] } })
  })
})
