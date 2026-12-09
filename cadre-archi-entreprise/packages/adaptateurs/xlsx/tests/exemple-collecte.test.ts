import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  apercevoirCollecte, appliquerCollecte, DepotObjetsMemoire, HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire, ParametragePortefeuillesMemoire,
  preparerObjets,
} from '@cadre/application'
import { describe, expect, it } from 'vitest'
import { LecteurXlsx } from '../src/index.ts'

// UX-E11 : le classeur d'exemple du backlog (généré par openpyxl, `generer-exemple.py`), lu par le vrai lecteur xlsx, de bout en bout.
const EXEMPLE = fileURLToPath(new URL('../../../../backlog/ux/E11-collecte-en-masse/exemple-collecte.xlsx', import.meta.url))
const octets = new Uint8Array(readFileSync(EXEMPLE))

const deps = () => {
  const horloge = new HorlogeFixe()
  const portefeuilles = new ParametragePortefeuillesMemoire()
  return {
    depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), identite: IdentiteMemoire.avecRoles('a.durand', 'architecte'),
    lecteur: new LecteurXlsx(), portefeuilles, ecrivainPortefeuilles: portefeuilles, extensions: ['architecture', 'budget'] as const,
  }
}

describe('exemple-collecte.xlsx, lu par le vrai lecteur', () => {
  it('par l\'assistant : 5 portefeuilles, 7 applications, 7 initiatives, 6 lots créés sans erreur ; le recharger ne change rien', async () => {
    const d = deps()
    const apercu = await apercevoirCollecte(d, octets)
    expect(apercu.ok && apercu.valeur.lignes.filter((l) => l.issue === 'erreur')).toEqual([])
    expect(apercu).toMatchObject({ ok: true, valeur: { comptes: { cree: 25, mis_a_jour: 0, inchange: 0, erreur: 0 } } })
    const fait = await appliquerCollecte(d, octets)
    expect(fait.ok && fait.valeur.lignes.filter((l) => l.issue === 'erreur')).toEqual([])
    const parType = (t: string) => (fait.ok ? fait.valeur.lignes.filter((l) => l.type === t && l.issue === 'cree').length : 0)
    expect([parType('portefeuille'), parType('application'), parType('initiative'), parType('lot')]).toEqual([5, 7, 7, 6])
    expect((await d.depot.lister('initiative')).every((i) => i.type === 'initiative' && i.priorite === 'p3')).toBe(true)
    const encore = await appliquerCollecte(d, octets)
    expect(encore).toMatchObject({ ok: true, valeur: { comptes: { cree: 0, mis_a_jour: 0, inchange: 25, erreur: 0 } } })
  })

  it('par l\'écran Import : le même classeur est accepté (la feuille portefeuilles est ignorée)', () => {
    const classeur = new LecteurXlsx().lire(octets)
    if (!classeur.ok) throw new Error(classeur.erreur.code)
    const objets = preparerObjets(classeur.valeur, new Map())
    expect(objets.ok && objets.valeur.filter((o) => o.erreurs.length > 0).map((o) => [o.cle, o.erreurs])).toEqual([])
    expect(objets.ok && objets.valeur.length).toBe(20)
  })
})
