import { describe, expect, it } from 'vitest'
import { scriptModele } from '../outillage/factices.ts'

const utilisateur = (texte: string) => [{ role: 'user', content: `<donnees>contexte</donnees>\n\n${texte}` }]
const appel = (texte: string) => scriptModele(utilisateur(texte)).appels?.[0]

describe('modèle factice du banc (script déterministe)', () => {
  it('création : une carte proposer_creation par titre cité entre guillemets', () => {
    expect(appel('Crée les initiatives « A », « B »')).toEqual({
      nom: 'proposer_creation',
      entree: { objets: [
        { cle: 'o1', type: 'initiative', champs: { titre: 'A', categorie: 'evolution', portefeuille: 'digital' } },
        { cle: 'o2', type: 'initiative', champs: { titre: 'B', categorie: 'evolution', portefeuille: 'digital' } },
      ] },
    })
  })

  it('masse sur les identifiants cités : priorité, démarrage, décalage, tag, portefeuille', () => {
    const segment = { genre: 'liste', ids: ['INI-011', 'INI-012'] }
    expect(appel('Passe en priorité P3 INI-011, INI-012')?.entree).toEqual({ segment, changements: [{ champ: 'priorite', valeur: 'P3' }] })
    expect(appel('Mets le démarrage à T1 2027 de INI-011, INI-012')?.entree).toEqual({ segment, changements: [{ champ: 'demarrage', valeur: 'T1 2027' }] })
    expect(appel('Décale d\'un trimestre le démarrage de INI-011, INI-012')?.entree).toEqual({ segment, changements: [{ champ: 'demarrage', regle: { genre: 'decalage', trimestres: 1 } }] })
    expect(appel('Ajoute le tag « Typologie : expérimentation » à INI-011, INI-012')?.entree).toEqual({ segment, changements: [{ champ: 'tags', valeur: 'Typologie : expérimentation' }], mode: 'ajouter' })
    expect(appel('Passe dans le portefeuille Numérique INI-011, INI-012')?.entree).toEqual({ segment, changements: [{ champ: 'portefeuille', valeur: 'Numérique' }] })
  })

  it('texte seul : « Ne rien changer », demande inconnue, résultat d\'outil en erreur', () => {
    expect(scriptModele(utilisateur('Ne rien changer'))).toEqual({ texte: 'Entendu, je ne prépare aucune modification.' })
    expect(scriptModele(utilisateur('Bonjour'))).toEqual({ texte: 'Je n\'ai pas compris la demande.' })
    expect(scriptModele([...utilisateur('x'), { role: 'tool', content: '{"ok":false,"erreur":{"code":"rien_a_modifier"}}' }]).texte).toContain('aucune modification')
  })

  it('objets proches : rappelle proposer_creation avec doublonsVus', () => {
    const entree = { objets: [{ cle: 'o1', type: 'initiative', champs: { titre: 'A' } }] }
    const r = scriptModele([
      ...utilisateur('Crée « A »'),
      { role: 'assistant', content: null, tool_calls: [{ id: 'x', type: 'function', function: { name: 'proposer_creation', arguments: JSON.stringify(entree) } }] },
      { role: 'tool', content: '{"ok":true,"donnee":{"statut":"objets_proches"}}' },
    ])
    expect(r.appels?.[0]).toEqual({ nom: 'proposer_creation', entree: { ...entree, doublonsVus: true } })
  })
})
