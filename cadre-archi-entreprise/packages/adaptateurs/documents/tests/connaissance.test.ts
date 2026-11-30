import { describe, expect, it } from 'vitest'
import { BaseConnaissanceDocs, creerBaseConnaissance, decouperSections } from '../src/index.ts'

const DOC = [
  '# Spéc',
  'Intro.',
  '## Écrans',
  '### 3. Initiatives',
  'Une initiative passe de brouillon à en instruction puis décidée.',
  '### 9. Capacités métier',
  'La carte des capacités affiche zone, quartier, îlot et capacité métier.',
  '## Rôles',
  'Les rôles sont architecte, décideur, porteur et lecteur.',
  '```',
  '# ceci est du code, pas un titre',
  '```',
].join('\n')

describe('decouperSections', () => {
  it('découpe par titres en gardant le chemin des titres parents, sans prendre le code pour un titre', () => {
    const s = decouperSections('doc.md', DOC)
    expect(s.map((x) => x.section)).toEqual(['Spéc', 'Spéc › Écrans › 3. Initiatives', 'Spéc › Écrans › 9. Capacités métier', 'Spéc › Rôles'])
    expect(s[3]?.texte).toContain('ceci est du code')
  })
})

describe('BaseConnaissanceDocs', () => {
  const base = new BaseConnaissanceDocs([{ nom: 'doc.md', texte: DOC }])
  it('trouve la section pertinente, sans accents, avec sa source', () => {
    const r = base.rechercher('Comment passe une initiative en instruction ?', 4)
    expect(r[0]).toMatchObject({ source: 'doc.md', section: 'Spéc › Écrans › 3. Initiatives' })
    expect(base.rechercher('carte des capacites', 4)[0]?.section).toContain('Capacités métier')
  })
  it('ne rend rien quand la documentation ne dit rien', () => {
    expect(base.rechercher('recette du couscous', 4)).toEqual([])
    expect(base.rechercher('le la les', 4)).toEqual([])
  })
  it('plafonne le nombre d\'extraits', () => {
    const deux = new BaseConnaissanceDocs([{ nom: 'a.md', texte: DOC }, { nom: 'b.md', texte: DOC }])
    expect(deux.rechercher('rôles architecte lecteur', 5)).toHaveLength(2)
    expect(deux.rechercher('rôles architecte lecteur', 1)).toHaveLength(1)
  })
})

describe('base empaquetée à la construction', () => {
  const base = creerBaseConnaissance()
  it('répond sur le classement TIME avec la spécification', () => {
    const r = base.rechercher('À quoi sert le classement TIME des applications ?', 4)
    expect(r.length).toBeGreaterThan(0)
    expect(r.some((e) => e.source === 'docs/spec.md')).toBe(true)
  })
  it('contient le métamodèle généré depuis le domaine', () => {
    const r = base.rechercher('quels liens relient une initiative à un gap (vise)', 6)
    expect(r.some((e) => e.source === 'métamodèle (domaine)' || e.source === 'docs/spec.md')).toBe(true)
    expect(base.rechercher('cycle de vie statuts adr brouillon propose accepte', 6).some((e) => e.source === 'métamodèle (domaine)')).toBe(true)
  })
  it('dit qu\'il ne sait pas sur un sujet absent', () => {
    expect(base.rechercher('quelle est la météo à Lyon demain', 4)).toEqual([])
  })
})
