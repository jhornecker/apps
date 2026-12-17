import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CarteMasse from '~/components/chat/CarteMasse.vue'
import { creerI18n } from '~/i18n/options'
import type { PageLignesMasseApi } from '~/utils/chat'
import * as f from './masse-fixtures'

// UX-E13-L4 : la carte de masse (scénarios 17 à 22 de la maquette), montée sur les données générées par le serveur (jamais écrites à la main).
// Le front n'affiche que ce que le serveur rend : segment, consigne, total, alertes, lignes, bilan.

const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const global = () => ({ plugins: [creerI18n()], stubs })
/** Texte vu : espaces (insécables compris) réduits, la flèche « avant → après » entre deux espaces. */
const texte = (w: { text: () => string }): string => w.text().replace(/[\s\u00a0\u202f]+/g, ' ').replace(/ ?→ ?/g, ' → ').trim()
let lire = vi.fn()

beforeEach(() => {
  lire = vi.fn()
  vi.stubGlobal('useParametrage', () => ({ libelle: (c: string) => ({ digital: 'Digital', omnicanal: 'Omnicanal' })[c] ?? c, charger: async () => undefined }))
  vi.stubGlobal('useApi', () => ({ lire }))
})
afterEach(() => vi.unstubAllGlobals())

const monter = (proposition: typeof f.enAttente, occupe = false) =>
  mount(CarteMasse, { props: { proposition, conversation: 'CNV-0123456789ab', occupe }, global: global(), attachTo: document.body })
const lignes = (w: ReturnType<typeof monter>): string[][] => w.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((c) => texte(c)))
const bouton = (w: ReturnType<typeof monter>, libelle: string) => w.findAll('button').find((b) => b.text() === libelle)

describe('scénario 17 : l\'aperçu', () => {
  it('dit l\'état, le segment, la consigne et le total que rend le serveur', () => {
    const w = monter(f.enAttente)
    expect(w.attributes('aria-label')).toBe('Mise à jour en masse')
    expect(w.find('.etat').text()).toBe('En attente de votre « oui »')
    expect(w.find('.segment').text()).toBe('Initiatives · portefeuille Digital · 12 lignes')
    expect(w.find('.consigne').text()).toBe('Priorité → P2')
    expect(w.find('.total').text()).toBe('12 lignes · 9 modifiées · 2 inchangées · 1 refusées')
    w.unmount()
  })

  it('le tableau montre les refusées d\'abord (ordre servi), « avant → après », les inchangées discrètes, la raison', () => {
    const w = monter(f.enAttente)
    expect(w.findAll('th[scope=col]').map((h) => h.text())).toEqual(['Initiative', 'Priorité', 'Issue', 'Raison'])
    const l = lignes(w)
    expect(l[0]).toEqual(['INI-005SSO sur les applications SaaS', 'P1', 'Refusée', 'Statut final, non modifiable'])
    expect(l[1]).toEqual(['INI-101Portail partenaires', 'P3 → P2', 'Modifiée', ''])
    expect(l.at(-1)).toEqual(['INI-111Supervision applicative', 'P2', 'Inchangée', 'Déjà à cette valeur'])
    expect(w.find('a[href="/fiches/INI-005"]').exists()).toBe(true)
    expect(w.findAll('.valeurs.discret')).toHaveLength(2)
    w.unmount()
  })

  it('le filtre par issue montre les effectifs du serveur ; le nombre de lignes affichées est annoncé poliment', () => {
    const w = monter(f.enAttente)
    const groupe = w.find('[role=radiogroup]')
    expect(groupe.attributes('aria-label')).toBe('Filtrer les lignes par issue')
    expect(groupe.findAll('button').map((b) => b.text())).toEqual(['Toutes (12)', 'Modifiées (9)', 'Inchangées (2)', 'Refusées (1)'])
    expect(groupe.find('[aria-checked=true]').text()).toBe('Toutes (12)')
    const statut = w.find('.nombre')
    expect(statut.attributes('role')).toBe('status')
    expect(statut.attributes('aria-live')).toBe('polite')
    expect(statut.text()).toBe('12 lignes affichées')
    w.unmount()
  })

  it('les informations du serveur sont dites, sauf la consigne déjà écrite en clair ; « Oui, appliquer les 9 lignes » émet la confirmation', async () => {
    const w = monter(f.enAttente)
    const t = texte(w)
    expect(t).toContain('Le « oui » s\'applique à ces 12 lignes, même si la liste change d\'ici là.')
    expect(t).toContain('Les lignes refusées ne seront pas tentées.')
    expect(t).not.toContain('Consigne :')
    expect(w.find('ul.alertes').exists()).toBe(false)
    const oui = w.find('button.principal')
    expect(oui.text()).toBe('Oui, appliquer les 9 lignes')
    await oui.trigger('click')
    expect(w.emitted('confirmer')).toHaveLength(1)
    await bouton(w, 'Corriger')?.trigger('click')
    expect(w.emitted('corriger')).toHaveLength(1)
    w.unmount()
  })

  it('pendant l\'envoi du « oui », les boutons sont inactifs', () => {
    const w = monter(f.enAttente, true)
    expect(w.findAll('.actions button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    w.unmount()
  })

  it('l\'alerte agrégée est en tête de la carte (avant le segment) et le bouton devient « quand même »', () => {
    const w = monter(f.avecAlertePlafond)
    const alerte = w.find('ul.alertes')
    expect(alerte.attributes('aria-label')).toBe('Alertes')
    expect(alerte.text()).toBe('Le plafond de P1 du portefeuille Digital (3) serait dépassé : 14 P1 actives après cette mise à jour (9 de plus).')
    const ordre = w.findAll('.alertes, .segment').map((e) => e.classes()[0])
    expect(ordre).toEqual(['alertes', 'segment'])
    expect(w.find('button.principal').text()).toBe('Oui, appliquer quand même')
    w.unmount()
  })
})

describe('scénarios 19 et 20 : porteur et règle de calcul', () => {
  it('porteur : dix lignes refusées « Initiative d\'un autre porteur », deux modifiées', () => {
    const w = monter(f.porteur)
    expect(w.find('.total').text()).toBe('12 lignes · 2 modifiées · 0 inchangées · 10 refusées')
    const l = lignes(w)
    expect(l.slice(0, 10).every((x) => x[3] === 'Initiative d\'un autre porteur' && x[2] === 'Refusée')).toBe(true)
    expect(w.find('button.principal').text()).toBe('Oui, appliquer les 2 lignes')
    w.unmount()
  })

  it('pourcentage : la règle est dite, chaque ligne montre le montant avant et après, la ligne vide dit « rien à calculer »', () => {
    const w = monter(f.pourcentage)
    expect(texte(w.find('.consigne'))).toBe('Sous-enveloppes (capex) : +10 %')
    expect(w.findAll('th[scope=col]').map((h) => h.text())[1]).toBe('Sous-enveloppes')
    const l = lignes(w)
    expect(l.find((x) => x[0]?.startsWith('INI-101'))?.[1]).toBe('120 000 € → 132 000 €')
    expect(l.find((x) => x[0]?.startsWith('INI-111'))?.slice(2)).toEqual(['Inchangée', 'Rien à calculer (valeur vide)'])
    w.unmount()
  })

  it('décalage : « Démarrage : décalé de 1 trimestre », trimestres en toutes lettres, refus par la règle', () => {
    const w = monter(f.decalage)
    expect(w.find('.consigne').text()).toBe('Démarrage : décalé de 1 trimestre, pour les lignes qui en ont un (les autres restent inchangées)')
    const l = lignes(w)
    expect(l[0]?.slice(1)).toEqual(['T4 2029', 'Refusée', 'La règle ne s\'applique pas à cette valeur'])
    expect(l.find((x) => x[0]?.startsWith('INI-101'))?.[1]).toBe('T1 2027 → T2 2027')
    w.unmount()
  })
})

describe('scénario 18 : application et bilan', () => {
  it('pendant l\'application : progression native (valeur et maximum du serveur) et phrase annoncée poliment', () => {
    const w = monter(f.enCours)
    expect(w.find('.etat').text()).toBe('Application…')
    const barre = w.find('progress')
    expect(barre.attributes('max')).toBe('140')
    expect(barre.attributes('value')).toBe('40')
    expect(barre.attributes('aria-label')).toBe('Progression de la mise à jour')
    const phrase = w.find('.progression')
    expect(phrase.text()).toBe('Application… 40 sur 140')
    expect(phrase.attributes('role')).toBe('status')
    expect(w.find('button.principal').exists()).toBe(false)
    w.unmount()
  })

  it('après le « oui » : le bilan remplace le total, « En échec ou en conflit » apparaît, la ligne en conflit passe en tête', async () => {
    const w = monter(f.executee)
    expect(w.find('.etat').text()).toBe('Appliquée')
    expect(w.find('.total').exists()).toBe(false)
    expect(w.find('.bilan').text()).toBe('8 modifiées · 2 inchangées · 1 en conflit · 0 en échec · 1 refusées à l\'aperçu')
    expect(w.findAll('[role=radiogroup] button').map((b) => b.text())).toEqual(['Toutes (12)', 'Modifiées (8)', 'Inchangées (2)', 'Refusées (1)', 'En échec ou en conflit (1)'])
    const l = lignes(w)
    expect(l[0]).toEqual(['INI-103Entrepôt de données cloud', 'P3 → P2', 'En conflit', 'Modifiée entre-temps : non appliquée'])
    expect(l.find((x) => x[0]?.startsWith('INI-101'))?.[2]).toBe('Enregistrée')
    expect(w.find('button.principal').exists()).toBe(false)
    expect(w.find('.actions').exists()).toBe(false)
    w.unmount()
  })
})

describe('scénario 22 : application interrompue', () => {
  it('l\'état dit « Interrompue », le message est une alerte, « Reprendre » émet, « Non tentées » est filtrable', async () => {
    const w = monter(f.interrompue)
    expect(w.find('.etat').text()).toBe('Interrompue')
    expect(w.find('.interrompue p').text()).toBe('Application interrompue après 100 lignes. Les lignes enregistrées le restent.')
    expect(w.find('.interrompue p').attributes('role')).toBe('alert')
    expect(w.findAll('[role=radiogroup] button').map((b) => b.text())).toContain('Non tentées (40)')
    await bouton(w, 'Reprendre')?.trigger('click')
    expect(w.emitted('reprendre')).toHaveLength(1)
    expect(lignes(w).some((x) => x[2] === 'Non tentée')).toBe(true)
    w.unmount()
  })

  it('« Reprendre » est inactif pendant l\'appel', () => {
    const w = monter(f.interrompue, true)
    expect(bouton(w, 'Reprendre')?.attributes('disabled')).toBeDefined()
    w.unmount()
  })
})

describe('proposition close', () => {
  it.each([[f.annulee, 'Annulée'], [f.expiree, 'Expirée']])('%#: ni tableau, ni bouton, seulement l\'état et le total', (p, etat) => {
    const w = monter(p)
    expect(w.find('.etat').text()).toBe(etat)
    expect(w.find('table').exists()).toBe(false)
    expect(w.find('button').exists()).toBe(false)
    expect(w.find('.total').exists()).toBe(true)
    w.unmount()
  })
})

describe('scénario 21 : grand segment', () => {
  const page = (p: PageLignesMasseApi) => async () => p

  it('la première page (100 lignes) vient de la proposition : aucune lecture ; « 100 lignes affichées sur 150 »', () => {
    const w = monter(f.grande)
    expect(w.findAll('tbody tr')).toHaveLength(100)
    expect(w.find('.nombre').text()).toBe('100 lignes affichées sur 150')
    expect(w.find('nav').attributes('aria-label')).toBe('Pagination des lignes')
    expect(w.find('nav [role=status]').text()).toBe('Page 1 sur 2')
    expect(lire).not.toHaveBeenCalled()
    w.unmount()
  })

  it('« Page suivante » lit la page 2 au clavier (bouton natif) puis « Page précédente » revient sans relire la première', async () => {
    lire.mockImplementation(page(f.grandePage2))
    const w = monter(f.grande)
    const suivante = bouton(w, 'Page suivante')
    expect(suivante?.attributes('type')).toBe('button')
    await suivante?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('chat/conversations/CNV-0123456789ab/propositions/PRO-6/lignes?page=2')
    expect(w.findAll('tbody tr')).toHaveLength(50)
    expect(w.find('nav [role=status]').text()).toBe('Page 2 sur 2')
    expect(bouton(w, 'Page suivante')?.attributes('disabled')).toBeDefined()
    await bouton(w, 'Page précédente')?.trigger('click')
    await flushPromises()
    expect(w.findAll('tbody tr')).toHaveLength(100)
    expect(lire).toHaveBeenCalledTimes(1)
    w.unmount()
  })

  it('le filtre « Refusées » lit les lignes refusées (4) et ne montre plus de pagination', async () => {
    lire.mockImplementation(page(f.grandeRefusees))
    const w = monter(f.grande)
    await w.findAll('[role=radiogroup] button').find((b) => b.text() === 'Refusées (4)')?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('chat/conversations/CNV-0123456789ab/propositions/PRO-6/lignes?page=1&issue=refusee')
    expect(w.findAll('tbody tr')).toHaveLength(4)
    expect(w.find('.nombre').text()).toBe('4 lignes affichées')
    expect(w.find('nav').exists()).toBe(false)
    await w.findAll('[role=radiogroup] button').find((b) => b.text() === 'Toutes (150)')?.trigger('click')
    expect(w.findAll('tbody tr')).toHaveLength(100)
    w.unmount()
  })

  it('la dernière réponse gagne : une lecture lente revenue après la suivante est jetée', async () => {
    const attentes: ((p: PageLignesMasseApi) => void)[] = []
    lire.mockImplementation(() => new Promise<PageLignesMasseApi>((ok) => attentes.push(ok)))
    const w = monter(f.grande)
    const filtres = w.findAll('[role=radiogroup] button')
    await filtres.find((b) => b.text().startsWith('Modifiées'))?.trigger('click')
    await filtres.find((b) => b.text().startsWith('Refusées'))?.trigger('click')
    attentes[1]?.(f.grandeRefusees)
    await flushPromises()
    attentes[0]?.({ page: 1, pages: 1, total: 1, lignes: f.grandePage2.lignes.slice(0, 1), creations: [] })
    await flushPromises()
    expect(w.findAll('tbody tr')).toHaveLength(4)
    w.unmount()
  })

  it('une lecture en échec le dit (alerte) sans effacer le fil', async () => {
    lire.mockRejectedValue(new Error('x'))
    const w = monter(f.grande)
    await bouton(w, 'Page suivante')?.trigger('click')
    await flushPromises()
    expect(w.find('.erreur').text()).toBe('Les lignes n\'ont pas pu être lues. Réessayez.')
    expect(w.find('.erreur').attributes('role')).toBe('alert')
    w.unmount()
  })
})

describe('accessibilité', () => {
  it('le tableau défile dans une région nommée et atteignable au clavier ; les cellules d\'en-tête de ligne sont des th', () => {
    const w = monter(f.enAttente)
    const region = w.find('section.defile')
    expect(region.attributes('aria-label')).toBe('Lignes de la mise à jour en masse')
    expect(region.attributes('tabindex')).toBe('0')
    expect(w.find('tbody tr').find('th[scope=row]').exists()).toBe(true)
    w.unmount()
  })
})

describe('affichage servi par le serveur (au-delà du seuil du porteur)', () => {
  const resume = (p: typeof f.enAttente): typeof f.enAttente => (p.masse === null ? p : { ...p, masse: { ...p.masse, affichage: 'resume' } })
  it('« resume » : phrase des comptes, « Oui » et « Corriger » visibles, tableau replié sous « Voir le détail »', () => {
    const w = monter(resume(f.enAttente))
    expect(w.find('.total').exists()).toBe(true)
    expect(bouton(w, 'Corriger')).toBeDefined()
    const d = w.find('details.detail')
    expect(d.exists()).toBe(true)
    expect(d.attributes('open')).toBeUndefined()
    expect(d.find('summary').text()).toBe('Voir le détail')
    expect(d.find('table, [role=table], tbody').exists()).toBe(true)
    w.unmount()
  })
  it('« complet » : le tableau est à découvert', () => {
    for (const a of ['complet' as const]) {
      const p = f.enAttente.masse === null ? f.enAttente : { ...f.enAttente, masse: { ...f.enAttente.masse, affichage: a } }
      const w = monter(p)
      expect(w.find('details.detail').exists()).toBe(false)
      w.unmount()
    }
  })
})
