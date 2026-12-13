import { describe, expect, it } from 'vitest'
import type { PersonneAnnuaire } from '@cadre/domaine'
import {
  AnnuairePersonnesAucun, AnnuairePersonnesMemoire, CACHE_ANNUAIRE_MS, composerUseCases, CorrespondancePersonnesMemoire, DepotReactionsIdeesMemoire, IdentiteMemoire,
  NomsPersonnesAnnuaire, ParametrageIdeesMemoire, ParametragePortefeuillesMemoire,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

// Noms complets en production (LLD docs/lld/noms-personnes.md) : correspondance `sub → oid`, annuaire lu à travers un cache. Données fictives.
const personne = (id: string, nom: string): PersonneAnnuaire => ({ id, nom, adresse: `${id}@exemple.test`, role: null, origine: 'sso', derniereConnexion: null, invitationEnvoyeeLe: null })

describe('NomsPersonnesAnnuaire', () => {
  it('traduit le sub par la correspondance, essaie sinon l’identifiant tel quel, et ne rend que le nom', async () => {
    const correspondance = new CorrespondancePersonnesMemoire()
    await correspondance.noter('sub-chloe', 'oid-chloe')
    const noms = new NomsPersonnesAnnuaire(new AnnuairePersonnesMemoire([personne('oid-chloe', 'Chloé Lefèvre'), personne('m.pinel', 'Marc Pinel')]), correspondance)
    expect(await noms.noms(['sub-chloe', 'm.pinel', 'inconnu'])).toEqual({ 'sub-chloe': { nom: 'Chloé Lefèvre', direction: null }, 'm.pinel': { nom: 'Marc Pinel', direction: null } })
  })
  it('rend la direction de la personne d’annuaire, null si elle n’en a pas', async () => {
    const noms = new NomsPersonnesAnnuaire(new AnnuairePersonnesMemoire([{ ...personne('c.lefevre', 'Chloé Lefèvre'), direction: 'Magasins' }, personne('m.pinel', 'Marc Pinel')]), new CorrespondancePersonnesMemoire())
    expect(await noms.noms(['c.lefevre', 'm.pinel'])).toEqual({ 'c.lefevre': { nom: 'Chloé Lefèvre', direction: 'Magasins' }, 'm.pinel': { nom: 'Marc Pinel', direction: null } })
  })
  it('« systeme » (gestes automatiques) se nomme « Cadre », même sans annuaire actif ni personne du même nom', async () => {
    expect(await new NomsPersonnesAnnuaire(new AnnuairePersonnesAucun(), new CorrespondancePersonnesMemoire()).noms(['systeme', 'a'])).toEqual({ systeme: { nom: 'Cadre', direction: null } })
    expect(await new NomsPersonnesAnnuaire(new AnnuairePersonnesMemoire([personne('a', 'Alice')]), new CorrespondancePersonnesMemoire()).noms(['systeme', 'a'])).toEqual({ systeme: { nom: 'Cadre', direction: null }, a: { nom: 'Alice', direction: null } })
  })
  it('lit l’annuaire au plus une fois par période de cache', async () => {
    let t = 0
    const annuaire = new AnnuairePersonnesMemoire([personne('a', 'Alice')])
    let lectures = 0
    const lister = annuaire.lister.bind(annuaire)
    annuaire.lister = async () => { lectures += 1; return lister() }
    const noms = new NomsPersonnesAnnuaire(annuaire, new CorrespondancePersonnesMemoire(), () => t)
    await noms.noms(['a'])
    t = CACHE_ANNUAIRE_MS - 1
    await noms.noms(['a'])
    expect(lectures).toBe(1)
    t = CACHE_ANNUAIRE_MS
    await noms.noms(['a'])
    expect(lectures).toBe(2)
  })
  it('annuaire en panne ou inactif : aucun nom, jamais d’erreur', async () => {
    const enPanne = new AnnuairePersonnesMemoire([personne('a', 'Alice')])
    enPanne.rendreIndisponible()
    expect(await new NomsPersonnesAnnuaire(enPanne, new CorrespondancePersonnesMemoire()).noms(['a'])).toEqual({})
    expect(await new NomsPersonnesAnnuaire(new AnnuairePersonnesAucun(), new CorrespondancePersonnesMemoire()).noms(['a'])).toEqual({})
  })
})

describe('les gestes d’idéation notent la correspondance', () => {
  const mondeIdees = async () => {
    const m = monde(['architecte'])
    await m.poser(objets.enjeu({ id: 'ENJ-02', titre: 'Excellence opérationnelle' }))
    const correspondancePersonnes = new CorrespondancePersonnesMemoire()
    const base = { ...m.deps, reactions: new DepotReactionsIdeesMemoire(), parametrageIdees: new ParametrageIdeesMemoire(), portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [], origines: [] }), correspondancePersonnes }
    return { m, correspondancePersonnes, base }
  }
  it('un dépôt par une personne dont l’oid diffère du sub note la correspondance, une seule écriture', async () => {
    const { correspondancePersonnes, base } = await mondeIdees()
    const cas = composerUseCases({ ...base, identite: new IdentiteMemoire({ id: 'sub-chloe', roles: [], idAnnuaire: 'oid-chloe' }) })
    expect((await cas.deposerIdee({ titre: 'Première idée' })).ok).toBe(true)
    expect((await cas.deposerIdee({ titre: 'Deuxième idée' })).ok).toBe(true)
    expect(await correspondancePersonnes.idsAnnuaire(['sub-chloe'])).toEqual({ 'sub-chloe': 'oid-chloe' })
    expect(correspondancePersonnes.ecritures).toBe(1)
  })
  it('rien n’est noté quand l’identifiant d’annuaire manque ou égale le sub ; un échec de la correspondance ne bloque pas le geste', async () => {
    const { correspondancePersonnes, base } = await mondeIdees()
    await composerUseCases({ ...base, identite: new IdentiteMemoire({ id: 'm.pinel', roles: [], idAnnuaire: 'm.pinel' }) }).deposerIdee({ titre: 'Idée' })
    await composerUseCases({ ...base, identite: IdentiteMemoire.avecRoles('l.roux') }).deposerIdee({ titre: 'Idée' })
    expect(correspondancePersonnes.ecritures).toBe(0)
    const journal: string[] = []
    const enPanne = { noter: async () => { throw new Error('disque') }, idsAnnuaire: async () => ({}) }
    const r = await composerUseCases({ ...base, correspondancePersonnes: enPanne, journalTechnique: { ecrire: (_n: string, e: string) => { journal.push(e) } }, identite: new IdentiteMemoire({ id: 'sub-x', roles: [], idAnnuaire: 'oid-x' }) }).deposerIdee({ titre: 'Idée' })
    expect(r.ok).toBe(true)
    // L'idéation note, puis le socle des commandes note à son tour l'écriture : au moins un échec journalisé, jamais un autre événement.
    expect(journal.length).toBeGreaterThan(0)
    expect(new Set(journal)).toEqual(new Set(['correspondance_personne_echec']))
  })
})
