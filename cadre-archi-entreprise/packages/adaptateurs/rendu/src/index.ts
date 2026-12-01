import { err, ok, type Result } from '@cadre/domaine'
import type { DonneesAdr, DonneesPackRevue, DonneesDossier, DonneesDossierPorte, DonneesNoteArbitrage, DonneesRoadmap, DonneesSchema, FormatDossier, ErreurRendu, RenduDocuments } from '@cadre/application'

export const ADAPTATEUR = 'rendu' as const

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

const adr = (a: DonneesAdr) => ({
  id: a.id, titre: couper(a.titre, TITRE_MAX), statut: a.statut, decideur: couper(a.decideur, TITRE_MAX),
  initiative: a.initiative === undefined ? null : couper(a.initiative, TITRE_MAX),
  contexte: couper(a.contexte, TEXTE_MAX), options: couper(a.options, TEXTE_MAX), decision: couper(a.decision, TEXTE_MAX), consequences: couper(a.consequences, TEXTE_MAX),
  regles_en_ecart: a.reglesEnEcart.slice(0, REGLES_MAX).map((r) => ({ id: r.id, titre: couper(r.titre, TITRE_MAX) })),
})

const paramBorne = (v: string | number | readonly string[]): string | number | string[] => {
  if (typeof v === 'string') return couper(v, TITRE_MAX)
  if (typeof v === 'number') return v
  return v.slice(0, 30).map((x) => couper(x, TITRE_MAX))
}

/** Paramètres d'un insight : textes coupés, listes bornées (les nombres passent tels quels). */
const params = (p: Readonly<Record<string, string | number | readonly string[]>>): Record<string, string | number | string[]> =>
  Object.fromEntries(Object.entries(p).slice(0, 20).map(([k, v]) => [k, paramBorne(v)]))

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
    })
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

  /** Roadmap : faits coupés aux bornes du service (bandes, barres, correspondances, insights). */
  roadmap(d: DonneesRoadmap): Promise<Result<Uint8Array, ErreurRendu>> {
    const t = (v: string): string => couper(v, TITRE_MAX)
    const insights = (i: DonneesRoadmap['insights']['simplifiee']) => ({
      bandeau: i.bandeau.slice(0, 20).map((x) => ({ code: x.code, ton: x.ton, params: params(x.params) })),
      lecture: i.lecture.slice(0, 20).map((x) => ({ code: x.code, ton: x.ton, params: params(x.params) })),
    })
    return this.#poster('/rendu/roadmap', {
      photographie: d.photographie, etat: d.etat,
      composition: d.composition.slice(0, 100).map((c) => ({ code: c.code, libelle: t(c.libelle), source: c.source, scenario: c.scenario === null ? null : t(c.scenario), statut: c.statut })),
      fenetre: d.fenetre, filtres: d.filtres, origines: d.origines.slice(0, 20), vues: d.vues,
      bandes: d.bandes.slice(0, 100).map((b) => ({
        code: b.code, libelle: t(b.libelle), source: b.source, scenario: b.scenario === null ? null : t(b.scenario), statut: b.statut, lignes: b.lignes, lignes_metro: b.lignesMetro,
        barres: b.barres.slice(0, 300).map((x) => ({
          initiative: x.initiative, titre: t(x.titre), origine: x.origine, rang_origine: x.rangOrigine, maturite: x.maturite, debut: x.debut, duree: x.duree, ligne: x.ligne, ligne_metro: x.ligneMetro,
          pointille: x.pointille, non_tenu: x.nonTenu, adherences: x.adherences, en_relation: x.enRelation, losanges: x.losanges.slice(0, 4),
        })),
      })),
      correspondances: d.correspondances.slice(0, 200).map((c) => ({
        fournit: c.fournit, fournit_titre: t(c.fournitTitre), fournit_portefeuille: c.fournitPortefeuille, attend: c.attend, attend_titre: t(c.attendTitre), attend_portefeuille: c.attendPortefeuille,
        nature: c.nature, criticite: c.criticite, etat: c.etat, ecart_mois: c.ecartMois, marge_mois: c.margeMois, date_tenable: c.dateTenable, fin_fournit: c.finFournit, debut_attend: c.debutAttend,
      })),
      flux: d.flux.slice(0, 400).map((c) => ({ fournit: c.fournit, attend: c.attend, n: c.n, non_tenues: c.nonTenues, tenues: c.tenues })),
      insights_simplifiee: insights(d.insights.simplifiee), insights_dependances: insights(d.insights.dependances),
      // Vue capacitaire : absente (omise du JSON) sans l'extension Capacité ; les faits sont ceux de l'écran, coupés aux bornes du service
      capacite: d.capacite === undefined ? undefined : {
        parametres: { dev_nominal: d.capacite.parametres.devNominal, dev_max: d.capacite.parametres.devMax, engagement_min_mois: d.capacite.parametres.engagementMinMois },
        resume: { squads: d.capacite.resume.squads, squads_an: d.capacite.resume.squadsAn, cout_total: d.capacite.resume.coutTotal },
        bandes: d.capacite.bandes.slice(0, 100).map((b) => ({
          code: b.code, libelle: t(b.libelle), source: b.source, scenario: b.scenario === null ? null : t(b.scenario), statut: b.statut, enveloppe: b.enveloppe, verdict: b.verdict,
          trimestres: b.trimestres.slice(0, 8), squads: b.squads.slice(0, 50).map((x) => ({ code: x.code, debut: x.debut, fin: x.fin, fin_effective: x.finEffective, etat: x.etat })),
          nouvelles: b.nouvelles.slice(0, 20), insights: b.insights.slice(0, 20).map((x) => ({ code: x.code, ton: x.ton, params: params(x.params) })),
        })),
        transverse: {
          equipes: d.capacite.transverse.equipes.slice(0, 20).map((e) => ({ code: e.code, libelle: t(e.libelle), trimestres: e.trimestres.slice(0, 8) })),
          insights: d.capacite.transverse.insights.slice(0, 40),
        },
      },
    })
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
