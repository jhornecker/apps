import type { FastifyInstance } from 'fastify'
import { Lien, ok, VueSante, VueLicence, TYPES_LIEN } from '@cadre/domaine'
import { z } from 'zod'
import { limiteStricte } from './limite.ts'
import { SortieExportReferentiel } from './sorties.ts'
import { commande, lecture } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { sortieObjet, optionnel, Id, ZIP } from './routes-communs.ts'

export const enregistrerRoutesAdministration = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // Administration et historique
  commande(serveur, deps, 'reindexer', strict({}), z.object({ objets: z.number() }), (c) => c.reindexer())
  // Page de santé (L5-E02) : lecture seule, réservée à l'administrateur (l'architecte, contrôlé dans le use case) ; fenêtre en minutes validée par le use case
  lecture(serveur, deps, '/observabilite/sante', z.object({ fenetre: optionnel(z.coerce.number().int()) }), VueSante, (c, e) => c.lireSante({ fenetre: e.fenetre }))
  // Comptage des contributeurs pour la licence (L6-E01) : lecture seule, aucune entrée, réservé à l'administrateur (contrôlé dans le use case) ; sortie validée : agrégats seulement, aucun identifiant de personne
  lecture(serveur, deps, '/licence', z.object({}), VueLicence, (c) => c.lireLicence())
  // Export complet du référentiel (L4-E06-F01, RG-TRV-02) : aucune entrée (aucun chemin ne vient du client), réservé à l'architecte, débit strict ; archive zip en base64 dans la réponse, rien n'est stocké
  commande(serveur, deps, 'exporterReferentiel', strict({}), SortieExportReferentiel, async (c) => {
    const r = await c.exporterReferentiel()
    return r.ok ? ok({ nom: r.valeur.nom, type: ZIP, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64'), taille: r.valeur.contenu.length, genereLe: r.valeur.manifeste.genereLe, totalObjets: r.valeur.manifeste.totalObjets, fichiers: r.valeur.manifeste.fichiers.length, ignores: r.valeur.manifeste.ignores }) : r
  }, { bodyLimit: 1024, config: limiteStricte(3, 60_000) })

  // Modification à la main : champs validés par la liste blanche du type et le schéma, dans le use case
  const cibleLien = z.strictObject({ type: z.enum(TYPES_LIEN), cible: Id })
  commande(serveur, deps, 'changerStatut', strict({ id: Id, vers: z.string().max(40), empreinte: optionnel(z.string().max(32)), motif: optionnel(z.string().max(4000)) }), sortieObjet, (c, e) => c.changerStatut({ id: e.id, vers: e.vers, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }), ...(e.motif === undefined ? {} : { motif: e.motif }) }))
  commande(serveur, deps, 'gererLien', z.union([
    strict({ id: Id, action: z.literal('ajouter'), lien: Lien, empreinte: optionnel(z.string().max(32)) }),
    strict({ id: Id, action: z.literal('retirer'), lien: cibleLien, empreinte: optionnel(z.string().max(32)) }),
  ]), sortieObjet, (c, e) => c.gererLien(e.action === 'ajouter' ? { id: e.id, action: 'ajouter', lien: e.lien, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }) } : { id: e.id, action: 'retirer', lien: e.lien, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }) }))
  commande(serveur, deps, 'modifierObjet', strict({ id: Id, champs: z.record(z.string().max(64), z.unknown()), empreinte: optionnel(z.string().max(32)) }), sortieObjet, (c, e) => c.modifierObjet({ id: e.id, champs: e.champs, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }) }))
}
