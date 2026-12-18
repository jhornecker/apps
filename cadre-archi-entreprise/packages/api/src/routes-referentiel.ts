import type { FastifyInstance } from 'fastify'
import { PersonneDesignee, DecisionId, AppId, CapId, NiveauCapacite, DateIso, EnjId, FamilleRegle, ForceRegle, GapId, GraviteNc, HebergementApplication, IniId, CodeCalcul, ModeMesure, NiveauEnjeu, UniteResultat, NatureApplication, NcId, NiveauRegle, OrigineEnjeu, PrioriteGap, SourceNc, StatutApplication, StatutRegle, ClassementTime, Criticite, VerificationRegle, RegId } from '@cadre/domaine'
import { z } from 'zod'
import { commande, lecture } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { DescriptionTypeModele } from '@cadre/application'
import { sortieObjet, optionnel } from './routes-communs.ts'

export const enregistrerRoutesReferentiel = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  // UX-E18-F09 : décrire les champs d'un type (ex-outil `decrire_type` du chat), pour l'assistant et, plus tard, les clients externes.
  lecture(serveur, deps, '/catalogue/types/:type', strict({ type: z.string().max(40) }), DescriptionTypeModele, (c, e) => c.decrireTypeSaisie(e))
  // Non-conformités
  commande(serveur, deps, 'ouvrirNc', strict({
    titre: z.string(), regle: RegId, concerne: z.union([IniId, AppId]), gravite: GraviteNc, source: SourceNc,
    responsable: optionnel(PersonneDesignee), echeance: optionnel(DateIso), corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.ouvrirNc(e))
  commande(serveur, deps, 'accepterNcParAdr', strict({ nc: NcId, adr: DecisionId, dateRevue: optionnel(DateIso) }), sortieObjet, (c, e) => c.accepterNcParAdr(e))
  commande(serveur, deps, 'rattacherNcAGap', strict({ nc: NcId, gap: GapId }), sortieObjet, (c, e) => c.rattacherNcAGap(e))
  commande(serveur, deps, 'leverNc', strict({ nc: NcId }), sortieObjet, (c, e) => c.leverNc(e))

  // Référentiel
  const champsRegle = {
    titre: z.string(), niveau: NiveauRegle, force: ForceRegle, verification: VerificationRegle, critere: z.string(),
    applicabilite: z.array(z.string().regex(/^[a-z][a-z0-9_]*$/)), source: z.string().nullable(), corps: z.string(),
  }
  commande(serveur, deps, 'creerRegle', strict({
    famille: FamilleRegle, statut: optionnel(z.enum(['brouillon', 'active'])),
    ...champsRegle, applicabilite: optionnel(champsRegle.applicabilite), source: optionnel(champsRegle.source), corps: optionnel(champsRegle.corps),
  }), sortieObjet, (c, e) => c.creerRegle(e))
  commande(serveur, deps, 'modifierRegle', strict({
    id: RegId, statut: optionnel(StatutRegle),
    titre: optionnel(champsRegle.titre), niveau: optionnel(NiveauRegle), force: optionnel(ForceRegle), verification: optionnel(VerificationRegle),
    critere: optionnel(champsRegle.critere), applicabilite: optionnel(champsRegle.applicabilite), source: optionnel(champsRegle.source), corps: optionnel(champsRegle.corps),
  }), sortieObjet, (c, e) => c.modifierRegle(e))
  commande(serveur, deps, 'creerGap', strict({
    titre: z.string(), priorite: PrioriteGap, etatActuel: z.string(), etatCible: z.string(), echeance: optionnel(DateIso.nullable()),
    enjeu: optionnel(EnjId), applications: optionnel(z.array(AppId)), corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.creerGap(e))
  const texteOuNull = optionnel(z.string().nullable())
  // Création rapide d'une application depuis l'arbre des liens d'une fiche (ArbreLiens) : le titre et trois valeurs neutres, le reste se complète sur la fiche.
  commande(serveur, deps, 'creerApplication', strict({
    titre: z.string(), nature: NatureApplication, hebergement: HebergementApplication, criticite: Criticite, statut: optionnel(z.enum(['actuelle', 'cible'])),
    domaine: texteOuNull, editeur: texteOuNull, utilisateurs: optionnel(z.number().int().min(0).max(100_000_000)),
  }), sortieObjet, (c, e) => c.creerApplication(e))
  commande(serveur, deps, 'creerEnjeu', strict({
    titre: z.string(), origine: optionnel(OrigineEnjeu), niveau: optionnel(NiveauEnjeu), strategique: optionnel(EnjId), porteur: optionnel(PersonneDesignee),
    horizon: optionnel(z.number().int()), corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.creerEnjeu(e))
  // Résultats clés d'un enjeu opérationnel (LLD enjeux-okr § 2.6) : l'ID `KR-n` et la date de mise à jour sont posés par le serveur
  const valeursResultat = {
    unite: optionnel(UniteResultat), depart: optionnel(z.number().nullable()), actuel: optionnel(z.number().nullable()),
    cible: optionnel(z.number().nullable()), echeance: optionnel(DateIso.nullable()), calcul: optionnel(CodeCalcul.nullable()),
  }
  const idResultat = z.string().regex(/^KR-\d{1,2}$/)
  commande(serveur, deps, 'ajouterResultatCle', strict({ enjeu: EnjId, libelle: z.string(), mode: ModeMesure, ...valeursResultat }), sortieObjet, (c, e) => c.ajouterResultatCle(e))
  commande(serveur, deps, 'modifierResultatCle', strict({ enjeu: EnjId, resultat: idResultat, libelle: optionnel(z.string()), mode: optionnel(ModeMesure), ...valeursResultat }), sortieObjet, (c, e) => c.modifierResultatCle(e))
  // UX-E42 : déprécier, rétablir (jamais retirer) ; supprimer seulement un enjeu rattaché à rien
  const motif = z.string().max(500)
  commande(serveur, deps, 'deprecierResultatCle', strict({ enjeu: EnjId, resultat: idResultat, motif }), sortieObjet, (c, e) => c.deprecierResultatCle(e))
  commande(serveur, deps, 'retablirResultatCle', strict({ enjeu: EnjId, resultat: idResultat, motif: optionnel(motif) }), sortieObjet, (c, e) => c.retablirResultatCle(e))
  commande(serveur, deps, 'deprecierEnjeu', strict({
    id: EnjId, motif, empreinte: optionnel(z.string()),
    operationnels: optionnel(z.discriminatedUnion('mode', [z.strictObject({ mode: z.literal('deprecier') }), z.strictObject({ mode: z.literal('rattacher'), vers: EnjId })])),
  }), sortieObjet, (c, e) => c.deprecierEnjeu(e))
  commande(serveur, deps, 'retablirEnjeu', strict({ id: EnjId, motif: optionnel(motif), empreinte: optionnel(z.string()) }), sortieObjet, (c, e) => c.retablirEnjeu(e))
  commande(serveur, deps, 'supprimerEnjeu', strict({ id: EnjId, motif, empreinte: optionnel(z.string()) }), z.object({ id: EnjId }), (c, e) => c.supprimerEnjeu(e))
  commande(serveur, deps, 'creerCapacite', strict({
    titre: z.string(), niveau: NiveauCapacite, parent: optionnel(CapId), responsableMetier: optionnel(PersonneDesignee),
    maturiteActuelle: optionnel(z.number().int()), maturiteCible: optionnel(z.number().int()), criticite: optionnel(Criticite), corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.creerCapacite(e))
  // Capacités orphelines (ADR projet) : suppression sans cascade, rattachement d'une orpheline
  commande(serveur, deps, 'supprimerCapacite', strict({ id: CapId }), z.object({ id: CapId, enfantsDetaches: z.array(CapId) }), (c, e) => c.supprimerCapacite(e))
  commande(serveur, deps, 'rattacherCapacite', strict({ id: CapId, parent: CapId }), sortieObjet, (c, e) => c.rattacherCapacite(e))
  const note = optionnel(z.number().int().nullable())
  commande(serveur, deps, 'mettreAJourApplication', strict({
    id: AppId, titre: optionnel(z.string()), statut: optionnel(StatutApplication), domaine: texteOuNull, responsableMetier: optionnel(PersonneDesignee.nullable()),
    responsableIt: optionnel(PersonneDesignee.nullable()), nature: optionnel(NatureApplication), editeur: texteOuNull, version: texteOuNull, stack: optionnel(z.array(z.string())),
    hebergement: optionnel(HebergementApplication), finSupport: note, time: optionnel(ClassementTime.nullable()), timeJustification: texteOuNull,
    criticite: optionnel(Criticite), adequationFonctionnelle: note, santeTechnique: note, corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.mettreAJourApplication(e))
}
