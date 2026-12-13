import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { descripteurExemple, descripteurMaximal } from './essais/fixtures.ts'
import type { Executeur } from './executeur.ts'
import {
  chiffrerSecrets,
  completerSecretsGeneres,
  empreinteJeton,
  ErreurSecrets,
  genererCleSession,
  genererJetonHub,
  lireSecretsChiffres,
  secretsManquants,
  secretsRequis,
  validerSecrets,
} from './secrets.ts'

const sopsFactice = (sortie: string, code = 0): Executeur => () => Promise.resolve({ code, sortie, erreur: 'détail interne' })

describe('secrets', () => {
  it('génère CADRE_SESSION_CLE : 48 octets aléatoires en base64url', () => {
    const cle = genererCleSession()
    expect(cle).toMatch(/^[A-Za-z0-9_-]{64}$/)
    expect(Buffer.from(cle, 'base64url')).toHaveLength(48)
    expect(genererCleSession()).not.toBe(cle)
  })

  it('génère le jeton du hub : 32 octets aléatoires, empreinte SHA-256 stable', () => {
    const jeton = genererJetonHub()
    expect(Buffer.from(jeton, 'base64url')).toHaveLength(32)
    expect(empreinteJeton('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(genererJetonHub()).not.toBe(jeton)
  })

  it('ne remplace jamais un secret existant', () => {
    const r = completerSecretsGeneres({ CADRE_SESSION_CLE: 'existante', CADRE_HUB_JETON: 'jeton-existant' })
    expect(r.generes).toEqual([])
    expect(r.secrets.CADRE_SESSION_CLE).toBe('existante')
    expect(r.secrets.CADRE_HUB_JETON).toBe('jeton-existant')
    expect(completerSecretsGeneres({}).generes).toEqual(['CADRE_SESSION_CLE', 'CADRE_HUB_JETON'])
    // un client créé avant le hub reçoit son jeton sans perdre sa clé de session
    expect(completerSecretsGeneres({ CADRE_SESSION_CLE: 'existante' }).generes).toEqual(['CADRE_HUB_JETON'])
  })

  it('liste les secrets requis selon l\'offre, sans valeur', () => {
    expect(secretsRequis(descripteurExemple())).toEqual(['CADRE_SESSION_CLE', 'CADRE_OIDC_CLIENT_SECRET'])
    expect(secretsRequis(descripteurMaximal())).toContain('CADRE_PLAUD_MCP_JETON')
    expect(secretsManquants(descripteurExemple(), { CADRE_SESSION_CLE: 'x' })).toEqual(['CADRE_OIDC_CLIENT_SECRET'])
  })

  it('lit un fichier chiffré via `sops -d` (exécuteur injecté)', async () => {
    const appels: string[][] = []
    const exec: Executeur = (commande, args) => {
      appels.push([commande, ...args])
      return Promise.resolve({ code: 0, sortie: 'CADRE_OIDC_CLIENT_SECRET: abc\nCADRE_ASSISTANT_CLE: ""\n', erreur: '' })
    }
    const s = await lireSecretsChiffres('/srv/cadre/clients/acme/secrets.enc.yaml', exec)
    expect(s).toEqual({ CADRE_OIDC_CLIENT_SECRET: 'abc' })
    expect(appels[0]?.slice(0, 2)).toEqual(['sops', '-d'])
  })

  it('n\'affiche jamais de valeur dans les erreurs', async () => {
    const e1 = await lireSecretsChiffres('/x', sopsFactice('', 1)).catch((e: unknown) => e)
    expect(e1).toBeInstanceOf(ErreurSecrets)
    expect(String((e1 as Error).message)).not.toContain('détail interne')
    const e2 = await lireSecretsChiffres('/x', sopsFactice('CADRE_OIDC_CLIENT_SECRET: [valeur-secrete\n')).catch((e: unknown) => e)
    expect(String((e2 as Error).message)).not.toContain('valeur-secrete')
    expect(() => validerSecrets({ INCONNU: 'valeur-secrete' })).toThrow(/INCONNU/)
    try {
      validerSecrets({ CADRE_OIDC_CLIENT_SECRET: 'ligne1\nvaleur-secrete' })
    } catch (e) {
      expect(String(e)).toContain('CADRE_OIDC_CLIENT_SECRET')
      expect(String(e)).not.toContain('valeur-secrete')
    }
  })

  it('chiffre par un fichier temporaire (effacé ensuite), jamais en argument', async () => {
    let vu: { args: readonly string[]; entree: string | undefined; fichier: string } | undefined
    const exec: Executeur = (_c, args) => {
      const fichier = String(args[args.length - 1])
      vu = { args, entree: readFileSync(fichier, 'utf8'), fichier }
      return Promise.resolve({ code: 0, sortie: 'sops:\n  enc: ...\n', erreur: '' })
    }
    await chiffrerSecrets({ CADRE_OIDC_CLIENT_SECRET: 'valeur-secrete' }, '/srv/cadre/clients/acme/secrets.enc.yaml', exec)
    expect(vu?.args.join(' ')).not.toContain('valeur-secrete')
    expect(vu?.entree).toContain('valeur-secrete')
    expect(existsSync(vu?.fichier ?? '/')).toBe(false)
  })
})
