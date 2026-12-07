import { describe, expect, it } from 'vitest'
import { IdentiteMemoire, lireEcranTechnologies, rechercherProduitsEndoflife, SourceCycleDeVieMemoire } from '../src/index.ts'
import { mondeL5 } from './l5-fictif.ts'
import { objets } from './outils.ts'

// UX-E10-L7 : les données des tests front (`packages/front/tests/socle/l7-fixtures.ts`) sont les sorties de l'écran des technologies et de la
// recherche de produits sur le monde fictif de la maquette du rattachement (TEC-013 « Taurus » et TEC-014 « Apache Tomcat » non rattachées,
// TEC-011 suivie à la main, liste officielle fictive). `vitest run l7-fixtures -u` régénère le fichier ; chaque sortie porte le type que le front en attend.

const TYPES = {
  ecranRattachement: 'EcranTechnologiesApi', ecranRattachementRattachees: 'EcranTechnologiesApi', ecranRattachementLecteur: 'EcranTechnologiesApi',
  ecranRattachementLibre: 'EcranTechnologiesApi', ecranRattachementIndisponible: 'EcranTechnologiesApi',
  ecranNonRattachees: 'EcranTechnologiesApi', rechercheAccentuee: 'RechercheProduitsApi',
  rechercheProposition: 'RechercheProduitsApi', rechercheInconnue: 'RechercheProduitsApi', rechercheVide: 'RechercheProduitsApi',
  rechercheSansProposition: 'RechercheProduitsApi', rechercheLibre: 'RechercheProduitsApi',
} as const

const module = (s: Record<keyof typeof TYPES, unknown>): string => [
  '// Généré par packages/application/tests/l7-fixtures.test.ts (sorties des requêtes sur le monde fictif) : ne pas modifier à la main.',
  "import type { EcranTechnologiesApi, RechercheProduitsApi } from '~/utils/technologies'",
  '',
  ...Object.entries(TYPES).map(([cle, type]) => `export const ${cle}: ${type} = ${JSON.stringify(s[cle as keyof typeof TYPES], null, 2)}\n`),
].join('\n')

const valeur = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

/** Liste officielle fictive (noms indicatifs). */
const LISTE = ['apache-tomcat', 'java', 'kubernetes', 'nodejs', 'oracle-database', 'postgresql', 'redis', 'vue', 'windows-server']

const sorties = async () => {
  const m = await mondeL5()
  // TEC-011 passe « suivie à la main » ; TEC-013 et TEC-014 sont sans produit ni choix.
  await m.poser(
    objets.technologie({ id: 'TEC-011', titre: 'Kubernetes managé', produitEndoflife: null, suiviEndoflife: 'manuel', categorie: 'integration_plateforme', versions: [] }),
    objets.technologie({ id: 'TEC-013', titre: 'Taurus', produitEndoflife: null, categorie: 'autre', versions: [] }),
    objets.technologie({ id: 'TEC-014', titre: 'Apache Tomcat', produitEndoflife: null, categorie: 'socle_execution', versions: [] }),
  )
  const avecListe = { ...m.deps, sourceCycleDeVie: new SourceCycleDeVieMemoire({}, true).produits(LISTE) }
  const lecteur = { ...avecListe, identite: IdentiteMemoire.avecRoles('l.lecteur', 'lecteur') }
  const inactive = { ...m.deps, sourceCycleDeVie: new SourceCycleDeVieMemoire({}, false).produits(LISTE) }
  const indisponible = { ...m.deps, sourceCycleDeVie: new SourceCycleDeVieMemoire({}, true).produits(null) }
  return {
    ecranRattachement: valeur(await lireEcranTechnologies(avecListe)({})),
    ecranRattachementRattachees: valeur(await lireEcranTechnologies(avecListe)({ rattachement: 'rattachee' })),
    ecranNonRattachees: valeur(await lireEcranTechnologies(avecListe)({ rattachement: 'non_rattachee' })),
    ecranRattachementLecteur: valeur(await lireEcranTechnologies(lecteur)({})),
    ecranRattachementLibre: valeur(await lireEcranTechnologies(inactive)({})),
    ecranRattachementIndisponible: valeur(await lireEcranTechnologies(indisponible)({})),
    rechercheProposition: valeur(await rechercherProduitsEndoflife(avecListe)({ nom: 'Node.js', q: 'node' })),
    rechercheAccentuee: valeur(await rechercherProduitsEndoflife(avecListe)({ nom: 'Redis', q: 'Rédis' })),
    rechercheInconnue: valeur(await rechercherProduitsEndoflife(avecListe)({ nom: 'Node.js', q: 'nodejsx' })),
    rechercheVide: valeur(await rechercherProduitsEndoflife(avecListe)({ nom: 'Apache Tomcat', q: '' })),
    rechercheSansProposition: valeur(await rechercherProduitsEndoflife(avecListe)({ nom: 'Taurus', q: '' })),
    rechercheLibre: valeur(await rechercherProduitsEndoflife(indisponible)({ nom: 'Node.js', q: 'nodejs' })),
  }
}

describe('données des tests front du lot L7', () => {
  it('égalent les sorties des requêtes sur le monde fictif', async () => {
    await expect(module(await sorties())).toMatchFileSnapshot('../../front/tests/socle/l7-fixtures.ts')
  })
})
