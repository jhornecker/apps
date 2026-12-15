import { describe, expect, it } from 'vitest'
import { creerApiRevues, PREFIXES, urlDossierPresente } from '~/api/revues'
import { transportMemoire } from '../socle/transport-memoire'

const resume = (t: ReturnType<typeof transportMemoire>): string[] => t.appels.map((a) => `${a.methode} ${a.chemin}`)

describe('client revues d\'engagement', () => {
  it('lectures : revues d\'une initiative et revue d\'une décision de comité, identifiants encodés', async () => {
    const t = transportMemoire()
    const api = creerApiRevues(t)
    await api.lireRevues({ id: 'INI-001' })
    await api.lireDecisionRevue({ decision: 'DEC-037' })
    await api.lireDecisionRevue({ decision: 'a/b' })
    expect(resume(t)).toEqual(['GET initiatives/INI-001/reviews', 'GET decisions/committee/DEC-037/review', 'GET decisions/committee/a%2Fb/review'])
    expect(PREFIXES).toEqual(['decisions/committee/'])
  })
  it('une fonction par commande, chacune passe par le catalogue des commandes', async () => {
    const t = transportMemoire()
    const api = creerApiRevues(t)
    await api.preparerRevue({ id: 'INI-001', type: 'b' })
    await api.modifierRevue({ id: 'INI-001', revue: 'REV-1', seance: 'S-1' })
    await api.retirerRevue({ id: 'INI-001', revue: 'REV-1', motif: 'Doublon' })
    await api.renseignerAttendu({ id: 'INI-001', revue: 'REV-1', code: 'hld', statut: 'fourni' })
    await api.forcerAttendu({ id: 'INI-001', revue: 'REV-1', code: 'hld', motif: 'Reçu' })
    await api.demanderAvisArchitecture({ id: 'INI-001', revue: 'REV-1' })
    await api.proposerDecisionRevue({ id: 'INI-001', revue: 'REV-1', issue: 'go' })
    await api.definirOptionsDecision({ decision: 'DEC-037', options: [{ titre: 'Option A' }] })
    await api.definirDocumentDecision({ decision: 'DEC-037', document: null })
    await api.rendreDecisionRevue({ decision: 'DEC-037', optionRetenue: 'O1', choix: 'valide' })
    await api.deposerDossierPresente({ decision: 'DEC-037', nom: 'dossier.pptx', contenuBase64: 'AA==' })
    await api.rouvrirPorte({ decision: 'DEC-037', motif: 'Budget revu' })
    expect(t.appels.slice(-2)).toEqual([
      { methode: 'POST', chemin: 'commandes/deposerDossierPresente', corps: { decision: 'DEC-037', nom: 'dossier.pptx', contenuBase64: 'AA==' } },
      { methode: 'POST', chemin: 'commandes/rouvrirPorte', corps: { decision: 'DEC-037', motif: 'Budget revu' } },
    ])
    expect(urlDossierPresente({ decision: 'DEC-037' })).toBe('/api/decisions/DEC-037/presented-file')
    expect(urlDossierPresente({ decision: 'a/b' })).toBe('/api/decisions/a%2Fb/presented-file')
    expect(resume(t).slice(0, 10)).toEqual([
      'POST commandes/preparerRevue', 'POST commandes/modifierRevue', 'POST commandes/retirerRevue', 'POST commandes/renseignerAttenduRevue', 'POST commandes/forcerAttendu',
      'POST commandes/demanderAvisArchitectureRevue', 'POST commandes/proposerDecisionRevue', 'POST commandes/definirOptionsDecision', 'POST commandes/definirDocumentDecision',
      'POST commandes/rendreDecisionRevue',
    ])
  })
})

describe('client revues : critères libres et rattachement (UX-E36)', () => {
  it('envoie les trois commandes par leur nom', async () => {
    const t = transportMemoire()
    const api = creerApiRevues(t)
    await api.definirCriteresDecision({ decision: 'DEC-1', criteres: [{ libelle: 'Coût' }] })
    await api.rouvrirDecision({ decision: 'DEC-1', motif: 'fait nouveau' })
    await api.rattacherDecisionRevue({ decision: 'DEC-1', id: 'INI-1', revue: 'INI-1-E2' })
    expect(t.appels.map((a) => a.chemin)).toEqual(['commandes/definirCriteresDecision', 'commandes/rouvrirDecision', 'commandes/rattacherDecisionRevue'])
  })
})
