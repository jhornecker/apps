import { z } from 'zod'

/**
 * Codes neutres partagés par les schémas qui ne peuvent pas s'importer entre eux sans cycle (paramétrage des portefeuilles,
 * instances, validation). Réexportés par leurs modules d'origine.
 */

/**
 * Code neutre d'un portefeuille ou d'une origine : `snake_case`, jamais de `/` ni de `.` (un code ne peut sortir d'aucun chemin).
 * Le schéma de l'initiative ne vérifie que ce motif ; l'appartenance au paramétrage est une **alerte**, jamais un refus.
 */
export const CodeParametre = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/)
export type CodeParametre = z.infer<typeof CodeParametre>

/** Type d'instance : comité de portefeuille, comité DSI, revue d'architecture (extension Architecture), comité de mise en production (UX-E16, sans extension), comité d'investissement (UX-E21, sans extension : portes A, B et revues intermédiaires). */
export const TypeInstance = z.enum(['comite_portefeuille', 'comite_dsi', 'revue_architecture', 'comite_mep', 'comite_investissement'])
export type TypeInstance = z.infer<typeof TypeInstance>
