import type { FastifyInstance } from 'fastify'
import { Lien, NomJeu, ok, VueSante, VueLicence, TYPES_LIEN } from '@cadre/domaine'
import { z } from 'zod'
import { limiteStricte } from './limite.ts'
import { SortieApercuJeuDonnees, SortieChargementJeu, SortieExportReferentiel } from './sorties.ts'
import { commande, lecture } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { sortieObjet, optionnel, Id, ZIP } from './routes-communs.ts'

/** Zip de 48 Mio au plus, en base64 (multiple de 4, alphabet strict) : la longueur est bornée avant tout décodage. */
const LONGUEUR_BASE64_MAX = Math.ceil((48 * 1024 * 1024 * 4) / 3) + 4
const Base64Zip = z.string().max(LONGUEUR_BASE64_MAX).regex(/^[A-Za-z0-9+/]*={0,2}$/).refine((v) => v.length % 4 === 0, 'base64_invalide')
/** Limite de corps des deux routes de chargement (66 Mio) ; le BFF accepte la même (voir packages/front/server). */
const CORPS_JEU_MAX = 66 * 1024 * 1024

export const enregistrerRoutesAdministration = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // Administration et historique
  commande(serveur, deps, 'reindexer', strict({}), z.object({ objets: z.number() }), (c) => c.reindexer())
  // Page de santé (L5-E02) : lecture seule, réservée à l'administrateur (l'architecte, contrôlé dans le use case) ; fenêtre en minutes validée par le use case
  lecture(serveur, deps, '/observability/health', z.object({ fenetre: optionnel(z.coerce.number().int()) }), VueSante, (c, e) => c.lireSante({ fenetre: e.fenetre }))
  // Comptage des contributeurs pour la licence (L6-E01) : lecture seule, aucune entrée, réservé à l'administrateur (contrôlé dans le use case) ; sortie validée : agrégats seulement, aucun identifiant de personne
  lecture(serveur, deps, '/license', z.object({}), VueLicence, (c) => c.lireLicence())
  // Export complet du référentiel (L4-E06-F01, RG-TRV-02) : aucune entrée (aucun chemin ne vient du client), réservé à l'architecte, débit strict ; archive zip en base64 dans la réponse, rien n'est stocké
  commande(serveur, deps, 'exporterReferentiel', strict({}), SortieExportReferentiel, async (c) => {
    const r = await c.exporterReferentiel()
    return r.ok ? ok({ nom: r.valeur.nom, type: ZIP, contenuBase64: Buffer.from(r.valeur.contenu).toString('base64'), taille: r.valeur.contenu.length, genereLe: r.valeur.manifeste.genereLe, totalObjets: r.valeur.manifeste.totalObjets, fichiers: r.valeur.manifeste.fichiers.length, ignores: r.valeur.manifeste.ignores }) : r
  }, { bodyLimit: 1024, config: limiteStricte(3, 60_000) })

  // Chargement d'un jeu de données (UX-E19, LLD chargement-jeu-donnees § 8) : le zip arrive en base64 (borné, alphabet strict), décodé ici ; le use case reçoit des octets
  // et contrôle le rôle (architecte). Corps de 66 Mio au plus (48 Mio de zip en base64 et le reste du JSON) ; débit strict ; l'analyse n'écrit rien.
  const octets = (base64: string): Uint8Array<ArrayBuffer> => new Uint8Array(Buffer.from(base64, 'base64'))
  commande(serveur, deps, 'analyserJeuDonnees', strict({ nom: NomJeu, contenuBase64: Base64Zip }), SortieApercuJeuDonnees, (c, e) => c.analyserJeuDonnees({ nom: e.nom, octets: octets(e.contenuBase64) }), { bodyLimit: CORPS_JEU_MAX, config: limiteStricte(10, 60_000) })
  commande(serveur, deps, 'chargerJeuDonnees', strict({ nom: NomJeu, contenuBase64: Base64Zip, sauvegarde: z.boolean() }), SortieChargementJeu, async (c, e) => {
    const r = await c.chargerJeuDonnees({ nom: e.nom, octets: octets(e.contenuBase64), sauvegarde: e.sauvegarde })
    if (!r.ok) return r
    const s = r.valeur.sauvegarde
    return ok({ charges: r.valeur.charges, supprimes: r.valeur.supprimes, ...(s === null ? {} : { sauvegarde: { nom: s.nom, type: ZIP, contenuBase64: Buffer.from(s.contenu).toString('base64'), taille: s.contenu.length, genereLe: s.manifeste.genereLe, totalObjets: s.manifeste.totalObjets, fichiers: s.manifeste.fichiers.length, ignores: s.manifeste.ignores } }) })
  }, { bodyLimit: CORPS_JEU_MAX, config: limiteStricte(2, 60_000) })

  // Modification à la main : champs validés par la liste blanche du type et le schéma, dans le use case
  const cibleLien = z.strictObject({ type: z.enum(TYPES_LIEN), cible: Id })
  commande(serveur, deps, 'changerStatut', strict({ id: Id, vers: z.string().max(40), empreinte: optionnel(z.string().max(32)), motif: optionnel(z.string().max(4000)) }), sortieObjet, (c, e) => c.changerStatut({ id: e.id, vers: e.vers, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }), ...(e.motif === undefined ? {} : { motif: e.motif }) }))
  commande(serveur, deps, 'gererLien', z.union([
    strict({ id: Id, action: z.literal('ajouter'), lien: Lien, empreinte: optionnel(z.string().max(32)) }),
    strict({ id: Id, action: z.literal('retirer'), lien: cibleLien, empreinte: optionnel(z.string().max(32)) }),
    strict({ id: Id, action: z.literal('modifier'), lien: Lien, empreinte: optionnel(z.string().max(32)) }),
  ]), sortieObjet, (c, e) => c.gererLien(e.action !== 'retirer' ? { id: e.id, action: e.action, lien: e.lien, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }) } : { id: e.id, action: 'retirer', lien: e.lien, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }) }))
  commande(serveur, deps, 'modifierObjet', strict({ id: Id, champs: z.record(z.string().max(64), z.unknown()), empreinte: optionnel(z.string().max(32)) }), sortieObjet, (c, e) => c.modifierObjet({ id: e.id, champs: e.champs, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }) }))
}
