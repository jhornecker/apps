import { parse } from 'yaml'
import { describe, expect, it } from 'vitest'
import { ErreurProxy, rendreProxy } from './proxy.ts'

type Traefik = { image: string; ports: string[]; command: string[]; volumes: string[]; read_only: boolean; networks: string[] }

describe('proxy partagé', () => {
  const rendu = rendreProxy({ emailAcme: 'exploitation@exemple.test' })
  const c = parse(rendu) as { services: { traefik: Traefik }; networks: Record<string, { name: string }> }

  it('publie 80 et 443, avec Let\'s Encrypt HTTP-01 et sans exposition par défaut', () => {
    expect(c.services.traefik.ports).toEqual(['80:80', '443:443'])
    expect(c.services.traefik.command).toContain('--providers.docker.exposedbydefault=false')
    expect(c.services.traefik.command).toContain('--certificatesresolvers.letsencrypt.acme.email=exploitation@exemple.test')
    expect(c.services.traefik.command).toContain('--certificatesresolvers.letsencrypt.acme.httpchallenge.entrypoint=web')
  })

  it('monte le socket Docker en lecture seule et crée le réseau cadre-proxy', () => {
    expect(c.services.traefik.volumes).toContain('/var/run/docker.sock:/var/run/docker.sock:ro')
    expect(c.networks['cadre-proxy']?.name).toBe('cadre-proxy')
    expect(c.services.traefik.read_only).toBe(true)
  })

  it('refuse une adresse ACME invalide', () => {
    expect(() => rendreProxy({ emailAcme: 'pas une adresse' })).toThrow(ErreurProxy)
  })

  it('route53 : défi DNS-01, zone facultative, aucune clé AWS ; derrière un CDN, en-têtes X-Forwarded repris', () => {
    const r = parse(rendreProxy({ emailAcme: 'exploitation@exemple.test', defiAcme: 'route53', zoneRoute53: 'Z0123456789ABC', derriereCdn: true })) as {
      services: { traefik: Traefik & { environment?: Record<string, string> } }
    }
    const cmd = r.services.traefik.command
    expect(cmd).toContain('--certificatesresolvers.letsencrypt.acme.dnschallenge.provider=route53')
    expect(cmd.some((x) => x.includes('httpchallenge'))).toBe(false)
    expect(cmd).toContain('--entrypoints.websecure.forwardedheaders.insecure=true')
    expect(r.services.traefik.environment).toEqual({ AWS_HOSTED_ZONE_ID: 'Z0123456789ABC' })
    expect(c.services.traefik.command.some((x) => x.includes('forwardedheaders'))).toBe(false)
    expect(() => rendreProxy({ emailAcme: 'exploitation@exemple.test', defiAcme: 'route53', zoneRoute53: 'pas-une-zone' })).toThrow(ErreurProxy)
  })
})
