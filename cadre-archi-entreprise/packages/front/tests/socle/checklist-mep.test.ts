import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import OngletChecklistMep from '~/components/parametrage/OngletChecklistMep.vue'
import Carte from '~/components/socle/Carte.vue'
import Chargement from '~/components/socle/Chargement.vue'
import { creerI18n } from '~/i18n/options'
import { deplacerPoint, idPointDepuisLibelle, type PointChecklistApi, type VueChecklistMepApi } from '~/utils/checklist-mep'
import { transportMemoire } from './transport-memoire'

const manuel = (id: string, libelle: string, actif = true): PointChecklistApi => ({ id, rubrique: 'contenu', libelle, remplissage: { par: 'manuel', qui: 'porteur' }, actif })
const cadre: PointChecklistApi = { id: 'cadre_recette', rubrique: 'pret', libelle: 'Recette validée', remplissage: { par: 'cadre', source: 'documents', documents: ['pv_recette'] }, actif: true }
const vue = (modifiable = true): VueChecklistMepApi => ({ modele: { version: 1, points: [manuel('perimetre', 'Périmètre de la version'), cadre, manuel('astreinte', 'Astreinte nommée', false)] }, source: 'defaut', erreur: null, pointsCadre: ['cadre_recette'], modifiable })

const i18n = creerI18n()
const global = { plugins: [i18n], components: { Carte, Chargement }, stubs: { Erreur: true } }
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.show = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals() })

const monter = async (lu: VueChecklistMepApi) => {
  const t = transportMemoire({
    'settings/production-checklist': lu,
    'commandes/modifierChecklistMep': (a: { corps?: unknown }) => ({ version: 2, points: (a.corps as { points: PointChecklistApi[] }).points }),
  })
  vi.stubGlobal('useApi', () => t)
  const w = mount(OngletChecklistMep, { global, attachTo: document.body })
  await flushPromises()
  return { w, t }
}
const ecrits = (t: ReturnType<typeof transportMemoire>) => t.appels.filter((a) => a.chemin.startsWith('commandes/')).map((a) => a.corps as { points: PointChecklistApi[] })

describe('utilitaires', () => {
  it('id d\'un nouveau point : slug sans accent, unique, jamais « cadre_ »', () => {
    expect(idPointDepuisLibelle('Plan de communication été', [])).toBe('plan_de_communication_ete')
    expect(idPointDepuisLibelle('Astreinte', ['astreinte'])).toBe('astreinte_2')
    expect(idPointDepuisLibelle('Cadre : vérif', [])).toBe('p_cadre_verif')
    expect(idPointDepuisLibelle('Cadre : vérif', ['p_cadre_verif'])).toBe('p_cadre_verif_2')
    expect(idPointDepuisLibelle('!!!', [])).toBe('point')
  })
  it('déplacer : échange, bornes inchangées', () => {
    const p = [manuel('a', 'A'), manuel('b', 'B')]
    expect(deplacerPoint(p, 0, 1).map((x) => x.id)).toEqual(['b', 'a'])
    expect(deplacerPoint(p, 0, -1).map((x) => x.id)).toEqual(['a', 'b'])
  })
})

describe('onglet Comité de mise en production', () => {
  it('affiche le tableau : rubrique, point, qui le remplit (pastille Cadre et document), actif', async () => {
    const { w } = await monter(vue())
    const texte = w.text()
    expect(texte).toContain('Périmètre de la version')
    expect(texte).toContain('Porteur de l\'initiative')
    expect(texte).toContain('Cadre')
    expect(texte).toContain('document « PV de recette »')
    const cases = w.findAll('input[type=checkbox]')
    expect(cases.map((c) => (c.element as HTMLInputElement).checked)).toEqual([true, true, false])
  })
  it('✕ seulement sur les points manuels, flèches et crayon au clavier', async () => {
    const { w } = await monter(vue())
    const aria = w.findAll('button[aria-label]').map((b) => b.attributes('aria-label'))
    expect(aria).toContain('Retirer « Périmètre de la version »')
    expect(aria).not.toContain('Retirer « Recette validée »')
    expect(aria).toContain('Modifier « Recette validée »')
    expect(aria).toContain('Monter « Recette validée »')
  })
  it('monter, désactiver et retirer envoient la liste complète', async () => {
    const { w, t } = await monter(vue())
    await w.find('button[aria-label="Monter « Recette validée »"]').trigger('click')
    await flushPromises()
    expect(ecrits(t)[0]?.points.map((p) => p.id)).toEqual(['cadre_recette', 'perimetre', 'astreinte'])
    await w.find('input[aria-label="Point « Recette validée » actif"]').setValue(false)
    await flushPromises()
    expect(ecrits(t)[1]?.points.find((p) => p.id === 'cadre_recette')?.actif).toBe(false)
    await w.find('button[aria-label="Retirer « Astreinte nommée »"]').trigger('click')
    await flushPromises()
    expect(ecrits(t)[2]?.points.map((p) => p.id)).not.toContain('astreinte')
  })
  it('sans geste servi : lecture seule, aucun bouton de modification', async () => {
    const { w } = await monter(vue(false))
    const boutons = w.findAll('button').map((b) => `${b.text()} ${b.attributes('aria-label') ?? ''}`).join('|')
    expect(boutons).not.toMatch(/Ajouter|Repartir|Monter|Descendre|Modifier|Retirer/)
    expect(w.findAll('input[type=checkbox]').every((c) => (c.element as HTMLInputElement).disabled)).toBe(true)
  })
  it('ajoute un point manuel par la fenêtre', async () => {
    const { w, t } = await monter(vue())
    await w.findAll('button').find((b) => b.text().includes('Ajouter un point'))?.trigger('click')
    await flushPromises()
    await w.find('#point-libelle').setValue('Gel des déploiements')
    await w.find('dialog form').trigger('submit')
    await flushPromises()
    expect(ecrits(t)[0]?.points.at(-1)).toMatchObject({ id: 'gel_des_deploiements', libelle: 'Gel des déploiements', remplissage: { par: 'manuel', qui: 'porteur' }, actif: true })
  })
})
