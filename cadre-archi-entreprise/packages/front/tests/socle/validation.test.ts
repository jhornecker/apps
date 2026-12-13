import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
// Les documents de gouvernance (simulés en maquette, `mep.test.ts`) ont leur propre appel : on les écarte de ces tests de l'onglet.
vi.mock('~/components/mep/DocumentsGouvernance.vue', () => ({ default: { template: '<div />' } }))
import AlertesValidation from '~/components/validation/AlertesValidation.vue'
import OngletValidation from '~/components/validation/OngletValidation.vue'
import ParcoursValidation from '~/components/validation/ParcoursValidation.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import { avisManquant, couleurAvis, couleurEtatPorte, symboleAttendu, type PorteApi, type ValidationApi } from '~/utils/validation'
import { couleurNiveauAlerte } from '~/utils/statuts'

const i18n = creerI18n()

const PERMIS = { permis: true, raison: null }
const issues = (codes: string[]) => codes.map((issue) => ({ issue, geste: PERMIS }))
const porteA = (surcharge: Partial<PorteApi> = {}): PorteApi => ({
  code: 'a', libelle: 'Opportunité', etat: 'franchie', issue: 'go', issuesPermises: ['go', 'ajourne', 'no_go'], proposer: PERMIS, issuesProposables: issues(['go', 'ajourne', 'no_go']), prevue: '2026-09-15', franchieLe: '2026-09-15', instance: 'comite_portefeuille',
  decision: 'DEC-031', decisionOuverte: null,
  attendus: [{ code: 'valeur', statut: 'fourni', calcule: true, note: null }, { code: 'macro_chiffrage', statut: 'partiel', calcule: false, note: 'Taille L' }],
  score: { fournis: 1, total: 2, pourcent: 50 }, avis: null, ...surcharge,
})
const porteB = (surcharge: Partial<PorteApi> = {}): PorteApi => ({
  code: 'b', libelle: 'Lancement', etat: 'prevue', issue: null, issuesPermises: ['go', 'go_reserves', 'ajourne', 'no_go'], proposer: PERMIS, issuesProposables: issues(['go', 'go_reserves', 'ajourne', 'no_go']), prevue: '2027-06-10', franchieLe: null, instance: 'comite_dsi',
  decision: null, decisionOuverte: null,
  attendus: [{ code: 'cadrage', statut: 'fourni', calcule: false, note: null }, { code: 'hld', statut: 'non_demarre', calcule: false, note: null }],
  score: { fournis: 1, total: 2, pourcent: 50 },
  avis: { requis: true, decision: null, avis: null, demande: null, prochaineSeance: { id: 'REV-2027-01', date: '2027-01-12' } }, ...surcharge,
})
const donnees = (surcharge: Partial<ValidationApi> = {}): ValidationApi => ({
  initiative: 'INI-001', validation: 'avant_projet', modifiable: true,
  complexite: { valeur: 'complexe', proposee: 'complexe', validePar: 'a.durand', choix: ['simple', 'moyenne', 'complexe'] }, maturiteChiffrage: 'macro',
  parcours: [{ code: 'idee', etat: 'fait' }, { code: 'porte_a', etat: 'fait' }, { code: 'avant_projet', etat: 'courant' }, { code: 'porte_b', etat: 'a_venir' }, { code: 'construction', etat: 'a_venir' }, { code: 'livree', etat: 'a_venir' }],
  portes: [porteA(), porteB()],
  alertes: [{ code: 'porte_b_sans_avis', niveau: 'rouge' }, { code: 'chiffrage_non_ferme', niveau: 'orange' }],
  gouvernance: { etape: 'avant_projet', prochaine: { porte: 'b', date: '2027-06-10', jours: 190, pourcent: 50 }, meteo: 'orage', raison: 'alerte_rouge' },
  valeurDeclaree: { valeur: null, comptees: 0, total: 4, decrite: false },
  ...surcharge,
})

const monterAvec = (composant: object, props: object) =>
  mount(composant, { props, global: { plugins: [i18n], components: { Carte }, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, Chargement: true, Erreur: true } } })

describe('utilitaires de validation', () => {
  it('couleurs : porte franchie verte, prévue orange ; alerte rouge et orange ; avis ; symboles d\'attendu', () => {
    expect(['franchie', 'ajournee', 'refusee', 'prevue', 'a_preparer', 'x'].map(couleurEtatPorte)).toEqual(['conforme', 'attente', 'ecart', 'attente', 'attente', 'brouillon'])
    expect(['rouge', 'orange', 'x'].map(couleurNiveauAlerte)).toEqual(['ecart', 'attente', 'brouillon'])
    expect(['favorable', 'avec_reserves', 'defavorable'].map(couleurAvis)).toEqual(['conforme', 'attente', 'ecart'])
    expect(['fourni', 'partiel', 'non_demarre'].map(symboleAttendu)).toEqual(['coche', 'points', 'cercle'])
  })
  it('l\'avis est « manquant » quand il est requis, ni demandé ni rendu', () => {
    expect(avisManquant(porteB())).toBe(true)
    expect(avisManquant(porteB({ avis: { requis: true, decision: null, avis: null, demande: { id: 'DEC-040', statut: 'soumise' }, prochaineSeance: null } }))).toBe(false)
    expect(avisManquant(porteA())).toBe(false)
  })
})

describe('parcours et alertes', () => {
  it('parcours : six étapes, losanges des portes, étape courante signalée, porte franchie datée', () => {
    const w = monterAvec(ParcoursValidation, { parcours: donnees().parcours, portes: [porteA(), porteB()], maturite: 'macro' })
    const etapes = w.findAll('li.etape')
    expect(etapes).toHaveLength(6)
    expect(etapes.map((e) => e.find('strong').text())).toEqual(['Idée', 'Porte A', 'Avant-projet', 'Porte B', 'Construction', 'Livrée'])
    expect(etapes[2]?.attributes('aria-current')).toBe('step')
    expect(w.findAll('.marque.losange')).toHaveLength(2)
    expect(w.findAll('.marque.losange.plein')).toHaveLength(1)
    expect(etapes[1]?.text()).toContain('Franchie le')
    expect(etapes[1]?.text()).toContain('DEC-031')
    expect(etapes[2]?.text()).toContain('Cadrage en cours · 50 %')
    expect(etapes[3]?.text()).toContain('Prévue le')
    expect(w.text()).toContain('Confiance du chiffrage : macro (± 30 %)')
  })
  it('alertes : titre, niveau, explication ; rien n\'est bloqué ; état vide explicite', () => {
    const w = monterAvec(AlertesValidation, { alertes: [{ code: 'porte_b_sans_avis', niveau: 'rouge' }, { code: 'chiffrage_non_ferme', niveau: 'orange' }] })
    expect(w.findAll('li.alerte')).toHaveLength(2)
    expect(w.find('li.alerte--rouge').text()).toContain('Porte B sans avis de la Design Authority')
    expect(w.text()).toContain('Rien n\'est bloqué')
    const vide = monterAvec(AlertesValidation, { alertes: [] })
    expect(vide.text()).toContain('Aucune alerte de validation.')
    expect(vide.findAll('li.alerte')).toHaveLength(0)
  })
  it('un code d\'alerte inconnu s\'affiche tel quel, sans casser', () => {
    const w = monterAvec(AlertesValidation, { alertes: [{ code: 'futur', niveau: 'orange' }] })
    expect(w.find('li.alerte').text()).toContain('futur')
  })
})

describe('onglet Validation', () => {
  const lire = vi.fn()
  const ecrire = vi.fn<(url: string, methode: string, corps: unknown) => Promise<unknown>>(async () => ({ id: 'DEC-001' }))
  let roles: string[] = ['architecte']
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); roles = ['architecte']
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
    vi.stubGlobal('useFormat', () => ({ date: (iso: string) => { const [a, m, j] = iso.split('-'); return `${j}/${m}/${a}` } }))
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('affiche parcours, deux cartes de porte avec score et attendus, alertes ; aucune charge transverse sans l\'extension Capacité', async () => {
    lire.mockResolvedValue(donnees())
    const w = monterAvec(OngletValidation, { id: 'INI-001' })
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('objets/INI-001/validation')
    expect(w.text()).toContain('Porte A · Opportunité')
    expect(w.text()).toContain('Porte B · Lancement')
    expect(w.text()).toContain('1 / 2 attendus · 50 %')
    expect(w.text()).toContain('Valeur et ROI')
    expect(w.text()).toContain('Calculé')
    expect(w.text()).toContain('Taille L')
    expect(w.text()).toContain('Complexité : Complexe')
    expect(w.text()).toContain('Avis de la Design Authority')
    expect(w.text()).toContain('Non demandé')
    expect(w.text()).toContain('prochaine séance le 2027-01-12')
    expect(w.findAll('li.alerte')).toHaveLength(2)
    expect(w.text()).not.toMatch(/charge transverse de l'avant-projet|squad|capacité/i)
    expect(w.find('li.avis--manquant').exists()).toBe(true)
  })
  it('« Demander » l\'avis appelle la commande et relit l\'onglet', async () => {
    lire.mockResolvedValue(donnees())
    const w = monterAvec(OngletValidation, { id: 'INI-001' })
    await flushPromises()
    await w.find('li.avis button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/demanderAvisArchitecture', 'POST', { id: 'INI-001' })
    expect(lire).toHaveBeenCalledTimes(2)
    expect(w.text()).toContain('Avis demandé.')
  })
  it('« Préparer le dossier de porte » vise la porte non franchie, joint le pptx en brouillon et le dit ; mode dégradé signalé', async () => {
    lire.mockResolvedValue(donnees())
    ecrire.mockResolvedValueOnce({ degrade: false, version: 1, piece: { nom: 'dossier-porte-INI-001-b-v1.pptx' } })
    const w = monterAvec(OngletValidation, { id: 'INI-001' })
    await flushPromises()
    const bouton = w.find('button.geste--principal')
    expect(bouton.text()).toBe('Préparer le dossier de porte B')
    await bouton.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/preparerDossierPorte', 'POST', { initiative: 'INI-001', porte: 'b' })
    expect(w.text()).toContain('Dossier de porte B préparé : dossier-porte-INI-001-b-v1.pptx. Brouillon à valider')
    ecrire.mockResolvedValueOnce({ degrade: true, version: 2, piece: { nom: 'dossier-porte-INI-001-b-v2.pptx' } })
    await w.find('button.geste--principal').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('L\'assistant n\'est pas disponible')
  })
  it('pendant la construction du dossier : indicateur visible, bouton bloqué ; retiré à la fin', async () => {
    lire.mockResolvedValue(donnees())
    let fin: (v: unknown) => void = () => undefined
    ecrire.mockReturnValueOnce(new Promise((r) => { fin = r }))
    const w = monterAvec(OngletValidation, { id: 'INI-001' })
    await flushPromises()
    await w.find('button.geste--principal').trigger('click')
    await flushPromises()
    expect(w.find('p.encours').text()).toContain('Dossier de porte B en cours de construction')
    expect(w.find('button.geste--principal').attributes('disabled')).toBeDefined()
    fin({ degrade: false, version: 1, piece: { nom: 'dossier-porte-INI-001-b-v1.pptx' } })
    await flushPromises()
    expect(w.find('p.encours').exists()).toBe(false)
    expect(w.find('button.geste--principal').text()).toBe('Préparer le dossier de porte B')
  })
  it('porte A non franchie : le dossier préparé est celui de la porte A ; lecteur : aucun bouton de dossier', async () => {
    lire.mockResolvedValue(donnees({ portes: [porteA({ etat: 'a_preparer', issue: null, decision: null, franchieLe: null }), porteB()] }))
    const w = monterAvec(OngletValidation, { id: 'INI-001' })
    await flushPromises()
    expect(w.find('button.geste--principal').text()).toBe('Préparer le dossier de porte A')
    roles = ['lecteur']
    lire.mockResolvedValue(donnees({ modifiable: false }))
    const l = monterAvec(OngletValidation, { id: 'INI-001' })
    await flushPromises()
    expect(l.find('button.geste--principal').exists()).toBe(false)
  })
  it('proposer la décision d\'une porte : issue choisie parmi les issues paramétrées', async () => {
    lire.mockResolvedValue(donnees())
    const w = monterAvec(OngletValidation, { id: 'INI-001' })
    await flushPromises()
    const formulaire = w.findAll('form.proposer')
    expect(formulaire).toHaveLength(1)
    expect(formulaire[0]?.findAll('option').map((o) => o.text())).toEqual(['À fixer par l\'instance', 'Go', 'Go avec réserves', 'Ajourné', 'No-go'])
    await formulaire[0]?.find('select').setValue('go_reserves')
    await formulaire[0]?.trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/proposerPorte', 'POST', { id: 'INI-001', porte: 'b', issue: 'go_reserves' })
    expect(w.text()).toContain('Décision de porte créée en brouillon : DEC-001.')
  })
  it('déclarer un attendu et la date prévue envoie la commande ; un attendu calculé n\'a pas de sélecteur', async () => {
    lire.mockResolvedValue(donnees({ portes: [porteA({ etat: 'a_preparer', issue: null, decision: null, franchieLe: null }), porteB()] }))
    const w = monterAvec(OngletValidation, { id: 'INI-001' })
    await flushPromises()
    const cartes = w.findAll('section.porte')
    expect(cartes[0]?.findAll('select').length).toBe(1 + 1)
    await cartes[1]?.findAll('ul.attendus select')[1]?.setValue('partiel')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/renseignerAttendu', 'POST', { id: 'INI-001', porte: 'b', code: 'hld', statut: 'partiel' })
    await cartes[1]?.find('input[type="date"]').setValue('2027-07-01')
    await cartes[1]?.find('input[type="date"]').trigger('change')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/planifierPorte', 'POST', { id: 'INI-001', porte: 'b', prevue: '2027-07-01' })
  })
  it('lecteur : rien à modifier (ni sélecteur, ni bouton, ni date) ; le serveur dit « non modifiable » et refuse le geste de proposition', async () => {
    roles = ['lecteur']
    const refuse = { proposer: { permis: false, raison: 'role' as const } }
    lire.mockResolvedValue(donnees({ modifiable: false, portes: [porteA(refuse), porteB(refuse)] }))
    const w = monterAvec(OngletValidation, { id: 'INI-001' })
    await flushPromises()
    expect(w.findAll('select')).toHaveLength(0)
    expect(w.findAll('button')).toHaveLength(0)
    expect(w.findAll('input')).toHaveLength(0)
    expect(w.text()).toContain('Porte B · Lancement')
  })
  it('porteur : peut demander l\'avis et déclarer, mais ne propose pas la décision de porte (geste refusé par le serveur, rôle)', async () => {
    roles = ['porteur']
    lire.mockResolvedValue(donnees({ portes: [porteA(), porteB({ proposer: { permis: false, raison: 'role' } })] }))
    const w = monterAvec(OngletValidation, { id: 'INI-001' })
    await flushPromises()
    expect(w.find('li.avis button').exists()).toBe(true)
    expect(w.find('form.proposer').exists()).toBe(false)
  })
  it('complexité : proposition de l\'assistant en brouillon préremplie, validation humaine ; assistant indisponible : message', async () => {
    lire.mockResolvedValue(donnees({ complexite: { valeur: null, proposee: null, validePar: null, choix: ['simple', 'moyenne', 'complexe'] } }))
    ecrire.mockResolvedValueOnce({ propose: 'moyenne', justification: 'Deux intégrations.', mode: 'propose' })
    const w = monterAvec(OngletValidation, { id: 'INI-001' })
    await flushPromises()
    expect(w.text()).toContain('Complexité non renseignée')
    const boutons = w.findAll('form.complexite button')
    await boutons[1]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/proposerComplexite', 'POST', { id: 'INI-001' })
    expect(w.text()).toContain('Deux intégrations.')
    await w.find('form.complexite').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/validerComplexite', 'POST', { id: 'INI-001', complexite: 'moyenne' })
    ecrire.mockResolvedValueOnce({ propose: null, justification: null, mode: 'indisponible' })
    await boutons[1]?.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('L\'assistant n\'est pas disponible')
  })
  it('un refus du serveur s\'affiche avec son message, rien n\'est perdu', async () => {
    lire.mockResolvedValue(donnees())
    ecrire.mockRejectedValueOnce({ data: { code: 'validation', detail: 'avis_deja_demande' }, statusCode: 400 })
    const w = monterAvec(OngletValidation, { id: 'INI-001' })
    await flushPromises()
    await w.find('li.avis button').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.text()).toContain('Porte B · Lancement')
  })
})
