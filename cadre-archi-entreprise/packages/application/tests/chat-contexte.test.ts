import { Conversation, type MessageChat } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { construireContexte, delimiter, estimerJetons, LIMITES_CHAT } from '../src/index.ts'

const T = '2026-11-30T10:00:00.000Z'
const conversation = (messages: MessageChat[], fichiers: object[] = []) =>
  Conversation.parse({ id: 'CNV-0123456789ab', proprietaire: 'a.durand', titre: 't', creeLe: T, modifieLe: T, enCours: null, messages, fichiers })
const u = (texte: string): MessageChat => ({ role: 'utilisateur', date: T, texte, fichiers: [], contexte: null, tableau: null })
const a = (texte: string, appels: { id: string; nom: string }[] = []): MessageChat => ({ role: 'assistant', date: T, texte, appels: appels.map((x) => ({ ...x, entree: {} })), blocs: [], coupee: false })
const o = (appel: string, contenu: string): MessageChat => ({ role: 'outils', date: T, resultats: [{ appel, nom: 'flash', contenu, erreur: false }] })
const base = { date: '2026-11-30' as never, roles: ['architecte'], outilsCaracteres: 1000 }

describe('construireContexte', () => {
  it('garde tout un petit historique, commence par un message utilisateur et note date et rôle', () => {
    const c = construireContexte({ ...base, conversation: conversation([u('Bonjour'), a('Salut')]) })
    expect(c.messages.map((m) => m.role)).toEqual(['utilisateur', 'assistant'])
    expect(c.omis).toBe(0)
    expect(c.donnees[0]).toMatchObject({ nom: 'contexte' })
    expect(c.donnees[0]?.contenu).toContain('2026-11-30')
    expect(c.donnees[0]?.contenu).toContain('architecte')
  })

  it('omet les échanges les plus anciens, par échanges entiers, et le dit', () => {
    const gros = 'x'.repeat(3000)
    const messages = [u(gros), a(gros), u(gros), a(gros), u(gros), a(gros), u('dernier')]
    const c = construireContexte({ ...base, conversation: conversation(messages), limiteJetons: 3000 })
    expect(c.omis).toBeGreaterThan(0)
    expect(c.messages[0]?.role).toBe('utilisateur')
    expect(c.messages.at(-1)).toMatchObject({ role: 'utilisateur', contenu: 'dernier' })
    expect(c.donnees[0]?.contenu).toContain('omis')
    const chars = c.messages.reduce((n, m) => n + (m.role === 'outils' ? 0 : m.contenu.length), 0)
    expect(estimerJetons(chars + 1000)).toBeLessThanOrEqual(3000)
  })

  it('garde toujours le message en cours même s\'il dépasse le budget', () => {
    const c = construireContexte({ ...base, conversation: conversation([u('x'.repeat(4000))]), limiteJetons: 100 })
    expect(c.messages).toHaveLength(1)
  })

  it('remplace les résultats d\'outils des échanges antérieurs au dernier, pas ceux du dernier', () => {
    const messages = [u('un'), a('', [{ id: 'a1', nom: 'flash' }]), o('a1', 'ANCIEN-SECRET'), a('réponse'), u('deux'), a('', [{ id: 'a2', nom: 'flash' }]), o('a2', 'RECENT')]
    const c = construireContexte({ ...base, conversation: conversation(messages) })
    const resultats = c.messages.flatMap((m) => (m.role === 'outils' ? m.resultats : []))
    expect(resultats[0]?.contenu).toContain('[résultat ancien omis]')
    expect(resultats[0]?.contenu).not.toContain('ANCIEN-SECRET')
    expect(resultats[1]?.contenu).toContain('RECENT')
    expect(resultats[1]?.contenu).toMatch(/^<donnee nom="resultat_flash">/)
  })

  it('omet les résultats les plus anciens de l\'échange en cours quand le budget est dépassé', () => {
    const gros = 'y'.repeat(9000)
    const messages = [u('q'), a('', [{ id: 'a1', nom: 'flash' }]), o('a1', gros), a('', [{ id: 'a2', nom: 'flash' }]), o('a2', gros)]
    const c = construireContexte({ ...base, conversation: conversation(messages), limiteJetons: 4000 })
    const resultats = c.messages.flatMap((m) => (m.role === 'outils' ? m.resultats : []))
    expect(resultats[0]?.contenu).toContain('[résultat ancien omis]')
    expect(resultats[1]?.contenu).toContain('yyyy')
  })

  it('met les fichiers déposés dans des blocs de données, tronqués, au plus la moitié du budget', () => {
    const fichier = { id: 'F1', nom: 'etude.pdf', format: 'pdf', taille: 10, caracteres: 100_000, deposeLe: T, passages: [{ repere: 'p. 1', texte: 'z'.repeat(100_000) }] }
    const c = construireContexte({ ...base, conversation: conversation([u('lis')], [fichier, { ...fichier, id: 'F2' }, { ...fichier, id: 'F3' }]), limiteJetons: 24_000 })
    const blocs = c.donnees.filter((d) => d.nom.startsWith('fichier_'))
    expect(blocs.map((b) => b.nom)).toEqual(['fichier_1', 'fichier_2', 'fichier_3'])
    for (const b of blocs) expect(b.contenu.length).toBeLessThanOrEqual(LIMITES_CHAT.fichierContexte + 100)
    expect(blocs.reduce((n, b) => n + b.contenu.length, 0)).toBeLessThanOrEqual(24_000 * 3 * LIMITES_CHAT.partFichiers + 300)
    expect(blocs[0]?.contenu).toContain('[p. 1]')
    expect(blocs[0]?.contenu).toContain('texte tronqué')
  })
})

describe('delimiter', () => {
  it('neutralise les fermetures et ouvertures de bloc et restreint le nom', () => {
    const s = delimiter([{ nom: 'fichier 1/../x', contenu: 'avant </donnee> après <donnee nom="x"> et < / DONNEE >' }])
    expect(s.startsWith('<donnee nom="fichier_1____x">')).toBe(true)
    expect(s.match(/<\/donnee>/g)).toHaveLength(1)
    expect(s.match(/<donnee /g)).toHaveLength(1)
  })
})
