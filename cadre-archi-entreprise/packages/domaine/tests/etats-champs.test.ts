import { describe, expect, it } from 'vitest'
import { etatsApplication, etatsInitiative, etatsSeance } from '../src/index.ts'

const rep = (o: object = {}) => ({ reponse: null, valide: false, trace: null, citation: null, ...o })
const ini = (q: Record<string, object>, extra: object = {}) => ({
  sponsor: null, categorie: 'evolution',
  qualification: { enjeu: rep(), sponsor: rep(), nature: rep(), perimetre: rep(), donnees: rep(), utilisateurs: rep(), realisation: rep(), integrations: rep(), contraintes: rep(), dureeDeVie: rep(), ...q },
  ...extra,
}) as never

describe('états des champs (UX-E32)', () => {
  it('qualification : vide, proposé (avec sa citation), saisi (avec sa trace), calculé (déduit non remplacé)', () => {
    const e = etatsInitiative(ini({
      enjeu: rep({ reponse: 'A', source: 'edb', citation: { source: 'edb.md', extrait: 'x' } }),
      perimetre: rep({ reponse: 'B', source: 'saisie', valide: true, trace: { par: 'a.durand', le: '2026-12-01', origine: 'personne' } }),
      donnees: rep({ reponse: 'C', source: 'edb', valide: true, trace: { par: 'a.durand', le: '2026-12-02', origine: 'assistant' } }),
    }))
    expect(e.enjeu).toMatchObject({ etat: 'propose', origine: 'assistant', source: { nom: 'edb.md' } })
    expect(e.perimetre).toMatchObject({ etat: 'saisi', par: 'a.durand', origine: 'personne' })
    expect(e.donnees).toMatchObject({ etat: 'saisi', origine: 'assistant' })
    expect(e.utilisateurs.etat).toBe('vide')
    expect(e.nature.etat).toBe('calcule')
  })
  it('application : avis saisi avec trace, avis proposé non écrit', () => {
    const a = { avisFonctionnel: { texte: 't', par: 'a.durand', le: '2026-12-03', origine: 'assistant' }, avisTechnique: null, criteres: {}, propositionsNotation: { avis: { fonctionnel: null, technique: 'proposé' } } } as never
    const e = etatsApplication(a)
    expect(e.avisFonctionnel).toMatchObject({ etat: 'saisi', origine: 'assistant', par: 'a.durand' })
    expect(e.avisTechnique).toMatchObject({ etat: 'propose' })
  })
  it('séance : compte rendu saisi, proposé ou vide', () => {
    expect(etatsSeance({ corps: 'Texte' } as never, null).compteRendu.etat).toBe('saisi')
    expect(etatsSeance({ corps: null } as never, '## Synthèse').compteRendu.etat).toBe('propose')
    expect(etatsSeance({ corps: '' } as never, null).compteRendu.etat).toBe('vide')
  })
})
