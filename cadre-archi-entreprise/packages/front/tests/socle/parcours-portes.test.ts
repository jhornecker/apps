import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref, watch } from 'vue'
import BlocsDecisionsSeance from '~/components/fiches/BlocsDecisionsSeance.vue'
import InitialiserDossierDecision from '~/components/fiches/InitialiserDossierDecision.vue'
import CarteRevue from '~/components/validation/CarteRevue.vue'
import DossierDecisionPorte from '~/components/validation/DossierDecisionPorte.vue'
import { creerI18n } from '~/i18n/options'
import type { GesteDecisionApi, SeanceGesteApi } from '~/api/instances.types'
import type { RevueApi } from '~/api/revues.types'
import { decisionRevue, PERMIS, revueB, volet } from './revues-fixtures'
import { transportMemoire, type TransportMemoire } from './transport-memoire'

// UX-E35-P6 : le parcours des portes A et B branché sur les vraies commandes (plus de lecture du titre, plus de « Simulé »).
const socle = Object.fromEntries(Object.entries(import.meta.glob<{ default: object }>('../../app/components/socle/*.vue', { eager: true })).map(([c, m]) => [c.split('/').pop()?.replace('.vue', '') ?? c, m.default]))
const NuxtLink = defineComponent({ props: { to: { type: [String, Object], default: '#' } }, setup: (p, { slots }) => () => h('a', { href: typeof p.to === 'string' ? p.to : '#' }, slots['default']?.()) })
const global = () => ({ plugins: [creerI18n()], components: { ...socle, NuxtLink } })

const dossier = { complet: false, presents: 1, attendus: 3, manquants: [] }
const point = (decision: string, titre: string, categorie: 'design_authority' | 'porte_a' | 'porte_b' | 'autres') => ({
  decision, titre, statut: 'soumise', categorie, ordre: 1, dureeMin: 20, issue: null, optionRetenue: null, dossier, options: [], application: null,
})
const seance = (points: ReturnType<typeof point>[]): SeanceGesteApi => ({
  revue: 'INS-01', titre: 'Comité', statut: 'planifiee', date: '2027-01-21', demarreeLe: null, dureeMin: 120, animateur: null, points,
  avancement: { rendus: 0, total: points.length }, dureePoints: 20, depassement: null, peutDemarrer: false, peutRendre: false, aVenir: false,
})
const geste = (surcharge: Partial<GesteDecisionApi> = {}): GesteDecisionApi => ({
  id: 'DEC-037', titre: 'Porte B', statut: 'brouillon', decideur: null, nature: null, ecartJours: null, optionRetenue: null, options: [], aujourdhui: [], dossier,
  seance: { id: 'INS-01', typeInstance: 'comite_investissement', date: '2027-01-21', statut: 'planifiee', jours: 30 },
  seancesPossibles: [
    { id: 'INS-01', typeInstance: 'comite_investissement', date: '2027-01-21', statut: 'planifiee', jours: 30 },
    { id: 'INS-04', typeInstance: 'comite_investissement', date: '2027-02-18', statut: 'planifiee', jours: 58 },
  ],
  proposer: { permis: true, raison: null }, document: null, aSavoir: { initiatives: [], comparable: null },
  peutRendre: { permis: false, raison: 'etat', auNomDuDecideur: false }, gestes: { definirCriteres: { permis: false, raison: 'role', max: 12 }, rouvrir: { permis: false, raison: 'etat' }, rattacher: { permis: false, raison: 'type', revues: [] } }, empreintes: {}, application: null, ...surcharge,
})

let transport: TransportMemoire
const installer = (reponses: Record<string, unknown>): void => {
  transport = transportMemoire(reponses)
  vi.stubGlobal('useApi', () => transport)
}
const espaces = (t: string): string => t.replaceAll(/[\u202f\u00a0]/g, ' ')
const appels = (): string[] => transport.appels.map((a) => `${a.methode} ${a.chemin}`)

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('watch', watch)
  vi.stubGlobal('useFormat', () => ({ date: (d: string) => d }))
  vi.stubGlobal('useSession', () => ({ aRole: () => true }))
})
afterEach(() => { vi.unstubAllGlobals() })

describe('séance : blocs par catégorie servie et « Replanifier »', () => {
  const monter = async () => {
    const w = mount(BlocsDecisionsSeance, { props: { revue: 'INS-01', cle: 'a', retrait: true, occupe: false }, global: global() })
    await flushPromises()
    return w
  }
  it('range chaque point par `categorie`, jamais par son titre', async () => {
    installer({
      'instances/INS-01/seance': seance([point('DEC-037', 'Lancement entrepôt', 'porte_b'), point('DEC-040', 'Porte B · titre trompeur', 'autres'), point('ADR-002', 'Avis', 'design_authority')]),
    })
    const w = await monter()
    expect(w.find('[data-type="porte_b"]').text()).toContain('DEC-037')
    expect(w.find('[data-type="porte_b"]').text()).not.toContain('DEC-040')
    expect(w.find('[data-type="autres"]').text()).toContain('DEC-040')
    expect(w.find('[data-type="design_authority"]').text()).toContain('ADR-002')
    expect(w.find('[data-type="porte_a"]').text()).toContain('Aucune décision de ce type')
  })
  it('« Démarrer » reste actif avant la date de la séance : la date prévue est seulement rappelée', async () => {
    installer({ 'instances/INS-01/seance': { ...seance([point('ADR-002', 'Avis', 'design_authority')]), peutDemarrer: true, aVenir: true } })
    const w = await monter()
    expect(w.find('[data-testid="demarrer-seance"]').attributes('disabled')).toBeUndefined()
    expect(w.find('[data-testid="demarrage-a-venir"]').text()).toContain('prévue le')
    expect(w.find('[data-testid="blocs-decisions-seance"]').text()).toContain('ADR-002')
  })
  it('M2 : le jour venu, « Démarrer » est actif', async () => {
    installer({ 'instances/INS-01/seance': { ...seance([point('ADR-002', 'Avis', 'design_authority')]), peutDemarrer: true, aVenir: false } })
    const w = await monter()
    expect(w.find('[data-testid="demarrer-seance"]').attributes('disabled')).toBeUndefined()
  })
  it('« Replanifier » propose les séances servies par le geste de la décision et appelle `replanifierPoint` (toute décision)', async () => {
    installer({ 'instances/INS-01/seance': seance([point('ADR-002', 'Avis', 'design_authority')]), 'decisions/ADR-002/geste': geste({ id: 'ADR-002' }), 'commandes/replanifierPoint': {} })
    const w = await monter()
    await w.findAll('button').find((b) => b.text() === 'Inscrire à une autre séance')?.trigger('click')
    await flushPromises()
    const choix = w.findAll('[data-testid="replanifier-vers"]')
    expect(choix).toHaveLength(1)
    await choix[0]?.trigger('click')
    await flushPromises()
    expect(appels()).toContain('POST commandes/replanifierPoint')
    expect(transport.appels.find((a) => a.chemin === 'commandes/replanifierPoint')?.corps).toEqual({ decision: 'ADR-002', de: 'INS-01', vers: 'INS-04' })
    expect(appels().some((a) => a.includes('modifierRevue'))).toBe(false)
    expect(w.emitted('change')).toHaveLength(1)
  })
})

describe('dossier de décision : initialisation, scénarios proposés, « Proposer »', () => {
  const vue = (surcharge = {}) => decisionRevue({ decision: { id: 'DEC-037', statut: 'brouillon', titre: 'Lancement' }, ...surcharge })
  const monter = async (reponses: Record<string, unknown> = {}, surcharge = {}) => {
    installer({ 'decisions/DEC-037/geste': geste(), ...reponses })
    const w = mount(InitialiserDossierDecision, { props: { vue: vue(surcharge) }, global: global() })
    await flushPromises()
    return w
  }
  it('plus de texte « Simulé » ni de bouton « Enregistrer le dossier » ; « Proposer » est monté dans l\'en-tête de la fiche', async () => {
    const w = await monter()
    expect(w.text()).not.toMatch(/Simulé|Enregistrer le dossier/)
    expect(w.find('[data-testid="enregistrer-dossier"]').exists()).toBe(false)
    expect(w.find('[data-testid="proposer-decision"]').exists()).toBe(false)
  })
  it('l\'échange avec l\'assistant demande des scénarios (source échange) : rien n\'est écrit avant le clic', async () => {
    const proposition = { source: 'echange', degrade: false, scenarios: [
      { titre: 'Lancer le socle seul', resume: 'Premier lot', montant: 180000, dureeTrimestres: 1, lots: ['INI-007-L1'], refus: null },
      { titre: 'Tout lancer', resume: '', montant: null, dureeTrimestres: null, lots: ['INI-007-L9'], refus: 'lot_inconnu' },
    ] }
    const w = await monter({ 'commandes/proposerScenariosDossier': proposition, 'commandes/definirOptionsDecision': {} })
    await w.findAll('button').find((b) => b.text() === 'Proposer avec l\'assistant')?.trigger('click')
    await flushPromises()
    await w.find('textarea').setValue('Deux scénarios : le socle seul, ou tout.')
    await w.findAll('button').find((b) => b.text() === 'Envoyer')?.trigger('click')
    await flushPromises()
    expect(transport.appels.find((a) => a.chemin === 'commandes/proposerScenariosDossier')?.corps).toEqual({ decision: 'DEC-037', source: 'echange', message: 'Deux scénarios : le socle seul, ou tout.' })
    expect(appels().some((a) => a.includes('definirOptionsDecision'))).toBe(false)
    const panneau = w.find('[data-testid="propositions-scenarios"]')
    expect(panneau.text()).toContain('Lancer le socle seul')
    expect(panneau.text()).toContain('Refusé par les contrôles')
    // Le scénario refusé ne se garde pas.
    expect((panneau.findAll('input[type="checkbox"]')[1]?.element as HTMLInputElement).disabled).toBe(true)
    await w.find('[data-testid="ecrire-scenarios"]').trigger('click')
    await flushPromises()
    const corps = transport.appels.find((a) => a.chemin === 'commandes/definirOptionsDecision')?.corps as { decision: string; options: { id?: string; titre: string; origine?: string }[] }
    expect(corps.decision).toBe('DEC-037')
    // Les options déjà au dossier sont gardées, le scénario retenu s'ajoute (origine assistant), celui refusé n'est pas écrit.
    expect(corps.options.map((o) => o.titre)).toEqual(['Demande du projet', 'Phase 1 seulement', 'Lancer le socle seul'])
    expect(corps.options[2]).toMatchObject({ origine: 'assistant', demande: { perimetre: { portee: 'lots', lots: ['INI-007-L1'] }, ecart: { montant: 180000, dureeTrimestres: 1 } } })
    expect(w.find('[data-testid="propositions-scenarios"]').exists()).toBe(false)
  })
  it('mode dégradé : « saisissez les scénarios à la main », rien à écrire', async () => {
    const w = await monter({ 'commandes/proposerScenariosDossier': { source: 'echange', degrade: true, scenarios: [] } })
    await w.findAll('button').find((b) => b.text() === 'Proposer avec l\'assistant')?.trigger('click')
    await flushPromises()
    await w.find('textarea').setValue('Contexte')
    await w.findAll('button').find((b) => b.text() === 'Envoyer')?.trigger('click')
    await flushPromises()
    expect(w.find('[data-testid="propositions-degrade"]').text()).toContain('saisissez les scénarios à la main')
    expect(w.find('[data-testid="ecrire-scenarios"]').exists()).toBe(false)
  })
  it('le dépôt d\'un PPTX l\'attache à la décision (base64) puis demande les scénarios (source pptx)', async () => {
    const w = await monter({
      'commandes/deposerDossierPresente': { piece: { nom: 'dossier.pptx' }, passages: 4 },
      'commandes/proposerScenariosDossier': { source: 'pptx', degrade: false, scenarios: [{ titre: 'Scénario du deck', resume: '', montant: null, dureeTrimestres: null, lots: [], refus: null }] },
    })
    const fichier = new File([new Uint8Array([80, 75, 3, 4])], 'dossier.pptx')
    await w.find('[data-testid="ouvrir-depot"]').trigger('click')
    ;(w.findComponent({ name: 'ZoneDepot' }).vm as unknown as { $emit: (e: string, f: File[]) => void }).$emit('fichiers', [fichier])
    await flushPromises()
    expect(transport.appels.find((a) => a.chemin === 'commandes/deposerDossierPresente')?.corps).toEqual({ decision: 'DEC-037', nom: 'dossier.pptx', contenuBase64: btoa(String.fromCodePoint(80, 75, 3, 4)) })
    expect(transport.appels.find((a) => a.chemin === 'commandes/proposerScenariosDossier')?.corps).toEqual({ decision: 'DEC-037', source: 'pptx', piece: 'dossier.pptx' })
    expect(w.find('[data-testid="propositions-scenarios"]').text()).toContain('Scénario du deck')
    expect(appels().some((a) => a.includes('definirOptionsDecision'))).toBe(false)
  })
  it('« Replanifier » du dossier : `replanifierPoint` depuis la séance où la décision est inscrite', async () => {
    const w = await monter({ 'commandes/replanifierPoint': {} }, { revue: revueB({ seance: { id: 'INS-01', typeInstance: 'comite_investissement', date: '2027-01-21', statut: 'planifiee', jours: 30 } }) })
    await w.findAll('button').find((b) => b.text() === 'Inscrire à une autre séance')?.trigger('click')
    await w.find('[role="menuitem"]').trigger('click')
    await flushPromises()
    expect(transport.appels.find((a) => a.chemin === 'commandes/replanifierPoint')?.corps).toEqual({ decision: 'DEC-037', de: 'INS-01', vers: 'INS-04' })
  })
  it('le dossier présenté déposé se télécharge par le lien du BFF', async () => {
    const document = { format: 'PPTX' as const, par: 'a.durand', le: '2027-01-10', nature: 'fichier' as const, chemin: 'x' }
    const w = await monter({ 'decisions/DEC-037/geste': geste({ document: { nature: 'fichier', nom: 'dossier.pptx', par: 'a.durand', le: '2027-01-10' } }) }, { document })
    const lien = w.find('a[download]')
    expect(lien.attributes('href')).toBe('/api/decisions/DEC-037/presented-file')
    expect(w.text()).toContain('dossier.pptx')
  })
})

describe('porte tranchée : téléchargement, budget validé lu dans l\'instantané, réouverture', () => {
  const tranchee = (surcharge: Partial<RevueApi> = {}): RevueApi => revueB({
    id: 'REV-B1', type: 'b', etat: 'franchie', issue: 'go_partiel', trancheeLe: '2027-01-21', decision: { id: 'DEC-037', statut: 'acceptee', titre: 'Lancement' },
    instantane: {
      figeLe: '2027-01-21', attendus: [], perimetre: { portee: 'initiative' }, maturite: 'macro', avis: null, decision: 'DEC-037', decideur: null, optionRetenue: 'O2', nature: 'supplementaire',
      volet: volet({ avant: { montant: 1_200_000, dureeTrimestres: 4 }, accorde: { ecart: { montant: 180_000, dureeTrimestres: 1 }, enTotalite: false }, apres: { montant: 1_380_000, dureeTrimestres: 5 }, decision: 'valide_en_partie' }),
    },
    gestes: { ...revueB().gestes, telechargerDossier: { ...PERMIS, decision: 'DEC-037' }, rouvrir: { ...PERMIS, decision: 'DEC-037' } }, ...surcharge,
  })
  const monter = (revue: RevueApi) => mount(CarteRevue, { props: { revue, occupe: false, lots: [], budgetVisible: true }, global: global(), attachTo: document.body })
  it('le bloc « Budget validé » affiche les montants de l\'instantané (déjà accordé, demande accordée, budget du projet)', () => {
    installer({})
    const w = monter(tranchee())
    expect(espaces(w.find('[data-testid="budget-deja"]').text())).toContain('1 200 k€ · 4 trimestres')
    expect(espaces(w.find('[data-testid="budget-accorde"]').text())).toContain('180 k€ · 1 trimestre')
    expect(espaces(w.find('[data-testid="budget-projet"]').text())).toContain('1 380 k€ · 5 trimestres')
    expect(w.text()).not.toContain('Simulé')
  })
  it('sans demande accordée (refus), la demande tient lieu de montant accordé', () => {
    installer({})
    const base = tranchee()
    const w = monter(tranchee({ instantane: base.instantane === null ? null : { ...base.instantane, volet: volet({ accorde: null }) } }))
    expect(w.find('[data-testid="budget-accorde"]').text()).toContain('300')
  })
  it('« Télécharger le dossier de choix » est un lien de téléchargement sur une porte tranchée ; sans dossier, grisé avec sa raison', () => {
    installer({})
    const w = monter(tranchee())
    expect(w.find('a[download]').attributes('href')).toBe('/api/decisions/DEC-037/presented-file')
    const sans = monter(tranchee({ gestes: { ...tranchee().gestes, telechargerDossier: { permis: false, raison: 'aucun_dossier', decision: null } } }))
    expect(sans.find('a[download]').exists()).toBe(false)
    expect(sans.find('button[data-raison="aucun_dossier"]').exists()).toBe(true)
  })
  it('« Rouvrir sur demande » exige un motif, appelle `rouvrirPorte` et le dit', async () => {
    installer({ 'commandes/rouvrirPorte': { id: 'DEC-050' } })
    const w = monter(tranchee())
    await w.findAll('button').find((b) => b.text() === 'Rouvrir sur demande')?.trigger('click')
    await flushPromises()
    expect(w.text()).not.toContain('Simulé')
    const bouton = document.querySelector('[data-testid="dialogue-rouvrir"] button[type="submit"]') as HTMLButtonElement
    expect(bouton.disabled).toBe(true)
    const motif = document.querySelector('[data-testid="motif-rouvrir"]') as HTMLTextAreaElement
    motif.value = 'Le périmètre a changé'
    motif.dispatchEvent(new Event('input'))
    await flushPromises()
    bouton.click()
    await flushPromises()
    expect(transport.appels.find((a) => a.chemin === 'commandes/rouvrirPorte')?.corps).toEqual({ decision: 'DEC-037', motif: 'Le périmètre a changé' })
    expect(w.emitted('rouverte')).toEqual([['DEC-050']])
    w.unmount()
  })
  it('geste « rouvrir » refusé : bouton grisé avec sa raison', () => {
    installer({})
    const w = monter(tranchee({ gestes: { ...tranchee().gestes, rouvrir: { permis: false, raison: 'decision_ouverte', decision: 'DEC-037' } } }))
    expect(w.find('button[data-raison="decision_ouverte"]').attributes('aria-disabled')).toBe('true')
  })
  it('les réouvertures passées sont listées : ancienne décision, issue, date, motif', () => {
    installer({})
    const w = monter(tranchee({ reouvertures: [{ le: '2027-03-02', par: 'a.durand', motif: 'Budget revu', ancienne: 'DEC-031', issue: 'go', instantane: null }] }))
    const ligne = w.find('[data-testid="reouvertures"] li')
    expect(ligne.text()).toContain('DEC-031')
    expect(ligne.text()).toContain('Go')
    expect(ligne.text()).toContain('2027-03-02')
    expect(ligne.text()).toContain('Budget revu')
    expect(tranchee().reouvertures).toEqual([])
    expect(monter(tranchee()).find('[data-testid="reouvertures"]').exists()).toBe(false)
  })
  it('un dossier présenté qui est un lien https s\'ouvre par ce lien, dans un autre onglet', async () => {
    installer({ 'decisions/DEC-037/geste': geste({ document: { nature: 'lien', url: 'https://documents.exemple.fr/dossier.pdf', libelle: 'Dossier', par: 'a.durand', le: '2027-01-10' } }) })
    const w = monter(tranchee())
    await flushPromises()
    const lien = w.find('[data-testid="telecharger-dossier"]')
    expect(lien.attributes('href')).toBe('https://documents.exemple.fr/dossier.pdf')
    expect(lien.attributes('rel')).toBe('noopener noreferrer')
    expect(lien.attributes('download')).toBeUndefined()
  })
  it('porte A tranchée : pas de budget validé, mais le dossier et la réouverture', () => {
    installer({})
    const w = monter(tranchee({ type: 'a' }))
    expect(w.find('[data-testid="budget-valide"]').exists()).toBe(false)
    expect(w.find('a[download]').exists()).toBe(true)
  })
  it('porte ouverte : le téléchargement suit le geste, même sans dossier finalisé', async () => {
    installer({ 'decisions/DEC-037/geste': geste() })
    const ouverte = revueB({ decision: { id: 'DEC-037', statut: 'brouillon', titre: 'Lancement' }, gestes: { ...revueB().gestes, telechargerDossier: { ...PERMIS, decision: 'DEC-037' } } })
    const w = mount(DossierDecisionPorte, { props: { revue: ouverte, occupe: false }, global: global() })
    await flushPromises()
    expect(w.find('a[download]').attributes('href')).toBe('/api/decisions/DEC-037/presented-file')
  })
})
