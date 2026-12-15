import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ErreurDescripteur } from './descripteur.ts'
import * as compose from './commandes.ts'
import type { Contexte } from './commandes.ts'
import * as kubernetes from './commandes-k8s.ts'
import * as ecs from './commandes-ecs.ts'
import { schemaDemande, type Demande, type Resultat } from './echanges.ts'
import { rafraichirEtat, type Pilotage, type Pilote } from './etat.ts'
import { ErreurProxy } from './proxy.ts'
import { creerDossier, dossierClient, ecrireFichier, ErreurSpawner, FICHIERS, lireDescripteurClient, listerCodes, supprimerDossier, supprimerFichier } from './registre.ts'
import { ErreurRendu } from './rendu-compose.ts'
import { ErreurSecrets } from './secrets.ts'
import { verifierStack, type OptionsVerification } from './verification.ts'

export type { OptionsVerification }

/**
 * `cadre-spawn veiller` (LLD § 2.4) : le spawner est le seul à tenir Docker / le cluster. Le hub dépose des demandes dans
 * `<racine>/demandes/` ; la boucle les traite dans l'ordre, UNE à la fois, par les commandes existantes, range chacune dans
 * `demandes/traitees/` avec son résultat, puis réécrit l'état de chaque client (`clients/<code>/etat.json`).
 * Idempotent : une demande rejouée après un arrêt brutal donne le même résultat (creer → appliquer, supprimer déjà fait → ok).
 */

export const DOSSIER_DEMANDES = 'demandes'
export const DOSSIER_TRAITEES = 'traitees'

export type OptionsVeille = {
  /** Pilote des clients dont le descripteur n'en nomme pas. */
  readonly piloteParDefaut: Pilote
  readonly intervalleMs: number
  /** Attente entre deux passes (injectable : les tests n'attendent pas). */
  readonly attendre?: (ms: number) => Promise<void>
  /** Faux : la boucle s'arrête après la passe en cours. */
  readonly continuer?: () => boolean
  /** Contrôle automatique de la stack après création / mise à jour / démarrage (ecs et kubernetes) ; absent : aucun. */
  readonly verification?: OptionsVerification
}

const ERREURS_CONNUES = [ErreurSpawner, ErreurDescripteur, ErreurSecrets, ErreurRendu, ErreurProxy]

/** Message affichable : seules les erreurs maîtrisées (jamais de valeur de secret) sont reprises. */
export const messageErreur = (e: unknown): string => {
  if (e instanceof Error && ERREURS_CONNUES.some((c) => e instanceof c)) return e.message
  // Erreur du SDK AWS (nom, code, message : décrit la ressource et le droit refusé, jamais une valeur de secret) : l'opérateur doit la voir.
  if (e instanceof Error && (e as { $metadata?: unknown }).$metadata !== undefined) return `Erreur AWS ${e.name} : ${e.message.slice(0, 600)}`
  return 'Erreur inattendue pendant le traitement de la demande (détail dans le journal du spawner)'
}

export const pilotageDe = (pilote: Pilote): { readonly cmd: typeof compose | typeof kubernetes | typeof ecs; readonly pilotage: Pilotage } =>
  pilote === 'kubernetes'
    ? { cmd: kubernetes, pilotage: kubernetes.pilotageK8s }
    : pilote === 'ecs'
      ? { cmd: ecs, pilotage: ecs.pilotageEcs }
      : { cmd: compose, pilotage: compose.pilotageCompose }

const piloteDuClient = async (ctx: Contexte, code: string, defaut: Pilote): Promise<Pilote> => {
  try {
    return (await lireDescripteurClient(ctx.racine, code)).pilote ?? defaut
  } catch {
    return defaut
  }
}

const executer = async (ctx: Contexte, d: Demande, defaut: Pilote): Promise<void> => {
  const pilote = await piloteDuClient(ctx, d.code, defaut)
  const { cmd, pilotage } = pilotageDe(pilote)
  const dossier = dossierClient(ctx.racine, d.code)
  const existeDossier = await readdir(dossier).then(() => true, () => false)
  switch (d.action) {
    case 'creer':
      // Fiche et secrets fournis déposés par le hub : on les lit sur place. Rejeu : déjà créé → on applique.
      if (await pilotage.appliquee(ctx, d.code)) await cmd.appliquer(ctx, d.code)
      else await cmd.creer(ctx, join(dossier, FICHIERS.descripteur), undefined, { depose: true })
      return
    case 'appliquer':
      await cmd.appliquer(ctx, d.code)
      return
    case 'arreter':
      await cmd.arreter(ctx, d.code)
      return
    case 'demarrer':
      await cmd.demarrer(ctx, d.code)
      return
    case 'mettre-a-jour':
      if (d.parametres.version === undefined) throw new ErreurSpawner('Demande mettre-a-jour sans version')
      if (!(await pilotage.appliquee(ctx, d.code))) {
        // Jamais déployé (création échouée) : rien à sauvegarder ni à remettre en état, on prend la version voulue et on déploie.
        ctx.ecrire(`Client ${d.code} : jamais déployé, version fixée à ${d.parametres.version} puis déploiement`)
        await compose.modifierDescripteur(ctx, d.code, 'version', d.parametres.version)
        await cmd.creer(ctx, join(dossier, FICHIERS.descripteur), undefined, { depose: true })
        return
      }
      await cmd.mettreAJour(ctx, d.code, d.parametres.version)
      return
    case 'sauvegarder':
      await cmd.sauvegarder(ctx, d.code)
      return
    case 'supprimer': {
      if (!existeDossier) {
        ctx.ecrire(`Client ${d.code} : déjà supprimé`)
        return
      }
      if (!(await pilotage.appliquee(ctx, d.code))) {
        // Jamais déployé : rien à sauvegarder ni à arrêter, on retire seulement la fiche du registre.
        if ((d.parametres.confirmation ?? '').trim() !== d.code) throw new ErreurSpawner('Suppression refusée : confirmation absente ou différente du code')
        await supprimerDossier(dossier)
        ctx.ecrire(`Client ${d.code} retiré du registre (jamais déployé)`)
        return
      }
      await cmd.supprimer(ctx, d.code, d.parametres.confirmation !== undefined ? { confirmation: d.parametres.confirmation } : {})
      return
    }
  }
}

const ranger = async (ctx: Contexte, nom: string, resultat: Resultat): Promise<void> => {
  const traitees = join(ctx.racine, DOSSIER_DEMANDES, DOSSIER_TRAITEES)
  await creerDossier(traitees, 0o775)
  await ecrireFichier(join(traitees, nom), `${JSON.stringify(resultat, null, 2)}\n`, 0o644)
  await supprimerFichier(join(ctx.racine, DOSSIER_DEMANDES, nom))
}

/** Traite une demande ; retourne `true` si elle a réussi. Ne lève jamais. */
const traiter = async (ctx: Contexte, nom: string, defaut: Pilote, verification?: OptionsVerification): Promise<void> => {
  const debut = ctx.maintenant().toISOString()
  let brut: unknown
  try {
    brut = JSON.parse(await readFile(join(ctx.racine, DOSSIER_DEMANDES, nom), 'utf8'))
  } catch {
    brut = undefined
  }
  const lue = schemaDemande.safeParse(brut)
  if (!lue.success) {
    await ranger(ctx, nom, { demande: { invalide: true }, debut, fin: ctx.maintenant().toISOString(), statut: 'echec', message: 'Demande invalide : ignorée' })
    return
  }
  const demande = lue.data
  const lignes: string[] = []
  const enfant: Contexte = {
    ...ctx,
    ecrire: (l) => {
      lignes.push(l)
      ctx.ecrire(l)
    },
    ecrireErreur: (l) => {
      lignes.push(l)
      ctx.ecrireErreur(l)
    },
  }
  delete (enfant as { demander?: unknown }).demander
  let statut: Resultat['statut'] = 'ok'
  let message = ''
  let erreur = ''
  const t0 = Date.now()
  const piloteLog = await piloteDuClient(ctx, demande.code, defaut)
  ctx.ecrire(`[veille] demande ${nom} : action=${demande.action} client=${demande.code} pilote=${piloteLog} (défaut ${defaut}) : début`)
  try {
    await executer(enfant, demande, defaut)
    message = lignes.join('\n')
  } catch (e) {
    statut = 'echec'
    erreur = messageErreur(e)
    message = [...lignes, erreur].join('\n')
    // Journal complet côté spawner (jamais dans la fiche) : type, message et début de la pile. Aucun secret n'est dans une erreur.
    const detail = e instanceof Error ? `${e.name} : ${e.message.slice(0, 800)}\n${(e.stack ?? '').split('\n').slice(1, 6).join('\n')}` : 'erreur inconnue'
    ctx.ecrireErreur(`[veille] demande ${nom} : action=${demande.action} client=${demande.code} : ÉCHEC après ${String(Date.now() - t0)} ms : ${detail}`)
  }
  ctx.ecrire(`[veille] demande ${nom} : action=${demande.action} client=${demande.code} : ${statut} en ${String(Date.now() - t0)} ms`)
  // Contrôle automatique : la demande a réussi, on vérifie que la stack répond vraiment (ecs, kubernetes).
  let echecVerification: string | null = null
  if (statut === 'ok' && verification !== undefined && piloteLog !== 'compose' && ['creer', 'appliquer', 'mettre-a-jour', 'demarrer'].includes(demande.action)) {
    try {
      echecVerification = await verifierStack(ctx, demande.code, pilotageDe(piloteLog).pilotage, piloteLog, verification)
    } catch (e) {
      ctx.ecrireErreur(`[verif] ${demande.code} : contrôle impossible : ${e instanceof Error ? e.message.slice(0, 300) : 'erreur'}`)
    }
  }
  message = message.slice(0, 4000)
  await ranger(ctx, nom, { demande, debut, fin: ctx.maintenant().toISOString(), statut, message })
  if (demande.action === 'supprimer' && statut === 'ok') return
  try {
    const pilote = await piloteDuClient(ctx, demande.code, defaut)
    // Une demande réussie efface la dernière erreur ; un échec la remplace (dernière ligne : le message de l'erreur).
    await rafraichirEtat(ctx, demande.code, pilotageDe(pilote).pilotage, pilote, statut === 'ok' ? echecVerification : (erreur.split('\n')[0] ?? 'échec'))
  } catch {
    // client sans fiche lisible (ex. création refusée avant l'écriture) : pas d'état à écrire
  }
}

/** Une passe : demandes en attente (ordre du nom de fichier = ordre de dépôt), puis état de chaque client. */
export const passer = async (ctx: Contexte, defaut: Pilote, verification?: OptionsVerification): Promise<number> => {
  const dossier = join(ctx.racine, DOSSIER_DEMANDES)
  await creerDossier(join(dossier, DOSSIER_TRAITEES), 0o775)
  const noms = (await readdir(dossier)).filter((n) => /^[0-9TZ]+-[a-z0-9-]+-[a-z-]+\.json$/.test(n)).sort()
  for (const nom of noms) await traiter(ctx, nom, defaut, verification)
  for (const code of await listerCodes(ctx.racine)) {
    try {
      const pilote = await piloteDuClient(ctx, code, defaut)
      await rafraichirEtat(ctx, code, pilotageDe(pilote).pilotage, pilote)
    } catch (e) {
      ctx.ecrireErreur(`État du client ${code} non mis à jour : ${e instanceof Error && e.message !== '' ? e.message.split('\n')[0] ?? '' : 'erreur'}`)
    }
  }
  return noms.length
}

export const veiller = async (ctx: Contexte, opts: OptionsVeille): Promise<void> => {
  const continuer = opts.continuer ?? ((): boolean => true)
  const attendre = opts.attendre ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  ctx.ecrire(`Veille : demandes dans ${join(ctx.racine, DOSSIER_DEMANDES)}, passe toutes les ${String(Math.round(opts.intervalleMs / 1000))} s`)
  for (;;) {
    try {
      await passer(ctx, opts.piloteParDefaut, opts.verification)
    } catch (e) {
      ctx.ecrireErreur(`Passe de veille en échec : ${e instanceof Error ? e.message.split('\n')[0] ?? '' : 'erreur'}`)
    }
    if (!continuer()) break
    await attendre(opts.intervalleMs)
  }
}
