import { err, IniId, modulerLesTrimestres, ok, releverLeConsomme, trimestreDeDate, Trimestre, type Initiative, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { invalide, modifierInitiative } from './budget-initiative.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Consommé réel et modulation des trimestres restants (UX-E36, LLD `docs/lld/consomme-decisions-serveur.md` § 4.1 et 4.2). Écrivent l'initiative seule :
// aucun effet sur l'exercice budgétaire (Q5). Le consommé est saisi à la main en V1 ; l'import (GTA, plus tard) passera par la même commande.

const Empreinte = z.string().min(1).max(64).optional()
const Montant = z.number().finite().int().min(0).max(1_000_000_000_000)
const EntreeReleve = z.strictObject({
  id: IniId, empreinte: Empreinte, trimestre: Trimestre, euros: Montant.nullable(), jours: z.number().finite().min(0).max(100_000).nullable().optional(),
  source: z.enum(['saisie', 'import']).optional(),
})
const EntreeModulation = z.strictObject({
  id: IniId, empreinte: Empreinte, trimestres: z.array(z.strictObject({ trimestre: Trimestre, montant: Montant.nullable() })).min(1).max(40),
})
export type EntreeReleverConsomme = Omit<z.input<typeof EntreeReleve>, 'id'> & { id: IniId }
export type EntreeModulerTrimestres = Omit<z.input<typeof EntreeModulation>, 'id'> & { id: IniId }

/** Chef de projet sur la sienne (quel que soit son statut non final), architecte et décideur sur toutes (même garde que le reste à faire). */
const GARDE = { porteurSeulementSurLesSiennes: true, dispenses: ['decideur'], porteurTousStatuts: true } as const

const refus = (champ: string, detail: string): Result<never, ErreurCommande> => err(validation(champ, detail))

/** Relève (ou corrige, ou retire) le consommé réel d'un trimestre : un relevé remplace celui du même trimestre. */
export const releverConsomme =
  (deps: DepsEcriture) =>
  async (entree: EntreeReleverConsomme): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeReleve.safeParse(entree)
    return modifierInitiative(deps, 'releverConsomme', entree.id, lu.success ? lu.data.empreinte : undefined, GARDE, (i) => {
      if (!lu.success) return err(invalide(lu.error))
      const maintenant = deps.horloge.aujourdhui()
      const r = releverLeConsomme(i, { trimestre: lu.data.trimestre, euros: lu.data.euros, jours: lu.data.jours ?? null, source: lu.data.source ?? 'saisie' }, trimestreDeDate(maintenant), { le: maintenant, par: deps.identite.utilisateur()?.id ?? 'inconnu' })
      return r.ok ? ok(r.valeur) : refus('trimestre', r.erreur)
    })
  }

/** Module le prévu de trimestres sans relevé (`montant` nul : prévu d'origine). Un trimestre après la fin prévue allonge la durée, un 0 sur les derniers la raccourcit. */
export const modulerTrimestres =
  (deps: DepsEcriture) =>
  async (entree: EntreeModulerTrimestres): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeModulation.safeParse(entree)
    return modifierInitiative(deps, 'modulerTrimestres', entree.id, lu.success ? lu.data.empreinte : undefined, GARDE, (i) => {
      if (!lu.success) return err(invalide(lu.error))
      const r = modulerLesTrimestres(i, lu.data.trimestres, trimestreDeDate(deps.horloge.aujourdhui()))
      return r.ok ? ok(r.valeur) : refus('trimestres', r.erreur)
    })
  }
