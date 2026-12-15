import type { RegisterTaskDefinitionCommandInput } from '@aws-sdk/client-ecs'
import type { NomBriqueEcs, VolumeEcs } from '../rendu-ecs.ts'
import type { EtatService, GroupeVoulu, PortAws, RouteVoulue, ServiceVoulu } from './port.ts'

/** Adaptateur mémoire du port AWS (tests) : garde ce qui a été demandé, sans aucun appel réseau. */
export type AwsMemoire = PortAws & {
  readonly secrets: Map<string, Readonly<Record<string, string>>>
  readonly espaces: Set<string>
  readonly pointsAcces: Map<string, VolumeEcs[]>
  readonly roles: Map<string, readonly string[]>
  readonly groupes: Map<string, readonly GroupeVoulu[]>
  readonly definitions: RegisterTaskDefinitionCommandInput[]
  readonly entrees: Map<string, { readonly routes: readonly RouteVoulue[]; readonly entete?: { readonly nom: string; readonly valeur: string } }>
  readonly services: Map<string, Map<NomBriqueEcs, ServiceVoulu>>
  readonly appels: string[]
  /** Faux : `etatServices` répond « injoignable ». */
  joignable: boolean
}

export const awsMemoire = (): AwsMemoire => {
  const m: AwsMemoire = {
    secrets: new Map(),
    espaces: new Set(),
    pointsAcces: new Map(),
    roles: new Map(),
    groupes: new Map(),
    definitions: [],
    entrees: new Map(),
    services: new Map(),
    appels: [],
    joignable: true,
    ecrireSecret: (_code, nom, valeurs) => {
      m.appels.push(`ecrireSecret ${nom}`)
      m.secrets.set(nom, { ...valeurs })
      return Promise.resolve(`arn:aws:secretsmanager:eu-west-3:000000000000:secret:${nom}-AbCdEf`)
    },
    supprimerSecret: (nom) => {
      m.appels.push(`supprimerSecret ${nom}`)
      m.secrets.delete(nom)
      return Promise.resolve()
    },
    assurerEspaceNoms: (code, nom) => {
      m.espaces.add(nom)
      return Promise.resolve(`arn:aws:servicediscovery:eu-west-3:000000000000:namespace/ns-${code}`)
    },
    supprimerEspaceNoms: (nom) => {
      m.appels.push(`supprimerEspaceNoms ${nom}`)
      m.espaces.delete(nom)
      return Promise.resolve()
    },
    assurerPointAcces: (code, volume) => {
      const liste = m.pointsAcces.get(code) ?? []
      if (!liste.some((v) => v.nom === volume.nom)) liste.push(volume)
      m.pointsAcces.set(code, liste)
      return Promise.resolve({ id: `fsap-${code}-${volume.nom}`, arn: `arn:aws:elasticfilesystem:eu-west-3:000000000000:access-point/fsap-${code}-${volume.nom}` })
    },
    supprimerPointsAcces: (code) => {
      m.appels.push(`supprimerPointsAcces ${code}`)
      m.pointsAcces.delete(code)
      return Promise.resolve()
    },
    assurerRoleTache: (code, pointsAcces) => {
      m.roles.set(code, [...pointsAcces])
      return Promise.resolve(`arn:aws:iam::000000000000:role/cadre-clients/cadre-${code}-tache`)
    },
    supprimerDefinitions: (code) => {
      m.appels.push(`supprimerDefinitions ${code}`)
      return Promise.resolve()
    },
    supprimerRoleTache: (code) => {
      m.appels.push(`supprimerRoleTache ${code}`)
      m.roles.delete(code)
      return Promise.resolve()
    },
    assurerGroupes: (code, groupes) => {
      m.groupes.set(code, groupes)
      return Promise.resolve(new Map(groupes.map((g) => [g.brique, `sg-${code}-${g.brique}`])))
    },
    supprimerGroupes: (code) => {
      m.appels.push(`supprimerGroupes ${code}`)
      m.groupes.delete(code)
      return Promise.resolve()
    },
    enregistrerDefinition: (definition) => {
      m.definitions.push(definition)
      return Promise.resolve(`arn:aws:ecs:eu-west-3:000000000000:task-definition/${definition.family ?? '?'}:${String(m.definitions.length)}`)
    },
    assurerEntree: (code, routes, entete) => {
      m.entrees.set(code, { routes, ...(entete !== undefined ? { entete } : {}) })
      return Promise.resolve(new Map(routes.map((r) => [r.brique, `arn:aws:elasticloadbalancing:eu-west-3:000000000000:targetgroup/cadre-${code}-${r.brique}/0`])))
    },
    supprimerEntree: (code) => {
      m.appels.push(`supprimerEntree ${code}`)
      m.entrees.delete(code)
      return Promise.resolve()
    },
    assurerService: (code, service) => {
      const s = m.services.get(code) ?? new Map<NomBriqueEcs, ServiceVoulu>()
      s.set(service.brique, service)
      m.services.set(code, s)
      return Promise.resolve()
    },
    mettreAEchelle: (code, nombre) => {
      m.appels.push(`mettreAEchelle ${code} ${String(nombre)}`)
      const s = m.services.get(code)
      if (s !== undefined) for (const [b, v] of s) s.set(b, { ...v, nombre })
      return Promise.resolve()
    },
    supprimerServices: (code) => {
      m.appels.push(`supprimerServices ${code}`)
      m.services.delete(code)
      return Promise.resolve()
    },
    etatServices: (code) => {
      if (!m.joignable) return Promise.resolve(undefined)
      const s = m.services.get(code)
      const sortie = new Map<NomBriqueEcs, EtatService>()
      for (const [b, v] of s ?? []) sortie.set(b, { voulu: v.nombre, enCours: v.nombre, deploiement: 'termine' })
      return Promise.resolve(sortie)
    },
  }
  return m
}
