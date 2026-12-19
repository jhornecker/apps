import { estActif, Objet, statutsDirects, type ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  ajouterResultatCle, apercuDepreciationEnjeu, changerStatut, creerEnjeu, deprecierEnjeu, deprecierResultatCle, gererLien, lireArbreEnjeux, lireFiche, lireFlashProfil,
  ParametrageEnjeuxMemoire, retablirEnjeu, retablirResultatCle, supprimerEnjeu,
} from '../src/index.ts'
import { enregistrer } from '../src/commandes/commun.ts'
import { monde, objets } from './outils.ts'

// UX-E42 (LLD docs/lld/depreciation.md) : déprécier un enjeu ou un résultat clé, jamais le supprimer ; suppression d'un enjeu rattaché à rien.

const avec2 = (m: ReturnType<typeof monde>) => ({ ...m.deps, parametrageEnjeux: new ParametrageEnjeuxMemoire({ maxStrategiques: 2 }) })
const KR = { libelle: 'Précision du stock', mode: 'saisi' as const, unite: 'pourcentage' as const, depart: 85, actuel: 91, cible: 97 }
const id = (x: string) => x as never

/** S1 (ENJ-01) > O1.1 (ENJ-02) avec deux résultats clés ; S2 (ENJ-03). */
const scene = async () => {
  const m = monde()
  await creerEnjeu(avec2(m))({ titre: 'Fiabiliser le SI', niveau: 'strategique', horizon: 2028 })
  await creerEnjeu(m.deps)({ titre: 'Stock fiable', strategique: id('ENJ-01') })
  await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', ...KR })
  await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', libelle: 'Plans testés', mode: 'saisi', cible: 6, actuel: 3 })
  await creerEnjeu(avec2(m))({ titre: 'Ouvrir le SI', niveau: 'strategique', horizon: 2028 })
  return m
}

describe('déprécier puis rétablir', () => {
  it('motif obligatoire, statut déprécié puis statut d’avant, trace dans l’historique, cascade sur les résultats clés puis retour', async () => {
    const m = await scene()
    expect(await deprecierEnjeu(m.deps)({ id: id('ENJ-02'), motif: '  ' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'motif_requis' } })
    await deprecierResultatCle(m.deps)({ enjeu: id('ENJ-02'), resultat: 'KR-2', motif: 'Mesure retirée' })
    const d = await deprecierEnjeu(m.deps)({ id: id('ENJ-02'), motif: 'Remplacé par un autre enjeu' })
    expect(d.ok && d.valeur).toMatchObject({ statut: 'deprecie', depreciation: { le: expect.any(String), par: 'a.durand', motif: 'Remplacé par un autre enjeu', cascade: null, avant: 'valide' } })
    expect(d.ok && d.valeur.resultatsCles.map((r) => r.depreciation?.cascade ?? null)).toEqual(['ENJ-02', null])
    expect(await deprecierEnjeu(m.deps)({ id: id('ENJ-02'), motif: 'x' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const r = await retablirEnjeu(m.deps)({ id: id('ENJ-02') })
    // Le KR emporté revient ; celui déprécié à part reste déprécié.
    expect(r.ok && [r.valeur.depreciation, r.valeur.resultatsCles.map((k) => k.depreciation === null)]).toEqual([null, [true, false]])
    const versions = await m.depot.versions('ENJ-02' as ObjetId)
    expect(versions.some((v) => v.note?.action === 'deprecierEnjeu' && v.note.motif === 'Remplacé par un autre enjeu')).toBe(true)
  })

  it('droits : seul l’architecte déprécie, rétablit, supprime', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.enjeu())
    expect(await deprecierEnjeu(m.deps)({ id: id('ENJ-02'), motif: 'x' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await supprimerEnjeu(m.deps)({ id: id('ENJ-02'), motif: 'x' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('liens vers un enjeu déprécié', () => {
  it('alerte calculée sur l’objet qui porte le lien (fiche et Flash de l’architecte), nouveau lien refusé', async () => {
    const m = await scene()
    await m.poser(objets.gap({ liens: [{ type: 'sert', cible: 'ENJ-02' }] }), objets.initiative({ id: 'INI-002' }))
    await deprecierEnjeu(m.deps)({ id: id('ENJ-02'), motif: 'Plus suivi' })
    const fiche = await lireFiche(m.deps)({ id: 'G-03' as ObjetId })
    expect(fiche.ok && fiche.valeur.alertesLiens).toEqual([{ lien: 'sert', cible: 'ENJ-02', titre: 'Stock fiable', code: null, depreciele: expect.any(String), motif: 'Plus suivi' }])
    const flash = await lireFlashProfil(m.deps)()
    const bloc = flash.ok ? flash.valeur.blocs.find((b) => b.code === 'liens_deprecies') : undefined
    expect(bloc?.type === 'liste' && bloc.lignes.map((l) => [l.id, l.indication])).toEqual([['G-03', 'Stock fiable']])
    expect(await gererLien(m.deps)({ id: 'INI-002' as ObjetId, action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-02' } } as never)).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'cible_depreciee' } })
    // Un objet clos ne porte pas d'alerte.
    const lecteur = monde(['lecteur'])
    await lecteur.poser(objets.enjeu({ statut: 'deprecie', depreciation: { le: '2026-12-01', par: 'a', motif: 'x', avant: 'valide' } }), objets.gap({ statut: 'abandonne', liens: [{ type: 'sert', cible: 'ENJ-02' }] }))
    const close = await lireFiche(lecteur.deps)({ id: 'G-03' as ObjetId })
    expect(close.ok && close.valeur.alertesLiens).toEqual([])
  })

  it('un résultat clé ne s’ajoute pas à un enjeu déprécié', async () => {
    const m = await scene()
    await deprecierEnjeu(m.deps)({ id: id('ENJ-02'), motif: 'x' })
    expect(await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', ...KR })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'parent_deprecie' } })
    expect(await retablirResultatCle(m.deps)({ enjeu: id('ENJ-02'), resultat: 'KR-1' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'parent_deprecie' } })
  })
})

describe('arbre et progression', () => {
  it('un résultat clé déprécié sort de la progression et des alertes, reste lisible ; un enjeu déprécié est listé à part', async () => {
    const m = await scene()
    await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', libelle: 'À fixer', mode: 'saisi', cible: 10 })
    const avant = await lireArbreEnjeux(m.deps)()
    expect(avant.ok && avant.valeur.strategiques[0]?.operationnels[0]?.alertes).toContain('resultat_sans_valeur')
    await deprecierResultatCle(m.deps)({ enjeu: id('ENJ-02'), resultat: 'KR-3', motif: 'Non mesurable' })
    const apres = await lireArbreEnjeux(m.deps)()
    if (!apres.ok) throw new Error('attendu')
    const o = apres.valeur.strategiques[0]?.operationnels[0]
    expect(o?.resultatsCles.map((k) => k.id)).toEqual(['KR-1', 'KR-2'])
    expect(o?.resultatsClesDeprecies.map((k) => [k.id, k.depreciation?.motif])).toEqual([['KR-3', 'Non mesurable']])
    expect(o?.alertes).not.toContain('resultat_sans_valeur')
    await deprecierEnjeu(m.deps)({ id: id('ENJ-03'), motif: 'Abandonné' })
    const fin = await lireArbreEnjeux(m.deps)()
    expect(fin.ok && [fin.valeur.strategiques.map((s) => s.id), fin.valeur.deprecies.map((e) => e.id)]).toEqual([['ENJ-01'], ['ENJ-03']])
  })

  it('max 5 résultats clés actifs : un déprécié libère une place, le rétablir est alors refusé', async () => {
    const m = await scene()
    for (let i = 0; i < 3; i++) await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', ...KR })
    await deprecierResultatCle(m.deps)({ enjeu: id('ENJ-02'), resultat: 'KR-1', motif: 'x' })
    expect((await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', ...KR })).ok).toBe(true)
    expect(await retablirResultatCle(m.deps)({ enjeu: id('ENJ-02'), resultat: 'KR-1' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'maximum_resultats_cles' } })
  })
})

describe('plafond des stratégiques', () => {
  it('déprécier libère une place, rétablir est refusé au plafond, le bandeau le dit', async () => {
    const m = await scene()
    const plein = await lireArbreEnjeux(avec2(m))()
    expect(plein.ok && plein.valeur.plafondAtteint).toBe(true)
    await deprecierEnjeu(avec2(m))({ id: id('ENJ-03'), motif: 'Fusionné' })
    expect((await creerEnjeu(avec2(m))({ titre: 'Nouveau', niveau: 'strategique' })).ok).toBe(true)
    expect(await retablirEnjeu(avec2(m))({ id: id('ENJ-03') })).toEqual({ ok: false, erreur: { code: 'maximum_strategiques_atteint', max: 2 } })
  })

  it('déprécier un stratégique demande un choix pour ses opérationnels : les déprécier aussi ou les rattacher', async () => {
    const m = await scene()
    expect(await deprecierEnjeu(m.deps)({ id: id('ENJ-01'), motif: 'x' })).toEqual({ ok: false, erreur: { code: 'choix_operationnels_requis', id: 'ENJ-01', operationnels: ['ENJ-02'] } })
    const apercu = await apercuDepreciationEnjeu(m.deps)({ id: 'ENJ-01' })
    expect(apercu.ok && [apercu.valeur.operationnels.map((o) => o.code), apercu.valeur.strategiquesCibles.map((s) => s.id), apercu.valeur.supprimable]).toEqual([['O1.1'], ['ENJ-03'], false])
    expect((await deprecierEnjeu(m.deps)({ id: id('ENJ-01'), motif: 'Recentrage', operationnels: { mode: 'rattacher', vers: id('ENJ-03') } })).ok).toBe(true)
    const o = await m.depot.lire('ENJ-02' as ObjetId)
    expect(o.ok && [o.valeur.liens, o.valeur.type === 'enjeu' && o.valeur.depreciation]).toEqual([[{ type: 'repond_a', cible: 'ENJ-03' }], null])
    // Déprécier aussi : cascade, puis rétablir le stratégique ramène l'opérationnel.
    const m2 = await scene()
    await deprecierEnjeu(m2.deps)({ id: id('ENJ-01'), motif: 'Recentrage', operationnels: { mode: 'deprecier' } })
    const o2 = await m2.depot.lire('ENJ-02' as ObjetId)
    expect(o2.ok && o2.valeur.type === 'enjeu' && o2.valeur.depreciation?.cascade).toBe('ENJ-01')
    expect(await retablirEnjeu(m2.deps)({ id: id('ENJ-02') })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'strategique_deprecie' } })
    expect((await retablirEnjeu(m2.deps)({ id: id('ENJ-01') })).ok).toBe(true)
    const o3 = await m2.depot.lire('ENJ-02' as ObjetId)
    expect(o3.ok && o3.valeur.type === 'enjeu' && o3.valeur.depreciation).toBeNull()
  })
})

describe('supprimer un enjeu rattaché à rien', () => {
  it('une feuille opérationnelle sans autre lien se supprime avec ses résultats clés ; l’arbre est protégé', async () => {
    const m = await scene()
    // Un stratégique avec un opérationnel, même déprécié, ne se supprime jamais.
    await deprecierEnjeu(m.deps)({ id: id('ENJ-02'), motif: 'x' })
    expect(await supprimerEnjeu(m.deps)({ id: id('ENJ-01'), motif: 'x' })).toEqual({ ok: false, erreur: { code: 'enjeu_rattache', id: 'ENJ-01', liens: [{ type: 'repond_a', id: 'ENJ-02' }] } })
    const fiche = await lireFiche(m.deps)({ id: 'ENJ-02' as ObjetId })
    expect(fiche.ok && fiche.valeur.gestesEnjeu).toEqual({ deprecier: false, retablir: true, supprimer: true })
    expect(await supprimerEnjeu(m.deps)({ id: id('ENJ-02'), motif: '' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'motif_requis' } })
    expect(await supprimerEnjeu(m.deps)({ id: id('ENJ-02'), motif: 'Créé par erreur' })).toEqual({ ok: true, valeur: { id: 'ENJ-02' } })
    expect((await m.depot.lire('ENJ-02' as ObjetId)).ok).toBe(false)
    // Plus rien sous lui : le stratégique peut partir.
    expect((await supprimerEnjeu(m.deps)({ id: id('ENJ-01'), motif: 'Doublon' })).ok).toBe(true)
  })

  it('un enjeu servi par un gap est refusé, avec les liens à défaire', async () => {
    const m = await scene()
    await m.poser(objets.gap({ liens: [{ type: 'sert', cible: 'ENJ-02' }] }))
    expect(await supprimerEnjeu(m.deps)({ id: id('ENJ-02'), motif: 'x' })).toEqual({ ok: false, erreur: { code: 'enjeu_rattache', id: 'ENJ-02', liens: [{ type: 'sert', id: 'G-03' }] } })
  })
})

describe('M1 : messages et bornes des résultats clés', () => {
  it('horizon dans le passé refusé avec sa règle ; cible égale au départ et valeur négative signalées sans bloquer', async () => {
    const m = await scene()
    expect(await creerEnjeu(m.deps)({ titre: 'Vieux', strategique: id('ENJ-01'), horizon: 2025 })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'horizon', detail: 'horizon_passe' } })
    expect(await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', libelle: 'Jalons', mode: 'jalon', cible: 0 })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'resultat.cible', detail: 'jalon_entier' } })
    expect(await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', libelle: 'Jalons', mode: 'jalon', cible: 2, actuel: 3 })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'resultat.actuel', detail: 'jalon_borne' } })
    await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', libelle: 'Plat', mode: 'saisi', unite: 'nombre', depart: 5, cible: 5, actuel: -1 })
    // Un pourcentage peut être négatif (une évolution, « -15 % ») : pas d'alerte.
    await ajouterResultatCle(m.deps)({ enjeu: 'ENJ-02', libelle: 'Évolution du coût', mode: 'saisi', unite: 'pourcentage', depart: 0, cible: -15, actuel: -6 })
    const r = await lireArbreEnjeux(m.deps)()
    const krs = r.ok ? r.valeur.strategiques[0]?.operationnels[0]?.resultatsCles : undefined
    expect(krs?.[2]?.alertes).toEqual(['cible_egale_depart', 'valeur_negative'])
    expect(krs?.[3]?.alertes).toEqual([])
  })
})

// UX-E42-F06 (LLD depreciation § 9) : « déprécié » est le statut de l'enjeu ; un seul état, lu par `estActif`.
describe('« Déprécié » est un statut (UX-E42-F06)', () => {
  it('déprécier puis relire la fiche : le statut dit deprecie, la fiche sert les données de l’état ; l’arbre et la fiche concordent', async () => {
    const m = await scene()
    await deprecierEnjeu(m.deps)({ id: id('ENJ-02'), motif: 'Plus suivi' })
    const fiche = await lireFiche(m.deps)({ id: 'ENJ-02' as ObjetId })
    expect(fiche.ok && [fiche.valeur.objet.statut, fiche.valeur.depreciation?.motif, fiche.valeur.gestesEnjeu?.retablir]).toEqual(['deprecie', 'Plus suivi', true])
    const arbre = await lireArbreEnjeux(m.deps)()
    expect(arbre.ok && arbre.valeur.deprecies.map((e) => e.id)).toEqual(['ENJ-02'])
    expect(arbre.ok && arbre.valeur.strategiques.flatMap((s) => s.operationnels.map((o) => o.id))).toEqual([])
  })

  it('rétablir rend le statut d’avant : propose reste propose, valide reste valide', async () => {
    const m = monde()
    await m.poser(objets.enjeu({ id: 'ENJ-02', statut: 'propose' }), objets.enjeu({ id: 'ENJ-03', statut: 'valide' }))
    for (const [e, avant] of [['ENJ-02', 'propose'], ['ENJ-03', 'valide']] as const) {
      const d = await deprecierEnjeu(m.deps)({ id: id(e), motif: 'x' })
      expect(d.ok && [d.valeur.statut, d.valeur.depreciation?.avant]).toEqual(['deprecie', avant])
      const r = await retablirEnjeu(m.deps)({ id: id(e) })
      expect(r.ok && [r.valeur.statut, r.valeur.depreciation, estActif(r.valeur)]).toEqual([avant, null, true])
    }
  })

  it('changerStatut vers ou depuis deprecie est refusé (commande dédiée nommée) ; la pastille ne le propose pas', async () => {
    const m = monde()
    await m.poser(objets.enjeu({ id: 'ENJ-02', statut: 'propose' }))
    expect(statutsDirects('enjeu', 'propose')).toEqual(['valide'])
    expect(statutsDirects('enjeu', 'valide')).toEqual([])
    expect(statutsDirects('enjeu', 'deprecie')).toEqual([])
    expect(await changerStatut(m.deps)({ id: 'ENJ-02' as ObjetId, vers: 'deprecie' })).toMatchObject({ ok: false, erreur: { code: 'transition_par_commande_dediee', commande: 'deprecierEnjeu' } })
    await deprecierEnjeu(m.deps)({ id: id('ENJ-02'), motif: 'x' })
    expect(await changerStatut(m.deps)({ id: 'ENJ-02' as ObjetId, vers: 'propose' })).toMatchObject({ ok: false, erreur: { code: 'transition_par_commande_dediee', commande: 'retablirEnjeu' } })
  })

  it('invariant : statut deprecie sans dépréciation, ou dépréciation sans statut deprecie, est refusé (enjeu et résultat clé)', () => {
    const base = objets.enjeu()
    const d = { le: '2026-12-01', par: 'a', motif: 'x', cascade: null }
    expect(Objet.safeParse({ ...base, statut: 'deprecie', depreciation: null }).success).toBe(false)
    expect(Objet.safeParse({ ...base, statut: 'valide', depreciation: { ...d, avant: 'valide' } }).success).toBe(false)
    expect(Objet.safeParse({ ...base, statut: 'deprecie', depreciation: { ...d, avant: 'valide' } }).success).toBe(true)
    const kr = { id: 'KR-1', libelle: 'x', mode: 'saisi', cible: 5 }
    expect(Objet.safeParse({ ...base, resultatsCles: [{ ...kr, depreciation: d }] }).success).toBe(false)
    expect(Objet.safeParse({ ...base, resultatsCles: [{ ...kr, statut: 'deprecie' }] }).success).toBe(false)
    expect(Objet.safeParse({ ...base, resultatsCles: [{ ...kr, statut: 'deprecie', depreciation: d }] }).success).toBe(true)
  })

  it('une écriture qui contredit l’invariant est refusée (validation avant le dépôt)', async () => {
    const m = monde()
    const ecrit = await enregistrer(m.deps, { ...objets.enjeu(), statut: 'deprecie' }, 'a.durand')
    expect(ecrit).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'depreciation' } })
  })
})

