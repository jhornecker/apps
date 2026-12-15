import { describe, expect, it } from 'vitest'
import { alternativesDeRecherche, analyserSynonymes, SYNONYMES_GROUPES_MAX, SYNONYMES_LONGUEUR_MAX, SYNONYMES_TERMES_MAX } from '../src/synonymes.ts'

const FICHIER = `# Instructions

Texte libre avant.

## Synonymes

- CRM : base client, V360, relation client
- Paie : Rémunération
une ligne sans tiret
- sans deux-points

## Autre section

- Hors : section, ignoré
`

describe('analyserSynonymes', () => {
  it('lit les lignes de la section Synonymes, et seulement elles', () => {
    expect(analyserSynonymes(FICHIER)).toEqual([
      { terme: 'CRM', synonymes: ['base client', 'V360', 'relation client'] },
      { terme: 'Paie', synonymes: ['Rémunération'] },
    ])
  })
  it('rend rien sans section, sans texte, ou section vide', () => {
    expect(analyserSynonymes(undefined)).toEqual([])
    expect(analyserSynonymes('# Titre\n- CRM : V360')).toEqual([])
    expect(analyserSynonymes('## Synonymes\n')).toEqual([])
  })
  it('reconnaît l\'en-tête sans casse ni accent, fins de ligne Windows comprises', () => {
    expect(analyserSynonymes('## synonymes\r\n- A1 : B1\r\n')).toEqual([{ terme: 'A1', synonymes: ['B1'] }])
  })
  it('borne : 20 termes par groupe, 80 caractères par terme, 200 groupes, doublons écartés', () => {
    const trop = Array.from({ length: 30 }, (_, i) => `syn${String(i)}`).join(', ')
    const [g] = analyserSynonymes(`## Synonymes\n- Tete : ${trop}`)
    expect(g?.synonymes).toHaveLength(SYNONYMES_TERMES_MAX - 1)
    const long = 'x'.repeat(SYNONYMES_LONGUEUR_MAX + 1)
    expect(analyserSynonymes(`## Synonymes\n- Tete : ${long}, ok, OK, ok`)).toEqual([{ terme: 'Tete', synonymes: ['ok'] }])
    expect(analyserSynonymes(`## Synonymes\n- ${long} : ok`)).toEqual([])
    const lignes = Array.from({ length: SYNONYMES_GROUPES_MAX + 50 }, (_, i) => `- g${String(i)} : s${String(i)}`).join('\n')
    expect(analyserSynonymes(`## Synonymes\n${lignes}`)).toHaveLength(SYNONYMES_GROUPES_MAX)
  })
})

describe('alternativesDeRecherche', () => {
  const groupes = analyserSynonymes(FICHIER)
  it('un synonyme cherché ramène les autres termes du groupe, avec leur trace', () => {
    expect(alternativesDeRecherche(groupes, 'base client')).toEqual([
      { terme: 'CRM', via: 'CRM' },
      { terme: 'V360', via: 'V360 → CRM' },
      { terme: 'relation client', via: 'relation client → CRM' },
    ])
  })
  it('sans casse ni accents ; texte qui contient un terme du groupe', () => {
    expect(alternativesDeRecherche(groupes, 'REMUNERATION').map((a) => a.terme)).toEqual(['Paie'])
    expect(alternativesDeRecherche(groupes, 'migration du v360 en 2027').map((a) => a.terme)).toEqual(['CRM', 'base client', 'V360', 'relation client'])
  })
  it('un texte absent des groupes, ou seulement contenu dans un terme, ne ramène rien', () => {
    expect(alternativesDeRecherche(groupes, 'facturation')).toEqual([])
    expect(alternativesDeRecherche(groupes, 'base')).toEqual([])
  })
})
