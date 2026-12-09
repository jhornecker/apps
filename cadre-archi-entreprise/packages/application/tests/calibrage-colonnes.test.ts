import { describe, expect, it } from 'vitest'
import { AssistantFactice, CALIBRAGE_COLONNES } from '../src/index.ts'
import { analyserColonnes, champsDuType } from '../src/chat/tableau/colonnes.ts'
import { monde } from './outils.ts'

describe('CALIBRAGE_COLONNES rejoué par AssistantFactice.calibrageColonnes()', () => {
  it('chaque cas rend les rôles de référence, et le modèle ne reçoit que des en-têtes et des profils', async () => {
    const m = monde(['architecte'], 'a.durand')
    const assistant = AssistantFactice.calibrageColonnes()
    const deps = { ...m.deps, assistant, conversationnel: assistant }
    const utilisateur = { id: 'a.durand', roles: ['architecte'] as never }
    const champs = await champsDuType(deps as never, utilisateur as never, 'initiative')
    for (const c of CALIBRAGE_COLONNES) {
      const r = await analyserColonnes(deps as never, utilisateur as never, { objet: c.id, type: c.type, profils: c.profils, champs })
      expect(r.ok, c.id).toBe(true)
      if (!r.ok) continue
      for (const [rang, champ] of Object.entries(c.champs)) expect(r.valeur.colonnes.find((x) => x.rang === Number(rang))?.champ, c.id).toBe(champ)
    }
    const envoye = JSON.stringify(assistant.demandes)
    expect(envoye).not.toContain('cellules')
    expect(assistant.demandes).toHaveLength(CALIBRAGE_COLONNES.length)
  })
})
