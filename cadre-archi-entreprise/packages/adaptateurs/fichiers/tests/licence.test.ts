import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire, lireLicence } from '@cadre/application'
import { Objet } from '@cadre/domaine'
import { DepotFichiers } from '../src/index.ts'

const racines: string[] = []
afterEach(async () => {
  await Promise.all(racines.splice(0).map((r) => rm(r, { recursive: true, force: true })))
})

const initiative = (surcharge: object = {}) =>
  Objet.parse({ id: 'INI-001', type: 'initiative', statut: 'brouillon', categorie: 'evolution', titre: 'Portail', tags: [], creeLe: '2026-11-20', creePar: 'c.roux@exemple.test', modifieLe: '2026-11-20', modifiePar: 'c.roux@exemple.test', ...surcharge })

/** Comptage sur le vrai dépôt de fichiers : l'historique est relu depuis `_historique/`, noms d'auteurs assainis compris. */
describe('lireLicence sur le dépôt de fichiers (L6-E01-F01)', () => {
  it('compte les auteurs de l\'historique, une fois la même personne, et écarte un commentaire seul', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-licence-'))
    racines.push(racine)
    const horloge = new HorlogeFixe('2026-11-20T09:00:00.000Z')
    const depot = new DepotFichiers(racine, horloge)
    await depot.ecrire(initiative(), 'c.roux@exemple.test')
    horloge.avancer(86_400)
    const base = initiative()
    await depot.ecrire(Objet.parse({ ...base, commentaires: [{ auteur: 'd.roux', date: '2026-11-21', source: 'manuel', texte: 'Avis' }], modifiePar: 'd.roux', modifieLe: '2026-11-21' }), 'd.roux')
    horloge.avancer(86_400)
    await depot.ecrire(Objet.parse({ ...base, commentaires: [{ auteur: 'd.roux', date: '2026-11-21', source: 'manuel', texte: 'Avis' }], titre: 'Portail v2', modifiePar: 'c.roux@exemple.test', modifieLe: '2026-11-22' }), 'c.roux@exemple.test')
    horloge.avancer(86_400 * 3)
    await depot.ecrire(Objet.parse({ ...base, titre: 'Portail v3', modifiePar: 'p.martin', modifieLe: '2026-11-25' }), 'p.martin')
    horloge.avancer(86_400 * 6)
    const r = await lireLicence({ depot, index: new IndexMemoire(), horloge, identite: IdentiteMemoire.avecRoles('admin', 'architecte'), journal: new JournalAccesMemoire() })()
    if (!r.ok) throw new Error('lecture attendue')
    expect(r.valeur.jour).toBe('2026-12-01')
    // c.roux (création et modification, identifiant brut puis nom assaini) + p.martin ; d.roux n'a que commenté.
    expect(r.valeur.courant).toBe(2)
    expect(r.valeur.objetsIllisibles).toBe(0)
    expect(JSON.stringify(r.valeur)).not.toMatch(/roux|martin|exemple/)
  })
})
