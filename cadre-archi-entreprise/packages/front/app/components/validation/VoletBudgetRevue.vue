<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleEtatChamp from '~/components/fiches/PastilleEtatChamp.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { DemandeProposeeApi, LigneVoletApi, LotRevueApi, MaturiteApi, NatureDemandeApi, PerimetreRevueApi, PerimetreSaisieApi, VoletBudgetApi } from '~/api/revues.types'
import { codeLot, codesLots, eurosDepuisK, listeDe, lotsDuPerimetre } from '~/utils/revues-engagement'

/**
 * Volet « Validation budgétaire » (UX-E21, maquette R1, branché sur le serveur en R6) : quatre cases dans le même ordre. Avant la séance : déjà validé,
 * demande (initiale ou supplémentaire), budget après, décision du comité. Après la séance, le volet est figé (instantané) : budget avant, demande,
 * accordé, budget du projet. Le même composant sert la carte de la revue (onglet Gouvernance, avec saisie de la demande) et la fiche décision (lecture).
 * Aucun calcul ici : tout vient de `voletBudget` côté serveur ; sans l'extension Budget, seules les durées existent.
 */
export type ModificationDemande = { nature?: NatureDemandeApi; montant?: number | null; duree?: number | null; perimetre?: PerimetreSaisieApi }
const props = defineProps<{
  volet: VoletBudgetApi
  figee?: boolean
  /** Revue intermédiaire : titre des issues possibles et libellé « Porte A + Porte B » sans objet ici. */
  perimetre: PerimetreRevueApi
  horsDemande?: readonly LotRevueApi[]
  /** Issues que le comité peut rendre (codes neutres), dites dans la case « Décision du comité ». */
  issues?: readonly string[]
  maturite?: MaturiteApi
  /** Fiche décision : étiquette de l'option dont le volet suit les chiffres (« Option 1 »). */
  option?: string
  /** Fiche décision : le volet est en lecture, les chiffres suivent l'option au lieu d'être saisis. */
  lecture?: boolean
  /** Pastille d'en-tête (« chiffrage macro avant la porte B, ferme après »). */
  entete?: string
  decideur?: string
  /** Saisie de la demande sur la carte de la revue : lots de l'initiative et verrou pendant un envoi. */
  edition?: { lots: readonly LotRevueApi[]; occupe: boolean }
  /** Demande reprise du chiffrage par le serveur (UX-E32-F04) : montant et durée préremplis, « proposé » tant que la demande n'est pas validée. */
  propose?: DemandeProposeeApi | null
  /** Demande validée telle que proposée : l'origine « chiffrage » se lit en infobulle. */
  validee?: { origine: 'chiffrage' | 'personne' } | null
}>()
const emit = defineEmits<{ modifier: [modification: ModificationDemande] }>()
const { t, locale } = useI18n()
const { formaterMontantK } = useFormatBudget()

/** Montant en k€ avec unité ; sans l'extension Budget (montant absent) : la durée seule. */
const montant = (l: LigneVoletApi): string => (l.montant === null ? '' : formaterMontantK(l.montant))
const duree = (n: number | null): string => (n === null ? '' : t('revue.budget.trimestres', { n }, n))
const principal = (l: LigneVoletApi): string => (l.montant !== null ? montant(l) : duree(l.dureeTrimestres) || t('revue.budget.inchange'))
const secondaire = (l: LigneVoletApi): string => (l.montant !== null ? duree(l.dureeTrimestres) : '')

const lotsTexte = computed(() => (props.perimetre.portee === 'initiative' ? t('revue.budget.toute') : t(props.perimetre.lots.length === 1 ? 'revue.budget.lot' : 'revue.budget.lots', { liste: lotsDuPerimetre(props.perimetre, locale.value) })))
const demande = computed(() => props.volet.demande.ecart)
const decisionLibelle = computed(() => t(`revue.volet.decision.${props.volet.decision}`))
/** Tant que la demande proposée n'est pas validée, « budget après » montre ce qu'il serait si on la valide (déjà validé + demande proposée) : l'aperçu ne s'écrit pas. */
const apresAffiche = computed<LigneVoletApi>(() => {
  const p = props.propose
  if (p == null || props.volet.demande.ecart.montant !== null) return props.volet.apres
  return { montant: p.ecart.montant === null ? props.volet.apres.montant : (props.volet.avant.montant ?? 0) + p.ecart.montant, dureeTrimestres: p.total.dureeTrimestres ?? props.volet.apres.dureeTrimestres }
})
const accordeLigne = computed(() => props.volet.accorde?.ecart ?? props.volet.demande.ecart)
const accordeNature = computed(() => (props.volet.accorde === null || props.volet.accorde.enTotalite ? t('revue.budget.en_totalite') : t('revue.budget.en_partie')))
const issuesTexte = computed(() => (props.issues ?? []).map((i) => t(`revue.issue.${i}`)).join(' · '))
const chiffrage = computed(() => (props.maturite === undefined ? '' : t('revue.budget.chiffrage', { valeur: t(`validation.confiance.${props.maturite}`), lots: lotsTexte.value })))

// --- Saisie de la demande (carte de la revue) ---
const saisieMontant = ref('')
watch(() => [demande.value.montant, props.propose?.ecart.montant] as const, ([m, p]) => { saisieMontant.value = props.propose ? String(Math.round((p ?? 0) / 1000)) : m === null ? '' : String(Math.round(m / 1000)) }, { immediate: true })
const validerProposition = (): void => {
  if (props.propose) emit('modifier', { montant: props.propose.ecart.montant, duree: props.propose.ecart.dureeTrimestres })
}
const validerMontant = (): void => {
  const euros = eurosDepuisK(saisieMontant.value)
  if (euros !== demande.value.montant) emit('modifier', { montant: euros })
}
const choixDuree = computed(() => [...new Set([...Array.from({ length: 8 }, (_, i) => i + 1), ...(demande.value.dureeTrimestres === null ? [] : [demande.value.dureeTrimestres])])].toSorted((a, b) => a - b))
const changerDuree = (e: Event): void => {
  const v = (e.target as HTMLSelectElement).value
  emit('modifier', { duree: v === '' ? null : Number(v) })
}
const tousLots = computed(() => props.edition?.lots ?? [])
const choisis = computed(() => new Set(props.perimetre.portee === 'lots' ? codesLots(props.perimetre.lots) : []))
const libelleChoix = computed(() => (props.perimetre.portee === 'initiative' ? t('revue.budget.toute') : listeDe(codesLots(props.perimetre.lots), locale.value)))
const basculerLot = (lot: LotRevueApi, e: Event): void => {
  const coche = (e.target as HTMLInputElement).checked
  const ids = new Set(props.perimetre.portee === 'lots' ? props.perimetre.lots.map((l) => l.id) : [])
  if (coche) ids.add(lot.id)
  else ids.delete(lot.id)
  emit('modifier', { perimetre: ids.size === 0 ? { portee: 'initiative' } : { portee: 'lots', lots: tousLots.value.filter((l) => ids.has(l.id)).map((l) => l.id) } })
}
const toutePortee = (): void => { emit('modifier', { perimetre: { portee: 'initiative' } }) }
</script>

<template>
  <section
    class="volet"
    :class="{ 'volet--fige': figee }"
    data-testid="volet-budget"
    :aria-label="t('revue.budget.titre')"
  >
    <h3>
      {{ t('revue.budget.titre') }}
      <span
        v-if="figee"
        class="note-bleue"
      >{{ t('revue.budget.figee') }}</span>
      <span
        v-else-if="entete"
        class="note-bleue"
      >{{ entete }}</span>
      <span
        v-if="lecture && !figee"
        class="note-bleue"
      >{{ t('revue.budget.suit_option') }}</span>
    </h3>

    <div
      v-if="!figee"
      class="cases"
    >
      <div class="case">
        <p class="etiquette">
          {{ t('revue.budget.deja_valide') }}
        </p>
        <p class="montant">
          {{ principal(volet.avant) }}
        </p>
        <p class="detail">
          {{ secondaire(volet.avant) }}<template v-if="secondaire(volet.avant)">
            ·
          </template>{{ t('revue.budget.repris') }}
        </p>
      </div>
      <span
        class="signe"
        aria-hidden="true"
      >{{ '+' }}</span>
      <div class="case case--demande">
        <p class="etiquette">
          {{ option ? t('revue.budget.demande_option', { nature: t(`revue.budget.${volet.demande.nature}`), option }) : t('revue.budget.demande') }}
        </p>
        <div
          v-if="edition"
          class="bascule"
          role="group"
          :aria-label="t('revue.budget.nature')"
        >
          <button
            v-for="n in (['initiale', 'supplementaire'] as const)"
            :key="n"
            type="button"
            :class="{ actif: volet.demande.nature === n }"
            :aria-pressed="volet.demande.nature === n"
            :disabled="edition.occupe"
            @click="volet.demande.nature !== n && emit('modifier', { nature: n })"
          >
            {{ t(`revue.budget.${n}`) }}
          </button>
        </div>
        <p
          v-if="edition && (volet.avant.montant !== null || propose)"
          class="montant"
        >
          <input
            v-model="saisieMontant"
            type="text"
            inputmode="numeric"
            class="saisie-montant"
            :disabled="edition.occupe"
            :aria-label="t('revue.budget.montant')"
            @change="validerMontant"
            @keydown.enter.prevent="validerMontant"
          > {{ t('revue.budget.unite') }}
        </p>
        <div
          v-if="edition && propose"
          class="propose"
          data-testid="demande-proposee"
        >
          <PastilleEtatChamp etat="propose" />
          <small>{{ t('assistant_d_abord.revue.propose') }} · {{ duree(propose.total.dureeTrimestres) }}</small>
          <small v-if="propose.mention">{{ t('assistant_d_abord.revue.a_ajuster') }}</small>
          <button
            type="button"
            class="bouton principal"
            :disabled="edition.occupe"
            :title="t('assistant_d_abord.revue.valider_aide')"
            @click="validerProposition"
          >
            {{ t('assistant_d_abord.revue.valider') }}
          </button>
        </div>
        <PastilleEtatChamp
          v-else-if="edition && validee"
          etat="saisi"
          :origine="validee.origine"
        />
        <p
          v-if="!(edition && (volet.avant.montant !== null || propose))"
          class="montant"
        >
          {{ volet.inchange ? t(figee ? 'revue.budget.inchange' : 'revue.budget.a_saisir') : principal(demande) }}
        </p>
        <div
          v-if="edition"
          class="reglages"
        >
          <details class="perimetre">
            <summary>{{ t('revue.budget.perimetre') }} : <strong>{{ libelleChoix }}</strong></summary>
            <fieldset :disabled="edition.occupe">
              <legend class="sr">
                {{ t('revue.budget.perimetre') }}
              </legend>
              <label>
                <input
                  type="radio"
                  :checked="perimetre.portee === 'initiative'"
                  @change="toutePortee"
                > {{ t('revue.budget.toute') }}
              </label>
              <label
                v-for="l in tousLots"
                :key="l.id"
              >
                <input
                  type="checkbox"
                  :checked="choisis.has(codeLot(l.id))"
                  @change="basculerLot(l, $event)"
                > {{ codeLot(l.id) }} · {{ l.titre }}
              </label>
            </fieldset>
          </details>
          <label>{{ t('revue.budget.duree') }}
            <select
              :value="demande.dureeTrimestres ?? propose?.ecart.dureeTrimestres ?? ''"
              :disabled="edition.occupe"
              @change="changerDuree"
            >
              <option value="">—</option>
              <option
                v-for="n in choixDuree"
                :key="n"
                :value="n"
              >{{ t('revue.budget.trimestres', { n }, n) }}</option>
            </select>
          </label>
        </div>
        <p
          v-else
          class="detail"
        >
          {{ lotsTexte }}<template v-if="demande.montant !== null && demande.dureeTrimestres !== null">
            · {{ duree(demande.dureeTrimestres) }}
          </template>
        </p>
      </div>
      <span
        class="signe"
        aria-hidden="true"
      >{{ '=' }}</span>
      <div class="case">
        <p class="etiquette">
          {{ t('revue.budget.apres') }}
        </p>
        <p class="montant">
          {{ principal(apresAffiche) }}
        </p>
        <p class="detail">
          {{ secondaire(apresAffiche) }}<template v-if="secondaire(apresAffiche)">
            ·
          </template>{{ t('revue.budget.apres_si') }}
        </p>
      </div>
      <span
        class="signe"
        aria-hidden="true"
      >{{ '→' }}</span>
      <div class="case case--decision">
        <p class="etiquette">
          {{ t('revue.budget.decision') }}
        </p>
        <p class="montant montant--attente">
          {{ volet.decision === 'en_attente' ? t('revue.budget.a_rendre') : decisionLibelle }}
        </p>
        <p
          v-if="issuesTexte"
          class="detail"
        >
          {{ issuesTexte }}
        </p>
      </div>
    </div>

    <div
      v-else
      class="cases"
    >
      <div class="case">
        <p class="etiquette">
          {{ t('revue.budget.avant') }}
        </p>
        <p class="montant">
          {{ principal(volet.avant) }}
        </p>
        <p class="detail">
          {{ secondaire(volet.avant) }}
        </p>
      </div>
      <span
        class="signe"
        aria-hidden="true"
      >{{ '+' }}</span>
      <div class="case">
        <p class="etiquette">
          {{ t(`revue.budget.demande_${volet.demande.nature}`) }}
        </p>
        <p class="montant">
          {{ volet.inchange ? t(figee ? 'revue.budget.inchange' : 'revue.budget.a_saisir') : principal(demande) }}
        </p>
        <p class="detail">
          {{ lotsTexte }}<template v-if="demande.montant !== null && demande.dureeTrimestres !== null">
            · {{ duree(demande.dureeTrimestres) }}
          </template>
        </p>
      </div>
      <span
        class="signe"
        aria-hidden="true"
      >{{ '→' }}</span>
      <div class="case">
        <p class="etiquette">
          {{ t('revue.budget.accorde') }}
        </p>
        <p class="montant montant--vert">
          {{ volet.decision === 'refuse' || volet.decision === 'reporte' ? t('revue.budget.rien') : principal(accordeLigne) }}
        </p>
        <p class="detail">
          {{ accordeNature }}<template v-if="decideur">
            · {{ t('revue.budget.par', { nom: decideur }) }}
          </template>
        </p>
      </div>
      <span
        class="signe"
        aria-hidden="true"
      >{{ '=' }}</span>
      <div class="case">
        <p class="etiquette">
          {{ t('revue.budget.budget_projet') }}
        </p>
        <p class="montant">
          {{ principal(volet.apres) }}
        </p>
        <p class="detail">
          <strong class="vert">{{ decisionLibelle }}</strong><template v-if="chiffrage">
            · {{ chiffrage }}
          </template>
        </p>
      </div>
    </div>

    <p
      v-if="!figee && horsDemande && horsDemande.length > 0"
      class="hors"
      data-testid="hors-demande"
    >
      <strong>{{ t('revue.budget.hors_demande', { lots: listeDe(codesLots(horsDemande), locale), n: horsDemande.length }, horsDemande.length) }}</strong>
    </p>
  </section>
</template>

<style scoped>
.volet { margin-top: 0.75rem; display: grid; gap: 0.75rem; padding: 0.9rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: color-mix(in srgb, var(--couleur-accent) 4%, var(--surface)); }
@media (max-width: 56.25rem) { .volet { grid-template-columns: minmax(0, 1fr); } }
h3 { margin: 0; font-size: 1rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.note-bleue { font-size: 0.8125rem; font-weight: 600; padding: 0.1rem 0.6rem; border-radius: 999px; background: color-mix(in srgb, var(--couleur-accent) 12%, var(--surface)); color: var(--couleur-accent); }
.cases { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1.5fr) auto minmax(0, 1fr) auto minmax(0, 1fr); gap: 0.5rem; align-items: stretch; }
.volet--fige .cases { grid-template-columns: minmax(0, 1fr) auto minmax(0, 1.3fr) auto minmax(0, 1fr) auto minmax(0, 1.3fr); }
.case { overflow-wrap: anywhere; display: grid; align-content: start; gap: 0.3rem; padding: 0.75rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); min-width: 0; }
@media (max-width: 56.25rem) { .case { grid-template-columns: minmax(0, 1fr); } }
.case--decision { border-style: dashed; background: transparent; }
.signe { align-self: center; color: var(--texte-secondaire); font-size: 1.1rem; }
.case p { margin: 0; }
.etiquette { font-size: 0.75rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--texte-secondaire); }
.montant { font-size: 1.6rem; font-weight: 700; line-height: 1.2; }
.montant--attente { font-size: 1.1rem; color: var(--texte-secondaire); }
.montant--vert, .vert { color: var(--statut-conforme); }
.detail { font-size: 0.875rem; color: var(--texte-secondaire); }
.bascule { display: inline-flex; flex-wrap: wrap; max-width: 100%; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); overflow: hidden; }
.bascule button { font: inherit; font-size: 0.875rem; padding: 0.3rem 0.8rem; border: 0; background: var(--surface); color: var(--texte); cursor: pointer; }
.bascule button.actif { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.saisie-montant { font: inherit; font-weight: 700; width: 6ch; text-align: right; padding: 0.1rem 0.3rem; border: 1px solid transparent; border-radius: var(--rayon-petit); background: transparent; color: inherit; }
.saisie-montant:hover, .saisie-montant:focus { border-color: var(--bordure); background: var(--surface); }
.propose { min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.6rem; }
.propose small { color: var(--provenance-assistant-texte); font-size: 0.82rem; }
.reglages { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; font-size: 0.875rem; color: var(--texte-secondaire); align-items: center; }
.reglages label { display: inline-flex; align-items: center; gap: 0.4rem; }
.reglages select { font: inherit; padding: 0.15rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.perimetre summary { cursor: pointer; }
.perimetre fieldset { display: grid; gap: 0.25rem; margin: 0.4rem 0 0; padding: 0.5rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
@media (max-width: 56.25rem) { .perimetre fieldset { grid-template-columns: minmax(0, 1fr); } }
.hors { margin: 0; padding: 0.55rem 0.8rem; border-left: 4px solid var(--statut-attente); background: color-mix(in srgb, var(--statut-attente) 10%, var(--surface)); font-size: 0.9rem; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 900px) { .cases, .volet--fige .cases { grid-template-columns: 1fr; } .signe { display: none; } }
</style>
