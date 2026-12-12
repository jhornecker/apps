import { describe, expect, it } from 'vitest'
import { creerApiObjets } from '~/api/objets'
import { transportMemoire } from '../socle/transport-memoire'

const resume = (t: ReturnType<typeof transportMemoire>): string[] => t.appels.map((a) => `${a.methode} ${a.chemin}`)

describe('client objets : lectures', () => {
  it('lit une fiche et ses annexes, identifiants encodés', async () => {
    const t = transportMemoire()
    const api = creerApiObjets(t)
    await api.lireFiche({ id: 'INI-001' })
    await api.lireFiche({ id: 'a/b' })
    await api.lireHistorique({ id: 'INI-001' })
    await api.lireHistorique({ id: 'INI-001', assistant: true })
    await api.lireAlertesRattachement({ id: 'INI-001' })
    await api.lireValidation({ id: 'INI-001' })
    await api.lireNiveauValeur({ id: 'INI-001' })
    await api.lireApercuValeur({ id: 'INI-001', requete: 'valeurMetier=3' })
    await api.lireGestesDecision({ id: 'DEC-001' })
    expect(resume(t)).toEqual([
      'GET objets/INI-001', 'GET objets/a%2Fb', 'GET objets/INI-001/historique', 'GET objets/INI-001/historique?canal=assistant',
      'GET objets/INI-001/alertes', 'GET objets/INI-001/validation', 'GET objets/INI-001/valeur/apercu', 'GET objets/INI-001/valeur/apercu?valeurMetier=3',
      'GET objets/DEC-001/decision/gestes',
    ])
  })

  it('liste un type d’objets : statut et filtres seulement s’ils sont donnés', async () => {
    const t = transportMemoire()
    const api = creerApiObjets(t)
    await api.listerObjets({ type: 'initiative' })
    await api.listerObjets({ type: 'regle', statut: 'active' })
    await api.listerObjets({ type: 'application', statut: '', filtres: { portefeuille: 'P 1', criticite: 'haute' } })
    expect(resume(t)).toEqual([
      'GET objets?type=initiative', 'GET objets?type=regle&statut=active', 'GET objets?type=application&portefeuille=P+1&criticite=haute',
    ])
  })

  it('cherche des références : types obligatoires, statuts, limite, séance et niveaux facultatifs, saisie encodée', async () => {
    const t = transportMemoire()
    const api = creerApiObjets(t)
    await api.listerReferences({ texte: '3 décembre', types: ['instance'], statuts: ['planifiee', 'ordre_du_jour_valide'], limite: 8 })
    await api.listerReferences({ texte: '', types: ['regle', 'gap'] })
    await api.listerReferences({ texte: '', types: ['capacite'], statuts: ['active'], niveaux: ['quartier'] })
    await api.listerReferences({ texte: 'x', types: ['instance'], statuts: [], pour: 'ordre_du_jour', niveaux: [] })
    expect(resume(t)).toEqual([
      'GET references?texte=3+d%C3%A9cembre&types=instance&statuts=planifiee%2Cordre_du_jour_valide&limite=8',
      'GET references?texte=&types=regle%2Cgap',
      'GET references?texte=&types=capacite&statuts=active&niveaux=quartier',
      'GET references?texte=x&types=instance&pour=ordre_du_jour',
    ])
  })

  it('recherche globale, carte des capacités', async () => {
    const t = transportMemoire()
    const api = creerApiObjets(t)
    await api.rechercher({ texte: 'portail 2' })
    await api.lireCarteCapacites()
    expect(resume(t)).toEqual(['GET recherche?texte=portail%202', 'GET carte-capacites'])
  })
})

describe('client objets : commandes', () => {
  it('envoie chaque commande en POST avec son corps tel quel', async () => {
    const t = transportMemoire({ 'commandes/creerGap': { id: 'GAP-001' }, 'exports/liste': { nom: 'a.csv', type: 'text/csv', contenuBase64: '', lignes: 0 } })
    const api = creerApiObjets(t)
    await api.gererLien({ id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-001' } })
    await api.modifierObjet({ id: 'INI-001', champs: { tags: ['a'] }, empreinte: 'e1' })
    await api.changerStatut({ id: 'INI-001', vers: 'validee' })
    await api.mettreAJourApplication({ id: 'APP-001', criticite: 'haute' })
    await api.joindreDocument({ id: 'INI-001', nom: 'a.md', contenuBase64: 'QQ==' })
    await api.ajouterCommentaire({ id: 'INI-001', texte: 'ok' })
    await api.noterValeur({ id: 'INI-001', taille: 3 })
    await api.repondreQualification({ id: 'INI-001', question: 'q1', reponse: null, source: 'humain', valide: true })
    expect(await api.creerGap({ titre: 'G' })).toEqual({ id: 'GAP-001' })
    await api.creerApplication({ titre: 'A' })
    await api.rattacherCapacite({ id: 'CAP-002', parent: 'CAP-001' })
    await api.supprimerCapacite({ id: 'CAP-002' })
    await api.exporterListe({ type: 'initiative', format: 'csv' })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/gererLien', { id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-001' } }],
      ['POST', 'commandes/modifierObjet', { id: 'INI-001', champs: { tags: ['a'] }, empreinte: 'e1' }],
      ['POST', 'commandes/changerStatut', { id: 'INI-001', vers: 'validee' }],
      ['POST', 'commandes/mettreAJourApplication', { id: 'APP-001', criticite: 'haute' }],
      ['POST', 'commandes/joindreDocument', { id: 'INI-001', nom: 'a.md', contenuBase64: 'QQ==' }],
      ['POST', 'commandes/ajouterCommentaire', { id: 'INI-001', texte: 'ok' }],
      ['POST', 'commandes/noterValeur', { id: 'INI-001', taille: 3 }],
      ['POST', 'commandes/repondreQualification', { id: 'INI-001', question: 'q1', reponse: null, source: 'humain', valide: true }],
      ['POST', 'commandes/creerGap', { titre: 'G' }],
      ['POST', 'commandes/creerApplication', { titre: 'A' }],
      ['POST', 'commandes/rattacherCapacite', { id: 'CAP-002', parent: 'CAP-001' }],
      ['POST', 'commandes/supprimerCapacite', { id: 'CAP-002' }],
      ['POST', 'exports/liste', { type: 'initiative', format: 'csv' }],
    ])
  })

  it('la validation d’une initiative : une fonction par commande', async () => {
    const t = transportMemoire()
    const api = creerApiObjets(t)
    await api.planifierPorte({ id: 'INI-001', porte: 'a', prevue: null })
    await api.renseignerAttendu({ id: 'INI-001', porte: 'a', code: 'c', statut: 'fourni' })
    await api.proposerPorte({ id: 'INI-001', porte: 'a', issue: 'franchie' })
    await api.demanderAvisArchitecture({ id: 'INI-001' })
    await api.proposerComplexite({ id: 'INI-001' })
    await api.validerComplexite({ id: 'INI-001', complexite: 'moyenne' })
    await api.preparerDossierPorte({ initiative: 'INI-001', porte: 'b' })
    expect(resume(t)).toEqual([
      'POST commandes/planifierPorte', 'POST commandes/renseignerAttendu', 'POST commandes/proposerPorte', 'POST commandes/demanderAvisArchitecture',
      'POST commandes/proposerComplexite', 'POST commandes/validerComplexite', 'POST commandes/preparerDossierPorte',
    ])
  })

  it('executerCommande envoie la commande nommée par la configuration, et rend sa réponse', async () => {
    const t = transportMemoire({ 'commandes/exporterSlideX': { nom: 's.pptx', type: 'x', contenuBase64: 'QQ==' } })
    const api = creerApiObjets(t)
    await api.executerCommande('reactiverInitiative', { initiative: 'INI-001' })
    await api.executerCommande('deciderAdr', { id: 'DEC-001', issue: 'accepte' })
    expect(await api.executerCommande<{ nom: string }>('exporterSlideX', {})).toMatchObject({ nom: 's.pptx' })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/reactiverInitiative', { initiative: 'INI-001' }],
      ['POST', 'commandes/deciderAdr', { id: 'DEC-001', issue: 'accepte' }],
      ['POST', 'commandes/exporterSlideX', {}],
    ])
  })
})
