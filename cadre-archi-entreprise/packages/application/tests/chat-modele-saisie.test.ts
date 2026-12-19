import { champSaisie, type ChampSaisie } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { carteModele, decrireModele, visibiliteModele } from '../src/index.ts'
import { normaliserValeur } from '../src/chat/modification/normaliser.ts'
import { alertesSaisie } from '../src/chat/modification/alertes.ts'
import { monde, objets } from './outils.ts'

// UX-E13-L1, F02 : le code traduit le langage courant, décrit le modèle en libellés métier et calcule les alertes.

const champ = (type: Parameters<typeof champSaisie>[0], nom: string): ChampSaisie => {
  const c = champSaisie(type, nom)
  if (c === undefined) throw new Error(`champ ${nom} absent du catalogue`)
  return c
}
const opt = { valeursParametre: [{ code: 'distribution', libelle: 'Distribution' }] }
const valeur = (type: Parameters<typeof champSaisie>[0], nom: string, brut: Parameters<typeof normaliserValeur>[1], o = opt) => {
  const r = normaliserValeur(champ(type, nom), brut, o)
  return r.ok ? r.valeur.valeur : r.erreur
}

describe('normaliser : le code traduit, ne devine jamais', () => {
  it('priorité : chiffre, libellé ou synonyme', () => {
    for (const v of ['1', 'P1', 'p1', 'haute', 'Priorité 1', 1]) expect(valeur('initiative', 'priorite', v), String(v)).toBe('p1')
    expect(valeur('initiative', 'priorite', 'basse')).toBe('p3')
    expect(valeur('initiative', 'priorite', 'p9')).toMatchObject({ code: 'valeur_inconnue', proches: expect.any(Array) })
  })
  it('montants : 500 k, 1,2 M€, 50 000 €, 50000 ; jamais une décimale d\'euro', () => {
    const se = (montant: string | number) => valeur('initiative', 'sousEnveloppes', [{ montant, nature: 'capex', source: 'externe' }], { ...opt })
    const lignes = (r: unknown) => (r as { lignes: { montant: number }[] }).lignes[0]?.montant
    expect(lignes(se('500 k'))).toBe(500_000)
    expect(lignes(se('1,2 M€'))).toBe(1_200_000)
    expect(lignes(se('50 000 €'))).toBe(50_000)
    expect(lignes(se(50_000))).toBe(50_000)
    expect(se('beaucoup')).toEqual({ code: 'montant_illisible' })
    expect(se(12.5)).toEqual({ code: 'montant_illisible' })
  })
  it('notes : « moyenne » vaut 3 ; « faible » et « forte » posent la question (H2, rejeu 19/12), jamais « illisible »', () => {
    expect(valeur('initiative', 'urgence', 'moyenne')).toBe(3)
    expect(valeur('initiative', 'urgence', 'Moyenne')).toBe(3)
    expect(valeur('initiative', 'urgence', 'faible')).toMatchObject({ code: 'precision_requise', ambiguite: 'note_faible' })
    expect(valeur('initiative', 'reductionRisque', 'forte')).toMatchObject({ code: 'precision_requise', ambiguite: 'note_forte' })
    expect(valeur('initiative', 'urgence', 4)).toBe(4)
  })
  it('sous-enveloppes : nature et source ne se devinent pas ; ajouter ou remplacer se demande sur un chiffrage existant', () => {
    expect(valeur('initiative', 'sousEnveloppes', [{ montant: '10 k' }])).toMatchObject({ code: 'precision_requise', ambiguite: 'nature_sous_enveloppe' })
    expect(valeur('initiative', 'sousEnveloppes', [{ montant: '10 k', nature: 'opex' }])).toMatchObject({ code: 'precision_requise', ambiguite: 'source_sous_enveloppe' })
    const ligne = [{ montant: '10 k', nature: 'capex', source: 'interne' }]
    expect(valeur('initiative', 'sousEnveloppes', ligne, { ...opt, sousEnveloppesExistantes: true } as never)).toMatchObject({ code: 'precision_requise', ambiguite: 'ajout_ou_remplacement' })
    expect(valeur('initiative', 'sousEnveloppes', ligne, { ...opt, sousEnveloppesExistantes: true, mode: 'ajouter' } as never)).toMatchObject({ mode: 'ajouter' })
  })
  it('trimestre : T3 27, 3e trimestre 2027, 2027-T3', () => {
    for (const v of ['2027-T3', 'T3 2027', 'T3 27', '3e trimestre 2027']) expect(valeur('initiative', 'demarrage', v), v).toBe('2027-T3')
    expect(valeur('initiative', 'demarrage', 'bientôt')).toEqual({ code: 'trimestre_illisible' })
  })
  it('notes : 1 à 5 pour la valeur, 1, 2, 3, 5, 8 pour la taille ; hors échelle refusé', () => {
    expect(valeur('initiative', 'valeurMetier', '4')).toBe(4)
    expect(valeur('initiative', 'valeurMetier', 6)).toEqual({ code: 'hors_echelle' })
    expect(valeur('initiative', 'taille', 4)).toEqual({ code: 'hors_echelle' })
    expect(valeur('initiative', 'taille', 8)).toBe(8)
  })
  it('liste paramétrable : code ou libellé ; titre non effaçable ; null efface le reste', () => {
    expect(valeur('initiative', 'portefeuille', 'Distribution')).toBe('distribution')
    expect(valeur('initiative', 'portefeuille', 'Inconnu')).toMatchObject({ code: 'valeur_inconnue' })
    expect(valeur('initiative', 'titre', null)).toEqual({ code: 'valeur_invalide' })
    expect(valeur('initiative', 'sponsor', null)).toBeNull()
  })
  it('run : valeurs par défaut signalées par une information', () => {
    const r = normaliserValeur(champ('initiative', 'run'), { annuel: '20 k' }, opt)
    expect(r).toMatchObject({ ok: true, valeur: { valeur: { annuel: 20_000, nature: 'autre', debut: 'livraison' }, infos: [{ code: 'run_valeurs_par_defaut', parametres: { champ: 'run', nature: 'autre', debut: 'livraison' } }] } })
  })
})

describe('decrireModele : libellés métier, jamais de clé interne', () => {
  const visibilite = (extensions?: readonly string[]) => visibiliteModele(extensions === undefined ? {} : ({ extensions } as never), { id: 'u', roles: ['architecte'] })
  it('carte : un type par ligne avec son identifiant, 3 000 caractères au plus', async () => {
    const d = await decrireModele({ visibilite: visibilite() }, { niveau: 'carte' })
    expect(d.types.map((t) => t.type)).toContain('lot')
    const carte = carteModele(d)
    expect(carte).toContain('- initiative : Initiative, identifiant INI-nnn')
    expect(carte.length).toBeLessThan(3000)
  })
  it('type : champs, valeurs avec libellés et synonymes, unités, ambiguïtés ; aucun nom en snake_case', async () => {
    const d = await decrireModele({ visibilite: visibilite(['architecture', 'budget']) }, { niveau: 'type', type: 'initiative' })
    const t = d.types[0]
    const priorite = t?.modifiable.find((c) => c.champ === 'priorite')
    expect(priorite?.valeurs?.find((v) => v.code === 'p1')).toMatchObject({ libelle: expect.stringContaining('P1'), synonymes: expect.arrayContaining(['haute']) })
    expect(t?.modifiable.find((c) => c.champ === 'sousEnveloppes')).toMatchObject({ unite: 'euros', ambiguites: expect.arrayContaining([expect.objectContaining({ code: 'source_sous_enveloppe' })]) })
    expect(JSON.stringify(d)).not.toMatch(/"[a-z]+_[a-z_]+":/)
  })
  it('extension Budget inactive : ses champs n\'existent pas (aucune trace)', async () => {
    const d = await decrireModele({ visibilite: visibilite(['architecture']) }, { niveau: 'type', type: 'initiative' })
    const noms = d.types[0]?.modifiable.map((c) => c.champ) ?? []
    expect(noms).not.toContain('run')
    expect(noms).not.toContain('sousEnveloppes')
    expect(noms).toContain('priorite')
  })
})

describe('alertes : calculées par le domaine, jamais bloquantes', () => {
  const sur = async (extensions: readonly string[], autres: number) => {
    const m = monde(['architecte'])
    const toutes = Array.from({ length: autres }, (_, i) => objets.initiative({ id: `INI-${String(i + 2).padStart(3, '0')}`, priorite: 'p1', statut: 'en_instruction', portefeuille: 'distribution' }))
    const cible = objets.initiative({ statut: 'en_instruction', priorite: 'p2', portefeuille: 'distribution' })
    await m.poser(cible, ...toutes)
    const deps = { ...m.deps, extensions, portefeuilles: { lire: () => Promise.resolve({ parametrage: { plafondP1: 2, portefeuilles: [], origines: [] } }) } }
    return alertesSaisie(deps as never, { type: 'initiative', objet: cible, lot: null }, [{ champ: 'priorite', valeur: 'p1' }], false)
  }
  it('plafond de P1 dépassé : alerte avec portefeuille, plafond et nombre ; sous le plafond : information', async () => {
    expect((await sur(['architecture', 'budget'], 2)).alertes).toEqual([{ code: 'plafond_p1_depasse', parametres: { portefeuille: 'distribution', plafond: 2, nombre: 3 } }])
    expect((await sur(['architecture', 'budget'], 1)).infos).toEqual([{ code: 'plafond_p1_respecte', parametres: { portefeuille: 'distribution', plafond: 2, nombre: 2 } }])
  })
  it('sans l\'extension Budget : aucune alerte de plafond', async () => {
    const r = await sur(['architecture'], 5)
    expect(r.alertes).toEqual([])
    expect(r.infos).toEqual([])
  })
})
