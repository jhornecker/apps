import { describe, expect, it, vi } from 'vitest'
import type { ExerciceId, ObjetId } from '@cadre/domaine'
import {
  auteursCites, CorrespondancePersonnesMemoire, IdentiteMemoire, lireAdequationFonctionnelle, lireAdequationTechnique, lireFiche, lireHistoriqueObjet, listerSnapshots,
  modifierObjet, ParametragePortefeuillesMemoire, personnesDesChangements, prendreSnapshot, type NomsPersonnes,
} from '../src/index.ts'
import { mondeParc } from './parc-fictif.ts'
import { monde, objets } from './outils.ts'

// L'annuaire partout, suite (LLD annuaire-partout-suite § 2.1, N2) : les lectures qui rendent un auteur ajoutent `noms`. Données fictives.
const ANNUAIRE = {
  'a.durand': { nom: 'Camille Durand', direction: 'Architecture' },
  'k.leroy': { nom: 'Karine Leroy', direction: null },
  'u-lea': { nom: 'Léa Moreau', direction: null },
  'l.petit': { nom: 'Laure Petit', direction: null },
}
const espion = () => {
  const appels: (readonly string[])[] = []
  const nomsPersonnes: NomsPersonnes = {
    noms: async (ids) => { appels.push(ids); return Object.fromEntries(ids.flatMap((i) => (i in ANNUAIRE ? [[i, ANNUAIRE[i as keyof typeof ANNUAIRE]] as const] : []))) },
  }
  return { appels, nomsPersonnes }
}

describe('auteursCites', () => {
  it('relève les champs d\'auteur à toute profondeur, rien d\'autre', () => {
    expect(auteursCites({ titre: 'k.leroy', criteres: { dette: { par: 'a.durand', le: '2026-01-01' } }, taches: [{ creePar: 'u-lea', cloturePar: 'k.leroy', libelle: 'x' }] }).toSorted())
      .toEqual(['a.durand', 'k.leroy', 'u-lea'])
  })
})

describe('personnesDesChangements', () => {
  it('prend les valeurs avant et après des champs personne, listes comprises, jamais un texte libre ni un autre champ', () => {
    expect(personnesDesChangements([
      { champ: 'responsableMetier', avant: 'l.petit', apres: 'u-lea' },
      { champ: 'membres', avant: 'a.durand,k.leroy', apres: null },
      { champ: 'porteur', avant: 'Direction générale', apres: 'Inès Roux' },
      { champ: 'titre', avant: 'x.y', apres: 'z.t' },
    ]).toSorted()).toEqual(['a.durand', 'k.leroy', 'l.petit', 'u-lea'])
  })
})

describe('lireFiche : tous les auteurs cités', () => {
  it('une décision rend le nom de qui a créé ses tâches, les a clôturées, l\'a validée, et de qui l\'a créée', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.adr({
      validePar: 'u-lea', creePar: 'l.petit',
      taches: [{ id: 'T-01', libelle: 'Analyse', responsable: 'k.leroy', echeance: '2026-12-08', statut: 'done', revue: null, issue: null, creeLe: '2026-12-01', creePar: 'k.leroy', clotureLe: '2026-12-05', cloturePar: 'a.durand', motif: '' }],
    }))
    const { nomsPersonnes } = espion()
    const r = await lireFiche({ ...m.deps, nomsPersonnes })({ id: 'ADR-001' as ObjetId })
    expect(r.ok && Object.keys(r.valeur.noms).toSorted()).toEqual(['a.durand', 'k.leroy', 'l.petit', 'u-lea'])
  })
})

describe('lireHistoriqueObjet : valeurs des champs personne', () => {
  it('rend le nom des personnes présentes dans les valeurs avant et après, en un seul appel', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative({ porteur: 'k.leroy' }))
    m.horloge.avancer()
    await modifierObjet(m.deps)({ id: 'INI-001' as ObjetId, champs: { porteur: { annuaire: 'u-lea' } } })
    const { appels, nomsPersonnes } = espion()
    const r = await lireHistoriqueObjet({ ...m.deps, nomsPersonnes })({ id: 'INI-001' as ObjetId })
    expect(r.ok && r.valeur.entrees[0]?.changements.find((c) => c.champ === 'porteur')).toMatchObject({ avant: 'k.leroy', apres: 'u-lea' })
    expect(r.ok && Object.keys(r.valeur.noms).toSorted()).toEqual(['a.durand', 'k.leroy', 'u-lea'])
    expect(appels).toHaveLength(1)
  })
})

describe('adéquation : noms des auteurs', () => {
  it('l\'avis et la saisie rendent le nom de leur auteur ; un identifiant inconnu est rendu tel quel (absent de noms)', async () => {
    const m = await mondeParc()
    const avis = { texte: 'Avis posé', par: 'k.leroy', le: '2026-12-01' }
    await m.poser(objets.application({ id: 'APP-050', avisFonctionnel: avis, avisTechnique: { ...avis, par: 'x.inconnu' } }))
    const { nomsPersonnes } = espion()
    const deps = { ...m.deps, nomsPersonnes }
    const f = await lireAdequationFonctionnelle(deps)({ id: 'APP-050' })
    expect(f.ok && f.valeur.noms).toEqual({ 'k.leroy': ANNUAIRE['k.leroy'] })
    const t = await lireAdequationTechnique(deps)({ id: 'APP-050' })
    expect(t.ok && t.valeur.noms).toEqual({})
    expect(t.ok && t.valeur.avis?.par).toBe('x.inconnu')
  })
  it('sans annuaire : noms vide, jamais d\'erreur', async () => {
    const m = await mondeParc()
    const f = await lireAdequationFonctionnelle(m.deps)({ id: 'APP-009' })
    expect(f.ok && f.valeur.noms).toEqual({})
  })
})

describe('snapshots : nom de l\'auteur', () => {
  it('la liste rend le nom de l\'auteur du cliché', async () => {
    const m = monde(['architecte'], 'a.durand')
    await m.poser(objets.exercice({ portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000, tj: null }] }))
    const { nomsPersonnes } = espion()
    const deps = { ...m.deps, extensions: ['architecture', 'budget'] as const, portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'digital' }] }), nomsPersonnes }
    const pris = await prendreSnapshot(deps)({ exercice: 'EXE-2027' as ExerciceId, nom: 'Avant le comité' })
    expect(pris.ok).toBe(true)
    const liste = await listerSnapshots(deps)({ exercice: 'EXE-2027' })
    expect(liste.ok && liste.valeur.noms).toEqual({ 'a.durand': ANNUAIRE['a.durand'] })
  })
})

describe('gestes hors objet : correspondance sub → oid', () => {
  it('prendre un snapshot note la correspondance de l\'auteur', async () => {
    const correspondancePersonnes = new CorrespondancePersonnesMemoire()
    const noter = vi.spyOn(correspondancePersonnes, 'noter')
    const m = monde(['architecte'], 'a.durand')
    m.deps.identite = new IdentiteMemoire({ id: 'a.durand', idAnnuaire: 'oid-durand', roles: ['architecte'] })
    await m.poser(objets.exercice({ portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000, tj: null }] }))
    const deps = { ...m.deps, correspondancePersonnes, extensions: ['architecture', 'budget'] as const, portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'digital' }] }) }
    await prendreSnapshot(deps)({ exercice: 'EXE-2027' as ExerciceId, nom: 'Photo' })
    expect(noter).toHaveBeenCalledWith('a.durand', 'oid-durand')
  })
})
