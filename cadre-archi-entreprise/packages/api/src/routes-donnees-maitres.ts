import { FicheDonneeMaitre, FILTRES_STATUT_DONNEES, ListeDonneesMaitres, PPTX_MAX_OCTETS } from '@cadre/application'
import { BORNES_DONNEE_MAITRE, BORNES_STRUCTURE, Cardinalite, CleElement, CleValueObject, ContenuSchema, DmId, FaceCirculation, MAX_ELEMENTS } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { limiteStricte } from './limite.ts'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'

// Données maîtres (UX-E23, LLD docs/lld/donnees-maitres.md § 3) : une route par use case, entrées strictes, aucune règle ici (rôles, extension Architecture,
// plafond, titre unique, contrôle de version et cohérence du graphe sont dans les use cases). Chemins en anglais dans `CHEMINS`, gestes en dernier segment.

const strict = z.strictObject
const titre = z.string().trim().min(1).max(BORNES_DONNEE_MAITRE.titreMax)
const domaine = z.string().trim().min(1).max(BORNES_DONNEE_MAITRE.domaineMax)
const description = z.string().max(BORNES_DONNEE_MAITRE.descriptionMax)
const resume = z.string().max(BORNES_DONNEE_MAITRE.resumeMax)
const idSeul = strict({ id: DmId })
const Position = z.object({ cle: z.string(), x: z.number().int(), y: z.number().int() })

export const enregistrerRoutesDonneesMaitres = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  commande(serveur, deps, 'creerDonneeMaitre', strict({ titre, domaine, description: description.optional(), resume: resume.optional() }), z.object({ id: DmId }), (c, e) => c.creerDonneeMaitre(e))
  commande(
    serveur, deps, 'modifierDonneeMaitre',
    strict({ id: DmId, titre: titre.optional(), domaine: domaine.optional(), description: description.optional(), resume: resume.optional() }),
    z.object({ id: DmId }), (c, e) => c.modifierDonneeMaitre(e),
  )
  // Le graphe est borné (40 boîtes, 80 flux) ; le corps l'est aussi, comme l'enregistrement d'un schéma d'initiative.
  commande(
    serveur, deps, 'enregistrerCirculation',
    strict({ id: DmId, face: FaceCirculation, revision: z.number().int().min(0), contenu: ContenuSchema, maitres: z.array(CleElement).max(MAX_ELEMENTS) }),
    z.object({ revision: z.number().int() }), (c, e) => c.enregistrerCirculation(e),
    { bodyLimit: 256 * 1024, config: limiteStricte(20, 60_000) },
  )
  // Structure (UX-E38) : remplace la structure entière, contrôle de version ; bornes du schéma, corps borné à 64 Ko.
  const libelle = z.string().trim().min(1).max(BORNES_STRUCTURE.attributMax)
  commande(
    serveur, deps, 'enregistrerStructure',
    strict({
      id: DmId, revision: z.number().int().min(0), attributs: z.array(libelle).max(BORNES_STRUCTURE.attributs),
      valueObjects: z.array(strict({ cle: CleValueObject, nom: z.string().trim().min(1).max(BORNES_STRUCTURE.nomMax), cardinalite: Cardinalite, attributs: z.array(libelle).max(BORNES_STRUCTURE.attributs) })).max(BORNES_STRUCTURE.valueObjects),
      references: z.array(DmId).max(BORNES_STRUCTURE.references),
    }),
    z.object({ revision: z.number().int() }), (c, e) => c.enregistrerStructure(e),
    { bodyLimit: 64 * 1024, config: limiteStricte(20, 60_000) },
  )
  commande(serveur, deps, 'retirerCibleCirculation', idSeul, z.object({ ok: z.literal(true) }), (c, e) => c.retirerCibleCirculation(e))
  // Mise en page par l'IA : propose des positions (rien n'est écrit), appel du modèle donc limite stricte comme pour un schéma d'initiative.
  commande(
    serveur, deps, 'proposerMiseEnPageCirculation',
    strict({
      id: DmId, contenu: ContenuSchema, consigne: z.string().max(500).optional(),
      precedente: z.array(strict({ cle: CleElement, x: z.number().int().min(0).max(20_000), y: z.number().int().min(0).max(20_000) })).max(MAX_ELEMENTS).optional(),
    }),
    z.object({ degrade: z.boolean(), positions: z.array(Position), explication: z.string() }), (c, e) => c.proposerMiseEnPageCirculation(e),
    { bodyLimit: 256 * 1024, config: limiteStricte(10, 60_000) },
  )
  // Refaire le graphe depuis une image ou une diapositive : fichier en base64 dans le corps (30 Mo, propre à la route), jamais stocké, rien n'est écrit ;
  // appel du modèle d'analyse, donc 5 par minute (comme la route des schémas d'initiative)
  commande(
    serveur, deps, 'reconstruireCirculationDepuisFichier',
    strict({ id: DmId, fichier: z.string().min(1).max(Math.ceil((PPTX_MAX_OCTETS * 4) / 3) + 8), diapositive: z.number().int().min(1).max(1000).optional(), consigne: z.string().max(500).optional() }),
    z.object({ contenu: ContenuSchema, marques: z.record(z.string(), z.array(z.string())), rapprochees: z.array(z.string()), explication: z.string() }),
    (c, e) => c.reconstruireCirculationDepuisFichier({ id: e.id, fichier: e.fichier, diapositive: e.diapositive, consigne: e.consigne }),
    { bodyLimit: 30 * 1024 * 1024, config: limiteStricte(5, 60_000) },
  )
  commande(serveur, deps, 'retirerDonneeMaitre', idSeul, z.object({ id: DmId }), (c, e) => c.retirerDonneeMaitre(e))
  commande(serveur, deps, 'restaurerDonneeMaitre', idSeul, z.object({ id: DmId }), (c, e) => c.restaurerDonneeMaitre(e))
  lecture(serveur, deps, '/master-data', strict({ q: z.string().max(80).optional(), statut: z.enum(FILTRES_STATUT_DONNEES).optional() }), ListeDonneesMaitres, (c, e) => c.listerDonneesMaitres(e))
  lecture(serveur, deps, '/master-data/:id', idSeul, FicheDonneeMaitre, (c, e) => c.lireDonneeMaitre(e))
}
