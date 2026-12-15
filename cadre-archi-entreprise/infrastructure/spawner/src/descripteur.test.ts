import { describe, expect, it } from 'vitest'
import { domainesDejaPris, ErreurDescripteur, lireDescripteur, normaliserDomaine, verifierDomainesLibres, verifierUrlEtAppliLibres } from './descripteur.ts'
import { estDomainePublic } from './domaines-publics.ts'
import { descripteurAvec, descripteurExemple, texteExemple } from './essais/fixtures.ts'

describe('descripteur client', () => {
  it('accepte l\'exemple fictif et applique les défauts', () => {
    const d = descripteurExemple()
    expect(d.code).toBe('acme')
    expect(d.kubernetes.topologie).toBe('separee')
    expect(d.offre.mcp.actif).toBe(false)
    expect(d.idp.claim_groupes).toBe('roles')
    expect(d.ressources.memoire_api).toBe('1g')
    expect(d.ressources.cpu_api).toBe('1.0')
  })

  it.each(['A', 'a', 'acme_1', 'Acme', 'acme.fr', 'x'.repeat(31), '../etc', ''])('refuse le code %j', (code) => {
    expect(() => descripteurAvec({ code })).toThrow(ErreurDescripteur)
  })

  it('refuse une messagerie grand public', () => {
    expect(() => descripteurAvec({ domaines_autorises: ['gmail.com'] })).toThrow(/domaine_public/)
    expect(() => descripteurAvec({ domaines_autorises: ['acme.exemple', 'Hotmail.FR'] })).toThrow(/domaine_public/)
  })

  it('exige au moins un domaine', () => {
    expect(() => descripteurAvec({ domaines_autorises: [] })).toThrow(/au moins un domaine/)
  })

  it('normalise les domaines (minuscules, punycode, doublons)', () => {
    const d = descripteurAvec({ domaines_autorises: ['ACME.Exemple', ' acme.exemple ', 'Brico-Dépôt.fr'] })
    expect(d.domaines_autorises).toEqual(['acme.exemple', 'xn--brico-dpt-h4a6j.fr'])
    expect(normaliserDomaine('a@b.fr')).toBeUndefined()
    expect(normaliserDomaine('pas un domaine')).toBeUndefined()
  })

  it('refuse une URL ou une application CIAM déjà prises par un autre client actif', () => {
    const acme = descripteurExemple()
    const base = descripteurAvec({ code: 'hopital', domaines_autorises: ['hopital.exemple'] })
    const autre = { ...base, url: 'https://cadre.hopital.exemple', idp: { ...base.idp, client_id: 'cadre-hopital' } }
    expect(() => verifierUrlEtAppliLibres(acme, [autre])).not.toThrow()
    expect(() => verifierUrlEtAppliLibres(acme, [{ ...autre, url: acme.url.toUpperCase() }])).toThrow(/url_deja_prise/)
    expect(() => verifierUrlEtAppliLibres(acme, [{ ...autre, idp: { ...autre.idp, client_id: acme.idp.client_id } }])).toThrow(/application_deja_prise/)
    expect(() => verifierUrlEtAppliLibres(acme, [{ ...autre, url: acme.url, etat: 'supprime' }])).not.toThrow()
    expect(() => verifierUrlEtAppliLibres(acme, [acme])).not.toThrow()
  })

  it('refuse un domaine déjà pris par un autre client (fonction pure)', () => {
    const acme = descripteurExemple()
    const autre = descripteurAvec({ code: 'hopital', domaines_autorises: ['hopital.exemple', 'it.acme.exemple'] })
    expect(domainesDejaPris(acme, [autre])).toEqual([{ domaine: 'acme.exemple', autreClient: 'hopital', autreDomaine: 'it.acme.exemple' }])
    expect(() => verifierDomainesLibres(acme, [autre])).toThrow(/domaine_deja_pris/)
    expect(domainesDejaPris(acme, [acme])).toEqual([]) // même code : ignoré
    expect(domainesDejaPris(acme, [{ ...autre, etat: 'supprime' }])).toEqual([])
    expect(domainesDejaPris(acme, [descripteurAvec({ code: 'autre', domaines_autorises: ['autre.exemple'] })])).toEqual([])
  })

  it('ne contient aucun secret : toute clé inconnue est refusée', () => {
    const avecSecret = `${texteExemple()}\nsecret: abc\n`
    expect(() => lireDescripteur(avecSecret)).toThrow(/secret/)
    expect(() => descripteurAvec({ idp: { issuer: 'https://l.exemple', client_id: 'c', audience: 'a', client_secret: 'x' } })).toThrow(ErreurDescripteur)
  })

  it('un YAML illisible ne reproduit pas le contenu', () => {
    expect(() => lireDescripteur('code: [mot-de-passe-confidentiel\n')).toThrowError(/YAML illisible/)
    try {
      lireDescripteur('code: [mot-de-passe-confidentiel\n')
    } catch (e) {
      expect(String(e)).not.toContain('confidentiel')
    }
  })

  it('exige une audience MCP distincte quand le MCP est actif', () => {
    expect(() => descripteurAvec({ offre: { mcp: { actif: true } } })).toThrow(/audience MCP/)
    expect(() => descripteurAvec({ offre: { mcp: { actif: true, audience: '22222222-2222-2222-2222-222222222222' } } })).toThrow(/différer/)
  })

  it('exige les réglages du mode de notification', () => {
    expect(() => descripteurAvec({ offre: { notifications: { mode: 'smtp' } } })).toThrow(/smtp_hote/)
  })

  it('refuse une URL non https, une version invalide et une topologie inconnue', () => {
    expect(() => descripteurAvec({ url: 'http://cadre.acme.exemple' })).toThrow(ErreurDescripteur)
    expect(() => descripteurAvec({ version: '1.0; rm -rf /' })).toThrow(ErreurDescripteur)
    expect(() => descripteurAvec({ kubernetes: { topologie: 'triple' } })).toThrow(ErreurDescripteur)
  })

  it('refuse une valeur de groupe contenant une virgule', () => {
    expect(() => descripteurAvec({ idp: { issuer: 'https://l.exemple', client_id: 'c', audience: 'a', groupes: { architecte: ['a,b'] } } })).toThrow(ErreurDescripteur)
  })
})

describe('messageries grand public', () => {
  it.each(['gmail.com', 'outlook.com', 'hotmail.fr', 'hotmail.co.uk', 'live.com', 'yahoo.fr', 'icloud.com', 'proton.me', 'gmx.de', 'orange.fr', 'free.fr', 'it.gmail.com'])('%s est public', (d) => {
    expect(estDomainePublic(d)).toBe(true)
  })
  it.each(['acme.exemple', 'bricodepot.fr', 'mon-orange.fr', 'livetech.fr'])('%s n\'est pas public', (d) => {
    expect(estDomainePublic(d)).toBe(false)
  })
})

describe('CADRE_CHARGEMENT', () => {
  it('inactif par défaut ; actif et inactif acceptés ; autre valeur refusée', async () => {
    const { chargementJeu } = await import('./descripteur.ts')
    expect(chargementJeu(undefined)).toBe('inactif')
    expect(chargementJeu('')).toBe('inactif')
    expect(chargementJeu(' Actif ')).toBe('actif')
    expect(() => chargementJeu('oui')).toThrow(/CADRE_CHARGEMENT/)
  })
})
