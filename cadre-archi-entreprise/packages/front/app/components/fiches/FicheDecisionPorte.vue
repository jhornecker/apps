<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import type { DecisionRevueApi, LotRevueApi } from '~/api/revues.types'
import PastillesDepliables, { type PastilleDepliable } from './PastillesDepliables.vue'
import OptionsDecision from './OptionsDecision.vue'
import InitialiserDossierDecision from './InitialiserDossierDecision.vue'
import PanneauRendreDecision from './PanneauRendreDecision.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import VoletBudgetRevue from '~/components/validation/VoletBudgetRevue.vue'
import BlocJurisprudence from '~/components/fiches/BlocJurisprudence.vue'
import IdLink from '~/components/socle/IdLink.vue'
import type { FicheVue } from '~/utils/fiches/types'
import { libellePersonne } from '~/utils/personnes'
import { estTranchee } from '~/utils/revues-engagement'

/**
 * Fiche d'une décision de revue dans le nouveau modèle (UX-E21, R1 puis R6) : ce qui est demandé, les options et le document, le volet « Validation budgétaire » en lecture,
 * le panneau « Rendre la décision » sur place, puis « Ce que touche la décision » et « À savoir avant de trancher ». Tout vient de `lireDecisionRevue` (`vue`) ; les écritures
 * passent par `definirOptionsDecision`, `definirDocumentDecision` et `rendreDecisionRevue`. Le front ne calcule ni chiffre, ni droit, ni préremplissage.
 */
const props = defineProps<{ fiche: FicheVue; vue: DecisionRevueApi; /** Compteur incrémenté par le bouton « Rendre la décision » de l'en-tête : ouvre le panneau. */ rendre?: number }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date: formaterDate } = useFormat()
const { formaterMontantK } = useFormatBudget()
const api = useApiObjets()

const revue = computed(() => props.vue.revue)
const rendue = computed(() => props.vue.decision.statut === 'acceptee' || props.vue.decision.statut === 'rejetee')
const lots = ref<readonly LotRevueApi[]>([])
const charger = async (): Promise<void> => {
  try {
    const o = (await api.lireFiche({ id: props.vue.initiative.id })).objet
    lots.value = Array.isArray(o['lots']) ? (o['lots'] as { id: string; titre: string; statut?: string }[]).filter((l) => l.statut !== 'abandonne').map((l) => ({ id: l.id, titre: l.titre })) : []
  } catch {
    lots.value = []
  }
}
onMounted(charger)
watch(() => props.vue.initiative.id, charger)

const panneau = ref(false)
watch(() => props.rendre, (n, avant) => { if (n !== undefined && n !== avant && props.vue.gestes.rendre.permis) panneau.value = true })
const rendue_ = (): void => { panneau.value = false; emit('change') }

/** Option dont le volet suit les chiffres : la retenue après la décision, sinon la recommandée. */
const optionVolet = computed(() => props.vue.options.find((o) => o.etat === 'retenue') ?? props.vue.options.find((o) => o.recommandee) ?? props.vue.options[0])
/** Volet qui suit le scénario en cours (sa demande saisie), sinon celui de la décision : le serveur le calcule pour chaque option. */
const voletCourant = computed(() => (rendue.value ? revue.value.instantane?.volet : (optionVolet.value === undefined ? undefined : props.vue.voletParOption[optionVolet.value.id]) ?? optionVolet.value?.volet ?? props.vue.volet))
const demande = computed(() => optionVolet.value?.demande ?? props.vue.demande)
/** Porte A : pas de validation budgétaire, seulement le rappel du chiffrage macro de l'initiative. */
const rappelMacro = computed(() => {
  const m = voletCourant.value?.demande.ecart.montant ?? voletCourant.value?.apres.montant ?? null
  return m === null ? t('revue.decision.rappel_macro_sans') : t('revue.decision.rappel_macro', { montant: formaterMontantK(m) })
})
const decideur = computed(() => libellePersonne(props.vue.decideur, props.vue.noms))
const issues = computed(() => props.vue.choix.filter((c) => c.geste.permis && c.issue !== null).map((c) => c.issue as string))
const pastilles = computed<readonly PastilleDepliable[]>(() => [
  { cle: 'initiative', libelle: t('revue.decision.initiative_un') },
  ...(revue.value.perimetre.portee === 'lots' ? [{ cle: 'lots', libelle: t('revue.decision.lots_n', { n: revue.value.perimetre.lots.length }, revue.value.perimetre.lots.length) }] : []),
  { cle: 'seance', libelle: t('revue.decision.seance_un'), vide: props.vue.seance === null },
  { cle: 'avis', libelle: t('revue.decision.avis_un') },
])
const libelleSavoir = (s: DecisionRevueApi['aSavoirAvantDeTrancher'][number]): string =>
  t(`revue.savoir.${s.code}`, s.code === 'attendus_incomplets' ? { fournis: s.fournis, total: s.total } : s.code === 'avis_apres_revue' && s.seance ? { date: formaterDate(s.seance.date) } : {})
</script>

<template>
  <div
    class="decision"
    data-testid="fiche-decision-porte"
  >
    <InitialiserDossierDecision
      :vue="vue"
      @change="emit('change')"
    />

    <OptionsDecision
      :vue="vue"
      :lots="lots"
      :pieces="fiche.piecesJointes"
      @change="emit('change')"
    />

    <p
      v-if="voletCourant && revue.type === 'a'"
      class="rappel"
      data-testid="rappel-macro"
    >
      {{ rappelMacro }}
    </p>
    <VoletBudgetRevue
      v-else-if="voletCourant"
      :volet="voletCourant"
      :perimetre="demande.perimetre"
      :hors-demande="optionVolet?.horsDemande"
      :issues="issues"
      :figee="rendue"
      :maturite="revue.instantane?.maturite"
      :decideur="decideur"
      :option="optionVolet ? t('revue.decision.option_courte', { n: optionVolet.id.slice(1) }) : undefined"
      lecture
    />

    <PanneauRendreDecision
      v-if="panneau && !rendue && vue.gestes.rendre.permis"
      :vue="vue"
      @rendue="rendue_"
      @ferme="panneau = false"
    />

    <div class="deux">
      <PastillesDepliables
        :titre="t('revue.decision.touche')"
        :pastilles="pastilles"
      >
        <template #liste="{ cle }">
          <p v-if="cle === 'initiative'">
            <IdLink
              :id="vue.initiative.id"
              :titre="vue.initiative.titre"
            />
          </p>
          <ul v-else-if="cle === 'lots'">
            <li
              v-for="l in revue.perimetre.lots"
              :key="l.id"
            >
              <IdLink
                :id="l.id"
                :titre="l.titre"
              />
            </li>
          </ul>
          <p v-else-if="cle === 'seance'">
            {{ vue.seance ? formaterDate(vue.seance.date) : t('revue.decision.pas_de_seance') }}
          </p>
          <p v-else>
            {{ t(`revue.avis.tuile.${revue.avisPrealable.etat}`) }}<template v-if="revue.avisPrealable.decision">
              · <IdLink :id="revue.avisPrealable.decision" />
            </template>
          </p>
        </template>
      </PastillesDepliables>
      <section
        v-if="!rendue"
        class="bloc"
      >
        <h2>{{ t('revue.decision.savoir') }}</h2>
        <p
          v-for="s in vue.aSavoirAvantDeTrancher"
          :key="s.code"
          class="alerte"
        >
          {{ libelleSavoir(s) }}
        </p>
        <p
          v-if="vue.aSavoirAvantDeTrancher.length === 0 || estTranchee(revue)"
          class="detail"
        >
          {{ t('revue.decision.aucune_alerte') }}
        </p>
        <BlocJurisprudence
          :id="vue.initiative.id"
          compact
        />
      </section>
    </div>
  </div>
</template>

<style scoped>
.decision { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .decision { grid-template-columns: minmax(0, 1fr); } }
.bloc { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.bloc p { margin: 0; }
.rappel { margin: 0; padding: 0.6rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte-secondaire); font-size: 0.875rem; }
h2 { margin: 0 0 0.5rem; font-size: 1rem; }
.detail { color: var(--texte-secondaire); font-size: 0.875rem; }
.alerte { padding: 0.5rem 0.7rem; margin-bottom: 0.4rem !important; border-left: 4px solid var(--statut-ecart); background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); }
.deux { display: grid; grid-template-columns: 1.3fr 1fr; gap: 0.75rem; align-items: start; }
@media (max-width: 900px) { .deux { grid-template-columns: 1fr; } }
</style>
