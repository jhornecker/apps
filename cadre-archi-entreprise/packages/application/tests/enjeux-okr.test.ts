import type { ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  ajouterResultatCle, changerStatut, creerEnjeu, creerGap, fusionnerObjetImporte, gererLien, importerDocuments, LecteurClasseurMemoire, lireArbreEnjeux, modifierObjet, modifierResultatCle,
  ParametrageEnjeuxMemoire, retirerResultatCle, validerObjetImporte,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

const avec2 = (m: ReturnType<typeof monde>) => ({ ...m.deps, parametrageEnjeux: new ParametrageEnjeuxMemoire({ maxStrategiques: 2 }) })
const stratege = (m: ReturnType<typeof monde>, titre = 'Fiabiliser le SI') => creerEnjeu(avec2(m))({ titre, niveau: 'strategique', horizon: 2028 })
const KR = { libelle: 'Précision du stock', mode: 'saisi' as const, unite: 'pourcentage' as const, depart: 85, actuel: 91, cible: 97 }

describe('enjeux stratégiques', () => {
  it('RG-ENJ-05 : un stratégique naît validé, d’origine SDSI', async () => {
    const m = monde()
    const r = await creerEnjeu(avec2(m))({ titre: 'S', niveau: 'strategique', origine: 'initiative' })
    expect(r.ok && r.valeur).toMatchObject({ id: 'ENJ-01', niveau: 'strategique', statut: 'valide', origine: 'sdsi' })
  })

  it('RG-ENJ-01 : refuse au-delà du plafond du client, un abandonné ne compte pas', async () => {
    const m = monde()
    await stratege(m, 'A'); await stratege(m, 'B')
    expect(await stratege(m, 'C')).toEqual({ ok: false, erreur: { code: 'maximum_strategiques_atteint', max: 2 } })
    expect((await changerStatut(m.deps)({ id: 'ENJ-02' as ObjetId, vers: 'abandonne' })).ok).toBe(true)
    expect((await stratege(m, 'C')).ok).toBe(true)
  })

  it('plafond par défaut de 4 sans paramétrage', async () => {
    const m = monde()
    for (let i = 0; i < 4; i++) expect((await creerEnjeu(m.deps)({ titre: `S${i}`, niveau: 'strategique' })).ok).toBe(true)
    expect(await creerEnjeu(m.deps)({ titre: 'x', niveau: 'strategique' })).toMatchObject({ ok: false, erreur: { code: 'maximum_strategiques_atteint', max: 4 } })
  })

  it('droits : seul l’architecte crée', async () => {
    const m = monde(['lecteur'])
    expect(await stratege(m)).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('rattachement (repond_a)', () => {
  it('crée un opérationnel sous un stratégique, refuse un autre opérationnel ou un inconnu', async () => {
    const m = monde()
    await stratege(m)
    const op = await creerEnjeu(m.deps)({ titre: 'O', strategique: 'ENJ-01' as never })
    expect(op.ok && op.valeur).toMatchObject({ niveau: 'operationnel', liens: [{ type: 'repond_a', cible: 'ENJ-01' }] })
    expect(await creerEnjeu(m.deps)({ titre: 'O2', strategique: 'ENJ-02' as never })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'repond_a_hors_strategique' } })
    expect(await creerEnjeu(m.deps)({ titre: 'O3', strategique: 'ENJ-77' as never })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('rattacher à un autre stratégique remplace le lien (un seul parent)', async () => {
    const m = monde()
    await stratege(m, 'A'); await stratege(m, 'B')
    await creerEnjeu(m.deps)({ titre: 'O', strategique: 'ENJ-01' as never })
    const r = await gererLien(m.deps)({ id: 'ENJ-03' as ObjetId, action: 'ajouter', lien: { type: 'repond_a', cible: 'ENJ-02' } } as never)
    expect(r.ok && r.valeur.liens).toEqual([{ type: 'repond_a', cible: 'ENJ-02' }])
  })

  it('RG-ENJ-03 : un gap ne sert pas un stratégique', async () => {
    const m = monde()
    await stratege(m)
    expect(await creerGap(m.deps)({ titre: 'g', priorite: 'haute', etatActuel: 'a', etatCible: 'b', enjeu: 'ENJ-01' as never })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'gap_sur_strategique' } })
  })

  it('RG-ENJ-06 : un stratégique avec opérationnels actifs ne s’abandonne pas', async () => {
    const m = monde()
    await stratege(m)
    await creerEnjeu(m.deps)({ titre: 'O', strategique: 'ENJ-01' as never })
    expect(await changerStatut(m.deps)({ id: 'ENJ-01' as ObjetId, vers: 'abandonne' })).toEqual({ ok: false, erreur: { code: 'strategique_avec_operationnels', id: 'ENJ-01', operationnels: ['ENJ-02'] } })
    await changerStatut(m.deps)({ id: 'ENJ-02' as ObjetId, vers: 'abandonne' })
    expect((await changerStatut(m.deps)({ id: 'ENJ-01' as ObjetId, vers: 'abandonne' })).ok).toBe(true)
  })
})

describe('résultats clés', () => {
  const scene = async () => {
    const m = monde()
    await m.poser(objets.enjeu({ id: 'ENJ-05' }))
    return m
  }

  it('ajoute, modifie (date de mise à jour) et retire', async () => {
    const m = await scene()
    const a = await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-05', ...KR })
    expect(a.ok && a.valeur.resultatsCles).toMatchObject([{ id: 'KR-1', libelle: 'Précision du stock', actuel: 91, misAJourLe: '2026-12-01' }].map((x) => ({ ...x, misAJourLe: expect.any(String) })))
    await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-05', libelle: 'Jalon', mode: 'jalon', cible: 4, actuel: 1 })
    const modif = await modifierResultatCle(m.deps)({ enjeu: 'ENJ-05', resultat: 'KR-1', actuel: 95 })
    expect(modif.ok && modif.valeur.resultatsCles[0]).toMatchObject({ actuel: 95, cible: 97, depart: 85 })
    const retire = await retirerResultatCle(m.deps)({ enjeu: 'ENJ-05', resultat: 'KR-1' })
    expect(retire.ok && retire.valeur.resultatsCles.map((r) => r.id)).toEqual(['KR-2'])
    const suite = await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-05', ...KR })
    expect(suite.ok && suite.valeur.resultatsCles.map((r) => r.id)).toEqual(['KR-2', 'KR-3'])
  })

  it('RG-ENJ-04 : refuse un sixième résultat, un stratégique, un mode calculé sans calcul', async () => {
    const m = await scene()
    for (let i = 0; i < 5; i++) await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-05', ...KR })
    expect(await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-05', ...KR })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    const s = monde()
    await stratege(s)
    expect(await ajouterResultatCle(s.deps)({ enjeu: 'ENJ-01', ...KR })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'resultat_sur_strategique' } })
    const c = await scene()
    expect(await ajouterResultatCle(c.deps)({ enjeu: 'ENJ-05', libelle: 'x', mode: 'calcule', cible: 80 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('droits : seul l’architecte écrit', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.enjeu({ id: 'ENJ-05' }))
    expect(await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-05', ...KR })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('arbreEnjeux', () => {
  it('range les enjeux, calcule codes, progression, gaps, alertes et le mode calculé', async () => {
    const m = monde()
    await m.poser(
      objets.application({ id: 'APP-001', tags: ['socle'] }), objets.application({ id: 'APP-002', titre: 'B' }), objets.application({ id: 'APP-003', titre: 'C', tags: ['socle'] }),
    )
    await stratege(m)
    await creerEnjeu(m.deps)({ titre: 'O1', strategique: 'ENJ-01' as never })
    await creerEnjeu(m.deps)({ titre: 'Libre' })
    await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', ...KR })
    await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', libelle: 'Socle', mode: 'calcule', unite: 'pourcentage', depart: 0, cible: 100, calcul: { code: 'part_applications_etiquette', etiquette: 'socle' } })
    await creerGap(m.deps)({ titre: 'g', priorite: 'haute', etatActuel: 'a', etatCible: 'b', enjeu: 'ENJ-02' as never, echeance: '2027-06-30' })
    const r = await lireArbreEnjeux(m.deps)()
    if (!r.ok) throw new Error('attendu')
    expect(r.valeur.maxStrategiques).toBe(4)
    const s1 = r.valeur.strategiques[0]
    expect(s1).toMatchObject({ code: 'S1', id: 'ENJ-01' })
    const o = s1?.operationnels[0]
    expect(o).toMatchObject({ code: 'O1.1', id: 'ENJ-02', nbGaps: 1, alertes: [] })
    expect(o?.resultatsCles[0]).toMatchObject({ code: 'KR-1', progression: 50 })
    expect(o?.resultatsCles[1]).toMatchObject({ mode: 'calcule', actuel: 67, progression: 67 })
    expect(r.valeur.nonRattaches).toMatchObject([{ id: 'ENJ-03', alertes: ['non_rattache', 'sans_resultat_cle', 'sans_gap'] }])
  })

  it('lecture ouverte à tout rôle reconnu', async () => {
    const m = monde(['lecteur'])
    expect((await lireArbreEnjeux(m.deps)()).ok).toBe(true)
  })
})

describe('relecture : règles complémentaires', () => {
  it('RG-ENJ-05 : le niveau ne se modifie pas après création (modifierObjet)', async () => {
    const m = monde()
    await stratege(m)
    const r = await modifierObjet(m.deps)({ id: 'ENJ-01' as ObjetId, champs: { niveau: 'operationnel' } })
    expect(r.ok).toBe(false)
    const lu = await m.depot.lire('ENJ-01' as ObjetId)
    expect(lu.ok && lu.valeur.type === 'enjeu' && lu.valeur.niveau).toBe('strategique')
  })

  it('RG-ENJ-02 et 03 par gererLien : un stratégique ne répond à rien et ne vise pas de capacité ; un gap existant ne passe pas sur un stratégique', async () => {
    const m = monde()
    await m.poser(objets.capacite({ id: 'CAP-001' }))
    await stratege(m, 'A'); await stratege(m, 'B')
    expect(await gererLien(m.deps)({ id: 'ENJ-01' as ObjetId, action: 'ajouter', lien: { type: 'repond_a', cible: 'ENJ-02' } } as never)).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'repond_a_hors_strategique' } })
    expect(await gererLien(m.deps)({ id: 'ENJ-01' as ObjetId, action: 'ajouter', lien: { type: 'vise', cible: 'CAP-001' } } as never)).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'capacite_sur_strategique' } })
    await creerEnjeu(m.deps)({ titre: 'O' })
    await creerGap(m.deps)({ titre: 'g', priorite: 'haute', etatActuel: 'a', etatCible: 'b', enjeu: 'ENJ-03' as never })
    expect(await gererLien(m.deps)({ id: 'G-01' as ObjetId, action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-01' } } as never)).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'gap_sur_strategique' } })
  })

  it('droits : un lecteur ne modifie ni ne retire un résultat clé, ne rattache pas', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.enjeu({ id: 'ENJ-05', resultatsCles: [{ id: 'KR-1', libelle: 'x', mode: 'saisi', cible: 3 }] }))
    expect(await modifierResultatCle(m.deps)({ enjeu: 'ENJ-05', resultat: 'KR-1', actuel: 2 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await retirerResultatCle(m.deps)({ enjeu: 'ENJ-05', resultat: 'KR-1' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await gererLien(m.deps)({ id: 'ENJ-05' as ObjetId, action: 'ajouter', lien: { type: 'repond_a', cible: 'ENJ-01' } } as never)).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('RG-ENJ-04 : une valeur calculée n’est jamais stockée, l’ID et la date ne viennent pas de l’appelant', async () => {
    const m = monde()
    await m.poser(objets.enjeu({ id: 'ENJ-05' }))
    expect(await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-05', libelle: 'x', mode: 'calcule', actuel: 40, cible: 80, calcul: { code: 'part_applications_hors_support', critiques: false } })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-05', ...KR, id: 'KR-9', misAJourLe: '2020-01-01' } as never)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-05', ...KR, actuel: Number.NaN })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('RG-ENJ-08 et 09 : opérationnels d’un stratégique abandonné non rattachés, résultat sans valeur signalé, codes suivis', async () => {
    const m = monde()
    await stratege(m, 'A'); await stratege(m, 'B')
    await creerEnjeu(m.deps)({ titre: 'O', strategique: 'ENJ-02' as never })
    await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-03', libelle: 'À fixer', mode: 'saisi', cible: 10 })
    const r = await lireArbreEnjeux(m.deps)()
    if (!r.ok) throw new Error('attendu')
    expect(r.valeur.strategiques.map((s) => s.code)).toEqual(['S1', 'S2'])
    expect(r.valeur.strategiques[1]?.operationnels[0]).toMatchObject({ code: 'O2.1', alertes: ['resultat_sans_valeur', 'sans_gap'] })
    expect(r.valeur.strategiques[1]?.operationnels[0]?.resultatsCles[0]).toMatchObject({ progression: null })
    await changerStatut(m.deps)({ id: 'ENJ-01' as ObjetId, vers: 'abandonne' })
    const apres = await lireArbreEnjeux(m.deps)()
    expect(apres.ok && apres.valeur.strategiques.map((s) => [s.code, s.id])).toEqual([['S1', 'ENJ-02']])
  })

  it('calculs par Cadre : hors support et conformité, en lecture seule (rien n’est écrit)', async () => {
    const m = monde()
    await m.poser(
      objets.application({ id: 'APP-001', criticite: 'haute', finSupport: 2020 }),
      objets.application({ id: 'APP-002', titre: 'B', criticite: 'haute', finSupport: 2099 }),
      objets.application({ id: 'APP-003', titre: 'C', criticite: 'basse', finSupport: 2020 }),
      objets.enjeu({ id: 'ENJ-05', resultatsCles: [
        { id: 'KR-1', libelle: 'Hors support critiques', mode: 'calcule', unite: 'pourcentage', depart: 100, cible: 0, calcul: { code: 'part_applications_hors_support', critiques: true } },
        { id: 'KR-2', libelle: 'Conformes', mode: 'calcule', unite: 'pourcentage', cible: 100, calcul: { code: 'part_applications_conformes', regle: 'REG-SEC-01' } },
      ] }),
    )
    const avant = await m.depot.lire('ENJ-05' as ObjetId)
    const r = await lireArbreEnjeux(m.deps)()
    if (!r.ok) throw new Error('attendu')
    const [hs, conf] = r.valeur.nonRattaches[0]?.resultatsCles ?? []
    expect(hs).toMatchObject({ actuel: 50, progression: 50, unite: 'pourcentage' })
    expect(conf).toMatchObject({ actuel: null, progression: null })
    expect(await m.depot.lire('ENJ-05' as ObjetId)).toEqual(avant)
  })
})

describe('relecture : import xlsx', () => {
  const ENJEUX = ['id', 'titre', 'origine', 'niveau']
  const feuille = (...donnees: (string | null)[][]) => ({ nom: 'enjeux', lignes: [ENJEUX, ENJEUX.map(() => 'libellé'), ...donnees] })
  const deposer = async (m: ReturnType<typeof monde>, ...donnees: (string | null)[][]) => {
    const r = await importerDocuments(m.deps)({ nom: 'enjeux.xlsx', contenu: LecteurClasseurMemoire.octetsDe({ feuilles: [feuille(...donnees)] }) })
    if (!r.ok) throw new Error(JSON.stringify(r.erreur))
    return r.valeur
  }

  it('RG-ENJ-01 : l’import ne dépasse pas le plafond des stratégiques', async () => {
    const m = monde()
    const deps = avec2(m)
    await stratege(m, 'A'); await stratege(m, 'B')
    const lot = await deposer(m, ['ENJ-09', 'C', 'sdsi', 'strategique'])
    expect(await validerObjetImporte(deps)({ lot: lot.id, cle: 'enjeux:3' })).toMatchObject({ ok: false, erreur: { code: 'maximum_strategiques_atteint', max: 2 } })
    expect((await m.depot.lire('ENJ-09' as ObjetId)).ok).toBe(false)
  })

  it('RG-ENJ-05 : la fusion ne change pas le niveau d’un enjeu existant', async () => {
    const m = monde()
    await m.poser(objets.enjeu({ id: 'ENJ-05' }))
    const lot = await deposer(m, ['ENJ-05', 'Titre', 'sdsi', 'strategique'])
    expect(await fusionnerObjetImporte(m.deps)({ lot: lot.id, cle: 'enjeux:3', avec: 'ENJ-05' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'niveau_non_modifiable' } })
  })

  it('conformes à une règle : lit les verdicts de l\'application (UX-E19) ; moyennement conforme ne compte pas, N/A est écarté', async () => {
    const m = monde()
    const par = { par: 'a.durand', le: '2026-12-13' }
    const v = (niveau: string, extra: object = {}) => ({ regle: 'REG-SEC-01', niveau, ...extra, ...par })
    await m.poser(
      objets.application({ id: 'APP-001', conformite: { verdicts: [v('conforme')] } }),
      objets.application({ id: 'APP-002', titre: 'B', conformite: { verdicts: [v('moyennement_conforme')] } }),
      objets.application({ id: 'APP-003', titre: 'C', conformite: { verdicts: [v('non_conforme')] } }),
      objets.application({ id: 'APP-004', titre: 'D', conformite: { verdicts: [v('non_applicable', { raison: 'Sans objet' })] } }),
      objets.application({ id: 'APP-005', titre: 'E' }),
      objets.enjeu({ id: 'ENJ-05', resultatsCles: [
        { id: 'KR-1', libelle: 'Conformes', mode: 'calcule', unite: 'pourcentage', cible: 100, calcul: { code: 'part_applications_conformes', regle: 'REG-SEC-01' } },
      ] }),
    )
    const r = await lireArbreEnjeux(m.deps)()
    if (!r.ok) throw new Error('attendu')
    // 3 applications évaluées (le N/A et l'application sans verdict sont hors base), 1 conforme.
    expect(r.valeur.nonRattaches[0]?.resultatsCles[0]).toMatchObject({ actuel: 33 })
  })
})
