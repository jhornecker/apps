import { describe, expect, it } from 'vitest'
import { personnesMaquette } from '../src/donnees-utilisateurs.ts'
import { creerFauxServeur } from '../src/serveur.ts'
import jeu from '../src/jeu.json'

// Annuaire partout, suite (LLD annuaire-partout-suite § 2.3) : toute personne citée par le jeu existe dans l'annuaire de la maquette, sinon un écran branché montre l'identifiant.
const ANNUAIRE = new Set(personnesMaquette().map((x) => x.id))
const FORME_IDENTIFIANT = /^(?:[a-z]\.[a-z]{3,}|u-[a-z]+)$/

const identifiants = (valeur: unknown, trouves: Set<string> = new Set()): Set<string> => {
  if (typeof valeur === 'string') {
    if (FORME_IDENTIFIANT.test(valeur)) trouves.add(valeur)
  } else if (Array.isArray(valeur)) valeur.forEach((v) => identifiants(v, trouves))
  else if (valeur !== null && typeof valeur === 'object') Object.values(valeur).forEach((v) => identifiants(v, trouves))
  return trouves
}

describe('jeu de la maquette : les personnes citées sont dans l\'annuaire', () => {
  it('jeu.json : chaque identifiant de personne (auteur, porteur, responsable, membre, décideur) existe dans l\'annuaire', () => {
    const trouves = identifiants(jeu)
    expect(trouves.size).toBeGreaterThan(5)
    expect([...trouves].filter((id) => !ANNUAIRE.has(id))).toEqual([])
  })
  it('les personnes désignées du jeu qui valent un identifiant d\'annuaire sont en forme annuaire', () => {
    const textes = jeu.objets.flatMap((o) => {
      const x = o as Record<string, unknown>
      const membres = Array.isArray(x['membres']) ? (x['membres'] as unknown[]) : []
      const taches = Array.isArray(x['taches']) ? (x['taches'] as { responsable?: unknown }[]).map((t) => t.responsable) : []
      return [x['porteur'], x['responsable'], x['responsableMetier'], x['responsableIt'], x['decideur'], ...membres, ...taches].filter((v) => typeof v === 'string' && ANNUAIRE.has(v)).map(() => o.id)
    }).filter((id) => /^(ENJ|INI|NC|CAP|APP|ADR|DEC|INS|REV)-/.test(id))
    expect(textes).toEqual([])
  })
  it('après les scénarios : les fiches rejouées ne citent que des personnes de l\'annuaire', async () => {
    const s = creerFauxServeur()
    const types = ['initiative', 'decision', 'enjeu', 'nc', 'capacite', 'application', 'instance', 'gap', 'idee']
    const liste = (await Promise.all(types.map((type) => s.fetcher<{ id: string }[]>(`/api/objets?type=${type}`).catch(() => [])))).flat()
    expect(liste.length).toBeGreaterThan(20)
    const inconnus = new Set<string>()
    for (const { id } of liste) {
      const fiche = await s.fetcher<{ noms?: unknown } & Record<string, unknown>>(`/api/objets/${id}`)
      const reste = { ...fiche, noms: undefined }
      for (const cite of identifiants(reste)) if (!ANNUAIRE.has(cite)) inconnus.add(`${id}:${cite}`)
    }
    expect([...inconnus]).toEqual([])
  }, 60_000)
})
