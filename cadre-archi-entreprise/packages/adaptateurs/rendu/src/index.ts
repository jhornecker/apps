import { err, ok, type Result } from '@cadre/domaine'
import { TYPES_SLIDE_OBJET } from '@cadre/application'
import type { DonneesAdr, DonneesDeckPorteB, DonneesPackRevue, DonneesDossier, DonneesDossierPorte, DonneesNoteArbitrage, DonneesRoadmap, DonneesSchema, DonneesSlideObjet, DiapositiveLue, FormatDossier, ErreurRendu, RenduDocuments } from '@cadre/application'

export const ADAPTATEUR = 'rendu' as const

/** Taille maximale du corps d'une slide par objet (le service borne chaque liste ; ceci évite un envoi démesuré). */
const CORPS_SLIDE_OBJET_MAX = 1_000_000

export type Fetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal; redirect: 'error' },
) => Promise<{ status: number; ok: boolean; headers?: { get(nom: string): string | null }; arrayBuffer(): Promise<ArrayBuffer> }>

export type OptionsRendu = {
  /** Racine du service, sur le réseau interne (ex. `http://rendu-python:8000`). */
  readonly url: string
  readonly langue?: string
  readonly client?: string
  readonly delaiMs?: number
  readonly tailleMax?: number
  readonly fetch?: Fetch
}

export const DELAI_DEFAUT_MS = 30_000
const TAILLE_MAX_DEFAUT = 50 * 1024 * 1024
const PPTX_SIGNATURE = [0x50, 0x4b] // « PK » : un pptx est une archive zip

/**
 * Bornes du contrat du service (modeles.py) : le domaine n'en a pas, donc l'adaptateur coupe plutôt que de laisser
 * un ADR légitime mais long se heurter à un 422 opaque. Le texte complet reste dans la fiche.
 */
const TITRE_MAX = 300
const TEXTE_MAX = 20_000
const LISTE_MAX = 100
const REGLES_MAX = 50
const NARRATION_MAX = 6000
const couper = (texte: string, max: number): string => (texte.length > max ? `${texte.slice(0, max - 1)}…` : texte)

/** Plafond de la réponse du service de lecture. */
const LECTURE_MAX = 40 * 1024 * 1024
const RAISONS_LECTURE = ['pptx_illisible', 'diapositive_inconnue'] as const
const SENS: readonly string[] = ['avant', 'deux', 'aucun']
const LIAISONS: readonly string[] = ['accroche', 'proximite', 'aucune']
const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const entier = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v)
const texte = (v: unknown): v is string => typeof v === 'string'
const liste = (v: unknown): unknown[] | undefined => (Array.isArray(v) ? v : undefined)

/**
 * Convertit la réponse du service (snake_case) en `DiapositiveLue` ; toute forme inattendue donne `undefined`. Les bornes (nombre de formes,
 * longueurs, position) sont revérifiées par l'application, qui ne fait pas confiance à un contenu issu d'un fichier utilisateur.
 */
const diapositiveLue = (corps: unknown): DiapositiveLue | undefined => {
  if (!estObjet(corps)) return undefined
  const { largeur, hauteur, nombre_diapositives: nombre } = corps
  const formes = liste(corps['formes'])
  const connecteurs = liste(corps['connecteurs'])
  const images = liste(corps['images'])
  if (!entier(largeur) || !entier(hauteur) || !entier(nombre) || formes === undefined || connecteurs === undefined || images === undefined) return undefined
  const boite = (o: Record<string, unknown>): boolean => entier(o['x']) && entier(o['y']) && entier(o['l']) && entier(o['h'])
  const lues: DiapositiveLue = { largeur, hauteur, nombreDiapositives: nombre, formes: [], connecteurs: [], images: [] }
  for (const f of formes) {
    if (!estObjet(f) || !entier(f['id']) || !texte(f['texte']) || !texte(f['forme']) || !boite(f)) return undefined
    ;(lues.formes as unknown[]).push({ id: f['id'], texte: f['texte'], forme: f['forme'], x: f['x'], y: f['y'], l: f['l'], h: f['h'] })
  }
  for (const c of connecteurs) {
    const { depart, arrivee } = estObjet(c) ? c : {}
    if (!estObjet(c) || !(depart === null || entier(depart)) || !(arrivee === null || entier(arrivee)) || !texte(c['texte'])) return undefined
    const { sens, liaison_depart: liaisonDepart, liaison_arrivee: liaisonArrivee, texte_voisin: texteVoisin } = c
    if (!SENS.includes(sens as string) || !LIAISONS.includes(liaisonDepart as string) || !LIAISONS.includes(liaisonArrivee as string) || !texte(texteVoisin)) return undefined
    ;(lues.connecteurs as unknown[]).push({ depart, arrivee, texte: c['texte'], sens, liaisonDepart, liaisonArrivee, texteVoisin })
  }
  for (const i of images) {
    if (!estObjet(i) || !texte(i['type']) || !texte(i['octets_base64']) || !boite(i)) return undefined
    ;(lues.images as unknown[]).push({ type: i['type'], octets: new Uint8Array(Buffer.from(i['octets_base64'], 'base64')), x: i['x'], y: i['y'], l: i['l'], h: i['h'] })
  }
  return lues
}

/** Clés en snake_case, récursivement (les valeurs ne changent pas) : le contrat du service Python. */
const versSnakeValeur = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(versSnakeValeur)
  if (v !== null && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), versSnakeValeur(x)]))
  return v
}
const versSnake = (v: object): object => versSnakeValeur(v) as object
const CORPS_DECK_MAX = 200_000

const adr = (a: DonneesAdr) => ({
  id: a.id, titre: couper(a.titre, TITRE_MAX), statut: a.statut, decideur: couper(a.decideur, TITRE_MAX),
  initiative: a.initiative === undefined ? null : couper(a.initiative, TITRE_MAX),
  contexte: couper(a.contexte, TEXTE_MAX), options: couper(a.options, TEXTE_MAX), decision: couper(a.decision, TEXTE_MAX), consequences: couper(a.consequences, TEXTE_MAX),
  regles_en_ecart: a.reglesEnEcart.slice(0, REGLES_MAX).map((r) => ({ id: r.id, titre: couper(r.titre, TITRE_MAX) })),
})

/** Revue intermédiaire du dossier (UX-E21-R5) : textes coupés aux bornes du service, listes bornées. */
const revueRendue = (r: NonNullable<DonneesDossierPorte['revue']>) => ({
  id: r.id, motif: r.motif, precision: r.precision === null ? null : couper(r.precision, 500), nature: r.nature,
  lots: { tous: r.lots.tous, lots: r.lots.lots.slice(0, 100).map((l) => ({ id: l.id, titre: couper(l.titre, TITRE_MAX) })) },
  volet: r.volet === null ? null : {
    avant: { montant: r.volet.avant.montant, duree_trimestres: r.volet.avant.dureeTrimestres }, demande: { montant: r.volet.demande.montant, duree_trimestres: r.volet.demande.dureeTrimestres },
    apres: { montant: r.volet.apres.montant, duree_trimestres: r.volet.apres.dureeTrimestres }, inchange: r.volet.inchange, decision: r.volet.decision,
  },
})

/** Client HTTP du service de rendu Python. Aucune erreur ne porte l'URL ni le corps. */
export class RenduDocumentsHttp implements RenduDocuments {
  readonly #o: Required<Omit<OptionsRendu, 'fetch'>> & { fetch: Fetch }

  constructor(options: OptionsRendu) {
    this.#o = {
      url: options.url.replace(/\/+$/, ''), langue: options.langue ?? 'fr', client: options.client ?? 'defaut',
      delaiMs: options.delaiMs ?? DELAI_DEFAUT_MS, tailleMax: options.tailleMax ?? TAILLE_MAX_DEFAUT,
      fetch: options.fetch ?? ((u, i) => fetch(u, i)),
    }
  }

  slideDecision(donnees: { adr: DonneesAdr }): Promise<Result<Uint8Array, ErreurRendu>> {
    return this.#poster('/rendu/slide-decision', { adr: adr(donnees.adr) })
  }

  /** La disposition vient du domaine (bornes déjà respectées par le schéma) : le service ne fait que la dessiner. */
  schema(d: DonneesSchema): Promise<Result<Uint8Array, ErreurRendu>> {
    return this.#poster('/rendu/schema', { niveau: d.niveau, titre: couper(d.titre, TITRE_MAX), disposition: d.disposition })
  }

  /** Faits et textes du dossier : coupés aux bornes du service (le texte complet reste dans la fiche). */
  dossier(d: { readonly format: FormatDossier; readonly dossier: DonneesDossier }): Promise<Result<Uint8Array, ErreurRendu>> {
    const x = d.dossier
    const t = (v: string): string => couper(v, TITRE_MAX)
    const n = x.narration
    return this.#poster('/rendu/dossier', {
      format: d.format,
      initiative: { ...x.initiative, titre: t(x.initiative.titre) },
      photographie: x.photographie,
      narration_par_ia: x.narrationParIa,
      narration: { synthese: couper(n.synthese, NARRATION_MAX), contexte: couper(n.contexte, NARRATION_MAX), solution: couper(n.solution, NARRATION_MAX), risques: couper(n.risques, NARRATION_MAX), recommandation: couper(n.recommandation, NARRATION_MAX) },
      qualification: x.qualification.slice(0, 20).map((q) => ({ question: q.question, reponse: couper(q.reponse, 2000) })),
      valeur: { cout: x.valeur.cout === null ? null : { build: x.valeur.cout.build, run_annuel: x.valeur.cout.runAnnuel, devise: x.valeur.cout.devise }, nature: x.valeur.nature.slice(0, 20), valeur_attendue: x.valeur.valeurAttendue === null ? null : couper(x.valeur.valeurAttendue, 2000), horizon_mois: x.valeur.horizonMois },
      enjeux: x.enjeux.slice(0, LISTE_MAX).map((e) => ({ id: e.id, titre: t(e.titre) })),
      gaps: x.gaps.slice(0, LISTE_MAX).map((g) => ({ id: g.id, titre: t(g.titre), niveau: g.niveau, priorite: g.priorite })),
      applications: x.applications.slice(0, LISTE_MAX).map((a) => ({ id: a.id, titre: t(a.titre), nature: a.nature, hebergement: a.hebergement, time: a.time, effet: a.effet })),
      regles: x.regles.slice(0, LISTE_MAX).map((r) => ({ id: r.id, titre: t(r.titre), force: r.force, evaluation: r.evaluation })),
      non_conformites: x.nonConformites.slice(0, LISTE_MAX).map((c) => ({ id: c.id, titre: t(c.titre), gravite: c.gravite, statut: c.statut })),
      adrs: x.adrs.slice(0, LISTE_MAX).map((a) => ({ id: a.id, titre: t(a.titre), statut: a.statut, decideur: t(a.decideur) })),
      schemas: x.schemas.slice(0, 2).map((s) => ({ niveau: s.niveau, titre: t(s.titre), disposition: s.disposition })),
    })
  }

  /** Dossier de porte : faits et textes coupés aux bornes du service. */
  dossierPorte(d: DonneesDossierPorte): Promise<Result<Uint8Array, ErreurRendu>> {
    const n = d.narration
    return this.#poster('/rendu/dossier-porte', {
      porte: d.porte, libelle: couper(d.libelle, TITRE_MAX), etat: d.etat, issue: d.issue, prevue: d.prevue, instance: d.instance,
      initiative: { id: d.initiative.id, titre: couper(d.initiative.titre, TITRE_MAX), validation: d.initiative.validation, complexite: d.initiative.complexite },
      photographie: d.photographie, narration_par_ia: d.narrationParIa,
      narration: { synthese: couper(n.synthese, NARRATION_MAX), attendus: couper(n.attendus, NARRATION_MAX), risques: couper(n.risques, NARRATION_MAX), recommandation: couper(n.recommandation, NARRATION_MAX) },
      score: d.score,
      attendus: d.attendus.slice(0, 50).map((a) => ({ code: a.code, statut: a.statut, note: a.note === null ? null : couper(a.note, 2000) })),
      alertes: d.alertes.slice(0, 50), avis: d.avis,
      ...(d.revue === undefined ? {} : { revue: revueRendue(d.revue) }),
    })
  }

  /** Deck de la porte B : faits et slides libres déjà vérifiés et bornés par le code ; le corps total est borné, le service revalide tout. */
  deckPorteB(d: DonneesDeckPorteB): Promise<Result<Uint8Array, ErreurRendu>> {
    const corps = versSnake({ faits: d.faits, narrationParIa: d.narrationParIa, recit: d.recit, libres: d.libres })
    if (JSON.stringify(corps).length > CORPS_DECK_MAX) return Promise.resolve(err({ code: 'rendu_refuse' }))
    return this.#poster('/rendu/deck-porte-b', corps)
  }

  /** Note d'arbitrage : faits coupés aux bornes du service. */
  noteArbitrage(d: DonneesNoteArbitrage): Promise<Result<Uint8Array, ErreurRendu>> {
    const t = (v: string): string => couper(v, TITRE_MAX)
    const ini = (i: DonneesNoteArbitrage['a']) => ({ id: i.id, titre: t(i.titre), statut: i.statut, portefeuille: i.portefeuille })
    return this.#poster('/rendu/note-arbitrage', {
      a: ini(d.a), b: ini(d.b), photographie: d.photographie, score: d.score, seuil: d.seuil, etat: d.etat, qualification: d.qualification,
      signaux: d.signaux.slice(0, 10).map((s) => ({ code: s.code, poids: s.poids, elements: s.elements.slice(0, 30) })),
      dependances: d.dependances.slice(0, 50), decision: d.decision, options: d.options.slice(0, 20),
    })
  }

  /** Roadmap, vision simple : faits coupés aux bornes du service (bandes, lignes, « à dater »). */
  roadmap(d: DonneesRoadmap): Promise<Result<Uint8Array, ErreurRendu>> {
    const t = (v: string): string => couper(v, TITRE_MAX)
    return this.#poster('/rendu/roadmap', {
      photographie: d.photographie, exercice: d.exercice, fenetre: d.fenetre,
      bandes: d.bandes.slice(0, 100).map((b) => ({
        genre: b.genre, code: b.code, libelle: b.libelle === null ? null : t(b.libelle),
        lignes: b.lignes.slice(0, 300).map((x) => ({
          initiative: x.initiative, titre: t(x.titre), teinte: x.teinte, debut: x.debut, duree: x.duree, situation: x.situation, dependances_non_tenues: x.dependancesNonTenues,
        })),
      })),
      a_dater: d.aDater.slice(0, 200).map((x) => ({ initiative: x.initiative, titre: t(x.titre), portefeuille: x.portefeuille, date_souhaitee: x.dateSouhaitee })),
    })
  }

  /**
   * Slide d'un objet : le contenu suit le contrat du service, validé côté service (champ inconnu ou hors borne : refus). `type` ne peut pas
   * être écrasé par le contenu, et le corps total est borné pour ne pas envoyer un export démesuré.
   */
  slideObjet(d: DonneesSlideObjet): Promise<Result<Uint8Array, ErreurRendu>> {
    if (!(TYPES_SLIDE_OBJET as readonly string[]).includes(d.type)) return Promise.resolve(err({ code: 'rendu_refuse' }))
    const corps = { objet: { ...d.contenu, type: d.type }, ...(d.date === undefined ? {} : { date: d.date }) }
    if (JSON.stringify(corps).length > CORPS_SLIDE_OBJET_MAX) return Promise.resolve(err({ code: 'rendu_refuse' }))
    return this.#poster('/rendu/slide-objet', corps)
  }

  packRevue(d: DonneesPackRevue): Promise<Result<Uint8Array, ErreurRendu>> {
    return this.#poster('/rendu/pack-revue', {
      revue: {
        id: d.revue.id, titre: couper(d.revue.titre, TITRE_MAX), instance: d.revue.instance, date: d.revue.date, duree_min: d.revue.dureeMin,
        membres: d.revue.membres.slice(0, LISTE_MAX).map((m) => couper(m, TITRE_MAX)),
      },
      sujets: d.sujets.slice(0, LISTE_MAX).map((s) => ({
        ordre: s.ordre, id: s.id, type: s.type, titre: couper(s.titre, TITRE_MAX), duree_min: s.dureeMin ?? null,
        decideur: s.decideur === undefined ? null : couper(s.decideur, TITRE_MAX), statut: s.statut ?? null,
      })),
      adrs: d.adrs.slice(0, LISTE_MAX).map(adr),
    })
  }

  /**
   * Lit une diapositive (`POST /lecture/diapositive`) : le pptx part en base64, le service décrit sans rien dessiner. Réponse revalidée ici
   * (le service est de confiance, pas son contenu : il vient d'un fichier utilisateur).
   */
  async lireDiapositive(d: { readonly pptx: Uint8Array; readonly diapositive: number }): Promise<Result<DiapositiveLue, ErreurRendu>> {
    let reponse
    try {
      reponse = await this.#o.fetch(`${this.#o.url}/lecture/diapositive`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pptx_base64: Buffer.from(d.pptx).toString('base64'), diapositive: d.diapositive }),
        signal: AbortSignal.timeout(this.#o.delaiMs),
        redirect: 'error',
      })
    } catch {
      return err({ code: 'rendu_indisponible' })
    }
    if (reponse.status === 502 || reponse.status === 503 || reponse.status === 504) return err({ code: 'rendu_indisponible' })
    try {
      const octets = new Uint8Array(await reponse.arrayBuffer())
      if (octets.byteLength > LECTURE_MAX) return err({ code: 'rendu_refuse' })
      const corps: unknown = JSON.parse(new TextDecoder().decode(octets))
      if (!reponse.ok) {
        const raison = estObjet(corps) ? RAISONS_LECTURE.find((r) => r === corps['erreur']) : undefined
        return err(raison === undefined ? { code: 'rendu_refuse' } : { code: 'rendu_refuse', raison })
      }
      const lue = diapositiveLue(corps)
      return lue === undefined ? err({ code: 'rendu_refuse' }) : ok(lue)
    } catch {
      return err({ code: 'rendu_refuse' })
    }
  }

  async #poster(chemin: string, corps: object): Promise<Result<Uint8Array, ErreurRendu>> {
    let reponse
    try {
      reponse = await this.#o.fetch(`${this.#o.url}${chemin}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ langue: this.#o.langue, client: this.#o.client, ...corps }),
        signal: AbortSignal.timeout(this.#o.delaiMs),
        redirect: 'error',
      })
    } catch {
      return err({ code: 'rendu_indisponible' })
    }
    if (reponse.status === 502 || reponse.status === 503 || reponse.status === 504) return err({ code: 'rendu_indisponible' })
    if (!reponse.ok) return err({ code: 'rendu_refuse' })
    // Plafond contrôlé avant de tout mettre en mémoire quand le service annonce la taille.
    if (Number(reponse.headers?.get('content-length') ?? 0) > this.#o.tailleMax) return err({ code: 'rendu_refuse' })
    try {
      const octets = new Uint8Array(await reponse.arrayBuffer())
      if (octets.byteLength > this.#o.tailleMax || !PPTX_SIGNATURE.every((b, i) => octets[i] === b)) return err({ code: 'rendu_refuse' })
      return ok(octets)
    } catch {
      return err({ code: 'rendu_refuse' })
    }
  }
}
