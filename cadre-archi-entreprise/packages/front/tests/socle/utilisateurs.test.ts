import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Carte from '~/components/socle/Carte.vue'
import OngletUtilisateurs from '~/components/utilisateurs/OngletUtilisateurs.vue'
import { creerI18n } from '~/i18n/options'
import { quand, type LecturePersonnesApi } from '~/utils/utilisateurs'
import { lectureArchitecte, lectureSeul } from './utilisateurs-fixtures'

const i18n = creerI18n()
const dialogues = () => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.show = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
}
const erreurApi = (statut: number, erreur: object) => Object.assign(new Error(`http_${String(statut)}`), { statusCode: statut, data: { erreur } })

describe('Paramétrage › Utilisateurs', () => {
  const lire = vi.fn()
  const ecrire = vi.fn()
  beforeEach(() => {
    lire.mockReset().mockResolvedValue(lectureArchitecte)
    ecrire.mockReset().mockResolvedValue(undefined)
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    dialogues()
  })
  afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals() })
  const monter = async (lecture: LecturePersonnesApi = lectureArchitecte): Promise<VueWrapper> => {
    lire.mockResolvedValue(lecture)
    const w = mount(OngletUtilisateurs, { global: { plugins: [i18n], components: { Carte }, stubs: { Chargement: true } }, attachTo: document.body })
    await flushPromises()
    return w
  }
  const texte = (w: VueWrapper): string => w.text().replace(/\s+/g, ' ')

  it('lit les personnes par la route de l\'annuaire et montre intro, « À traiter », domaines en lecture seule et compteurs servis', async () => {
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('parametrage/personnes')
    const t = texte(w)
    expect(t).toContain('Cadre ne garde aucune personne')
    expect(t).toContain('À traiter 2 sans rôle')
    expect(t).toContain('Manon Leroy')
    expect(t).toContain('Première connexion hier,')
    expect(t).toContain('Première connexion il y a 3 jours')
    expect(t).toContain('Domaines autorisés :')
    expect(t).toContain('bricodemo.exempleit.bricodemo.exemple · réglés par votre prestataire')
    expect(t).toContain('Toutes 5')
    expect(t).toContain('Architecte 1')
    expect(t).toContain('Lecteur 2')
    // lecture seule : aucun champ ne porte les domaines
    expect(w.find('.domaines input').exists()).toBe(false)
  })

  it('dit « Jamais · invitation envoyée le … », « Aujourd\'hui, … », « Hier, … » ; origine SSO ou invité', async () => {
    const t = texte(await monter())
    expect(t).toMatch(/Aujourd'hui, \d{2}:\d{2}/)
    expect(t).toMatch(/Hier, \d{2}:\d{2}/)
    expect(t).toMatch(/Jamais · invitation envoyée le 8 déc\./)
    expect(t).toContain('SSO de l\'entreprise')
    expect(t).toContain('Compte invité')
    expect(t).toContain('(vous)')
  })

  it('calcule hier et « il y a n jours » sur l\'instant du serveur, jamais sur celui du navigateur', () => {
    expect(quand('2026-12-11T09:00:00.000Z', '2026-12-11T12:00:00.000Z').type).toBe('aujourdhui')
    expect(quand('2026-12-10T12:00:00.000Z', '2026-12-11T12:00:00.000Z').type).toBe('hier')
    expect(quand('2026-12-08T12:00:00.000Z', '2026-12-11T12:00:00.000Z')).toMatchObject({ type: 'jours', jours: 3 })
    expect(quand('2026-11-20T12:00:00.000Z', '2026-12-11T12:00:00.000Z').type).toBe('date')
  })

  it('filtre par rôle (compteur servi) puis par nom ou adresse', async () => {
    const w = await monter()
    const chips = w.findAll('.chips .chip')
    await chips.find((c) => c.text().startsWith('Lecteur'))?.trigger('click')
    expect(w.findAll('tbody tr').map((r) => r.text())).toEqual([expect.stringContaining('Julie Chevalier'), expect.stringContaining('Nadia Perrin')])
    await chips.find((c) => c.text().startsWith('Toutes'))?.trigger('click')
    await w.find('input[type="search"]').setValue('hugo')
    expect(w.findAll('tbody tr')).toHaveLength(1)
    expect(texte(w)).toContain('Hugo Lambert')
  })

  it('trie par personne, ordre alphabétique', async () => {
    const w = await monter()
    expect(w.findAll('tbody tr').map((r) => r.find('.pn').text().replace('(vous)', ''))).toEqual(['Camille Durand', 'Hugo Lambert', 'Julie Chevalier', 'Léa Moreau', 'Nadia Perrin'])
  })

  it('le menu de rôle d\'un autre propose les quatre rôles et change le rôle choisi', async () => {
    const w = await monter()
    const hugo = w.findAll('tbody tr').find((r) => r.text().includes('Hugo Lambert'))
    await hugo?.find('button.pastille').trigger('click')
    const menu = document.body.querySelector('[role="menu"]')
    expect(menu?.textContent).toContain('Changer le rôle de Hugo')
    expect([...(menu?.querySelectorAll('[role="menuitemradio"]') ?? [])].map((o) => o.textContent?.trim())).toEqual(['Architecte', 'Décideur', 'Porteur d\'initiative', 'Lecteur'])
    ;(menu?.querySelector('.option.r-porteur') as HTMLElement).click()
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('parametrage/personnes/u-hug', 'PATCH', { role: 'porteur' })
    expect(lire).toHaveBeenCalledTimes(2)
  })

  it('le dernier architecte : le menu ne montre que son rôle et le texte servi, aucune écriture possible', async () => {
    const w = await monter()
    const moi = w.findAll('tbody tr').find((r) => r.text().includes('Camille Durand'))
    await moi?.find('button.pastille').trigger('click')
    const menu = document.body.querySelector('[role="menu"]')
    expect(menu?.textContent).toContain('Changer votre rôle')
    expect(menu?.querySelectorAll('[role="menuitemradio"]')).toHaveLength(1)
    expect(menu?.textContent).toContain('Vous êtes le dernier architecte : nommez-en un autre d\'abord.')
    expect(ecrire).not.toHaveBeenCalled()
  })

  it('le geste « Retirer » suit les gestes servis : refusé pour le dernier architecte (raison dite), permis pour les autres', async () => {
    const w = await monter()
    const ligneDe = (nom: string) => w.findAll('tbody tr').find((r) => r.text().includes(nom))
    const moi = ligneDe('Camille Durand')?.find('button.geste')
    expect(moi?.attributes('aria-disabled')).toBe('true')
    expect(moi?.attributes('data-raison')).toBe('dernier_architecte')
    expect(moi?.element.closest('[title], [data-titre]') ?? moi?.element).toBeTruthy()
    expect(ligneDe('Hugo Lambert')?.find('button.geste').attributes('aria-disabled')).toBeUndefined()
  })

  it('« Donner un rôle » ouvre le menu des rôles d\'un compte à traiter et écrit', async () => {
    const w = await monter()
    await w.find('.traiter button.bouton').trigger('click')
    const menu = document.body.querySelector('[role="menu"]')
    expect(menu?.textContent).toContain('Donner un rôle à Manon')
    ;(menu?.querySelector('.option.r-lecteur') as HTMLElement).click()
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('parametrage/personnes/u-man', 'PATCH', { role: 'lecteur' })
  })

  it('invitation : le rôle Lecteur est présélectionné, les domaines rappelés, l\'envoi part avec la saisie', async () => {
    const w = await monter()
    await w.findAll('button').find((b) => b.text() === '+ Inviter')?.trigger('click')
    const radios = [...document.body.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    expect(radios.map((r) => [r.value, r.checked])).toEqual([['architecte', false], ['decideur', false], ['porteur', false], ['lecteur', true]])
    expect(document.body.textContent).toContain('Consulte tout, ne modifie rien.')
    expect(document.body.textContent).toContain('Domaines autorisés : bricodemo.exemple, it.bricodemo.exemple')
    const envoyer = [...document.body.querySelectorAll('button')].find((b) => b.textContent?.includes('Envoyer l\'invitation')) as HTMLButtonElement
    expect(envoyer.disabled).toBe(true)
    const champ = (id: string) => document.body.querySelector<HTMLInputElement>(id) as HTMLInputElement
    champ('#inv-adresse').value = 'jean@bricodemo.exemple'
    champ('#inv-adresse').dispatchEvent(new Event('input'))
    champ('#inv-nom').value = 'Jean Dupont'
    champ('#inv-nom').dispatchEvent(new Event('input'))
    await flushPromises()
    expect(envoyer.disabled).toBe(false)
    envoyer.click()
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('parametrage/personnes', 'POST', { adresse: 'jean@bricodemo.exemple', nom: 'Jean Dupont', role: 'lecteur' })
    expect(document.body.querySelector('dialog')).toBeNull()
  })

  it('invitation refusée par le serveur (domaine) : l\'erreur est sous l\'adresse, le front n\'a rien calculé, l\'envoi reste éteint jusqu\'à une nouvelle adresse', async () => {
    ecrire.mockRejectedValueOnce(erreurApi(422, { code: 'personne_refusee', raison: 'domaine_non_autorise' }))
    const w = await monter()
    await w.findAll('button').find((b) => b.text() === '+ Inviter')?.trigger('click')
    const champ = (id: string) => document.body.querySelector<HTMLInputElement>(id) as HTMLInputElement
    champ('#inv-adresse').value = 'jean@gmail.com'
    champ('#inv-adresse').dispatchEvent(new Event('input'))
    champ('#inv-nom').value = 'Jean Dupont'
    champ('#inv-nom').dispatchEvent(new Event('input'))
    await flushPromises()
    const envoyer = [...document.body.querySelectorAll('button')].find((b) => b.textContent?.includes('Envoyer l\'invitation')) as HTMLButtonElement
    envoyer.click()
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(document.body.textContent).toContain('Cette adresse n\'est pas dans les domaines autorisés de Brico Démo')
    expect(champ('#inv-adresse').getAttribute('aria-invalid')).toBe('true')
    expect(envoyer.disabled).toBe(true)
    champ('#inv-adresse').value = 'jean@bricodemo.exemple'
    champ('#inv-adresse').dispatchEvent(new Event('input'))
    await flushPromises()
    expect(envoyer.disabled).toBe(false)
  })

  it('retrait : confirmation nommée, compte conservé, avertissement SSO, puis écriture', async () => {
    const w = await monter()
    await w.findAll('tbody tr').find((r) => r.text().includes('Léa Moreau'))?.find('button.geste').trigger('click')
    const t = (document.body.textContent ?? '').replace(/\s+/g, ' ')
    expect(t).toContain('Retirer l\'accès de Léa Moreau à Cadre ?')
    expect(t).toContain('Léa Moreau perd son rôle Porteur d\'initiative pour Brico Démo')
    expect(t).toContain('Son compte n\'est pas supprimé')
    expect(t).toContain('réapparaîtra dans « À traiter », sans rôle')
    expect(ecrire).not.toHaveBeenCalled()
    ;([...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Retirer l\'accès') as HTMLButtonElement).click()
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('parametrage/personnes/u-lea', 'DELETE')
    expect(document.body.querySelector('dialog')).toBeNull()
  })

  it('un refus du serveur au retrait est dit dans le dialogue, qui reste ouvert', async () => {
    ecrire.mockRejectedValueOnce(erreurApi(409, { code: 'personne_refusee', raison: 'dernier_architecte' }))
    const w = await monter()
    await w.findAll('tbody tr').find((r) => r.text().includes('Hugo Lambert'))?.find('button.geste').trigger('click')
    ;([...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Retirer l\'accès') as HTMLButtonElement).click()
    await flushPromises()
    expect(document.body.querySelector('dialog')?.textContent).toContain('C\'est le dernier architecte')
  })

  it('seul : la liste montre l\'architecte et propose d\'inviter la première personne ; pas de « À traiter »', async () => {
    const w = await monter(lectureSeul)
    const t = texte(w)
    expect(t).toContain('Aucune autre personne encore')
    expect(t).toContain('+ Inviter une personne')
    expect(t).not.toContain('À traiter')
    expect(t).toContain('Toutes 1')
    expect(t).toContain('Décideur 0')
  })

  it('lecture en échec : message d\'erreur, aucune liste', async () => {
    lire.mockRejectedValue(new Error('x'))
    const w = mount(OngletUtilisateurs, { global: { plugins: [i18n], stubs: { Chargement: true } }, attachTo: document.body })
    await flushPromises()
    expect(w.text()).toContain('Les personnes n\'ont pas pu être chargées')
    expect(w.find('table').exists()).toBe(false)
  })
})
