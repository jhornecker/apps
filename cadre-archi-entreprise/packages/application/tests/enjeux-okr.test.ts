import type { ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { ajouterResultatCle, changerStatut, creerEnjeu, creerGap, gererLien, lireArbreEnjeux, modifierResultatCle, ParametrageEnjeuxMemoire, retirerResultatCle } from '../src/index.ts'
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
