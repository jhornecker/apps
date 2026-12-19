import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import { defineComponent, h } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { hrefPieceJointe, pieceDeReponse, useGenerationFichier } from '~/composables/useGenerationFichier'
import fr from '~/locales/fr/export.json'

const i18n = createI18n({ legacy: false, locale: 'fr', messages: { fr: { export: fr, erreur: { generique: 'Erreur' } } }, missingWarn: false, fallbackWarn: false })
const clics: HTMLAnchorElement[] = []

const monter = () => {
  let api!: ReturnType<typeof useGenerationFichier>
  mount(defineComponent({ setup() { api = useGenerationFichier(); return () => h('div') } }), { global: { plugins: [i18n] } })
  return api
}

describe('boutons « Générer… » : un seul comportement', () => {
  beforeEach(() => {
    clics.length = 0
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clics.push(this) })
  })
  it('lit la pièce d\'une réponse de commande, à plat ou sous « piece »', () => {
    expect(pieceDeReponse({ nom: 'a.pptx', chemin: 'documents/DEC-1/a.pptx' })).toEqual({ nom: 'a.pptx', chemin: 'documents/DEC-1/a.pptx' })
    expect(pieceDeReponse({ version: 2, piece: { nom: 'd.docx', chemin: 'documents/INI-1/d.docx' } })?.nom).toBe('d.docx')
    expect(pieceDeReponse({ nom: 'a.pptx', chemin: '../secret' })).toBeUndefined()
    expect(pieceDeReponse(undefined)).toBeUndefined()
  })
  it('télécharge tout de suite le fichier joint et le dit', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([1, 2]), { status: 200, headers: { 'content-type': 'application/vnd.openxmlformats' } })))
    const g = monter()
    await g.generer('DEC-023', async () => ({ nom: 'decision-DEC-023.pptx', chemin: 'documents/DEC-023/decision-DEC-023.pptx' }))
    await flushPromises()
    expect(clics[0]?.download).toBe('decision-DEC-023.pptx')
    expect(g.info.value).toBe('Fichier joint à la fiche : decision-DEC-023.pptx')
    expect(g.piece.value?.href).toBe(hrefPieceJointe('DEC-023', 'documents/DEC-023/decision-DEC-023.pptx'))
  })
  it('si le téléchargement échoue, le message le dit et le lien reste', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })))
    const g = monter()
    await g.generer('INS-03', async () => ({ nom: 'pack.pptx', chemin: 'documents/INS-03/pack.pptx' }))
    expect(clics).toHaveLength(0)
    expect(g.info.value).toContain('Fichier joint à la fiche : pack.pptx')
    expect(g.info.value).toContain('lien')
    expect(g.piece.value).toBeDefined()
  })
  it('un échec de la commande se dit sans fichier', async () => {
    const g = monter()
    await g.generer('INS-03', async () => { throw new Error('x') })
    expect(g.erreur.value).not.toBe('')
    expect(g.info.value).toBe('')
  })
})
