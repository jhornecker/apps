import { z } from 'zod'
import type { DonneeAssistant } from '../ports/assistant.ts'
import type { OrdreConstruction } from '../requetes/ordre-construction.ts'

const phrase = z.string().trim().min(1).max(300)

/** Le commentaire que l'assistant rédige pour la zone de droite de la slide d'ordre de construction ; les faits et les chiffres sont posés par le code. */
export const SortieLectureOrdre = z.strictObject({ lecture: z.array(phrase).min(1).max(4) })
export type SortieLectureOrdre = z.infer<typeof SortieLectureOrdre>

const pluriel = (n: number, un: string, plusieurs: string): string => `${String(n)} ${n > 1 ? plusieurs : un}`

/** Faits de l'ordre en texte, un par ligne : ce que voit le modèle et ce que la slide affiche sans assistant. */
export const faitsLectureOrdre = (o: OrdreConstruction): string[] => [
  ...(o.bloques.length === 0 ? [] : [`${pluriel(o.bloques.length, 'boucle de dépendances', 'boucles de dépendances')} à trancher : ${o.bloques.map((b) => b.initiatives.map((i) => i.id).join(' ↔ ')).join(' ; ')}`]),
  ...o.conflits.map((c) => `Date en conflit : ${c.amont} doit précéder ${c.aval} mais démarre ${pluriel(c.ecart, 'trimestre', 'trimestres')} trop tard`),
  ...(o.pointBloquant === null ? [] : [`Point bloquant : ${o.pointBloquant.initiative} (${pluriel(o.pointBloquant.touchees, 'initiative touchée', 'initiatives touchées')})`]),
  `${pluriel(o.liensTenus, 'lien tenu', 'liens tenus')} par les dates`,
]

export const donneesLectureOrdre = (o: OrdreConstruction): readonly DonneeAssistant[] => [
  { nom: 'consigne', contenu: 'Commente en 2 à 4 phrases l\'ordre de construction : ce qui ne tient pas et ce qu\'il faut trancher en premier.' },
  { nom: 'faits', contenu: faitsLectureOrdre(o).join('\n') },
]

/** Lecture sans assistant : les faits eux-mêmes, sans phrase rédigée. */
export const lectureOrdreDegradee = (o: OrdreConstruction): string[] => faitsLectureOrdre(o).slice(0, 6)
