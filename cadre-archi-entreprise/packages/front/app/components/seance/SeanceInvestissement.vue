<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import type { DemandesAInscrireApi, DemandesSeanceApi, LigneDemandeApi } from '~/api/demandes.types'
import Carte from '~/components/socle/Carte.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import Pill from '~/components/socle/Pill.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { CouleurPastille } from '~/utils/statuts'

/**
 * Comité d'investissement : les demandes budgétaires du comité (PNG instances-formats/invest-01 et 02). Tout vient du serveur (UX-E39) : les lignes, le total, l'enveloppe restante
 * par portefeuille, les issues et les gestes permis ; l'écran n'additionne rien. Inscrire et retirer écrivent pour de bon ; la demande se rend sur sa fiche (montant accordé compris).
 */
const props = defineProps<{ seance: string; peutGerer: boolean; sansBouton?: boolean; /** Séance tenue : permet de reporter une demande sans issue (elle revient « à inscrire »). */ peutReporter?: boolean; /** Change quand les points de la séance changent : relit les demandes. */ cle?: string }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiInstances()
const f = useFormatBudget()
const { erreur, executer } = useEnvoi({ generique: 'comites.investissement.erreur' })

const lecture = ref<DemandesSeanceApi | null>(null)
const aInscrire = ref<DemandesAInscrireApi | null>(null)
const ouvert = ref(false)
const choix = ref('')
const charger = async (): Promise<void> => {
  await executer(async () => {
    lecture.value = await api.lireDemandesSeance({ id: props.seance })
    aInscrire.value = await api.lireDemandesAInscrire({ id: props.seance })
  })
}
watch(() => [props.seance, props.cle], charger, { immediate: true })

const lignes = computed(() => lecture.value?.lignes ?? [])
const enveloppes = computed(() => lecture.value?.enveloppes ?? [])
const demandes = computed(() => aInscrire.value?.demandes ?? [])
const k = (v: number): string => f.formaterMontantK(v)
const signe = (l: LigneDemandeApi): string => `${l.sens === 'baisse' ? '−' : ''}${k(l.montant)}`
const ouvrir = (): void => { choix.value = demandes.value[0]?.decision ?? ''; ouvert.value = true }
defineExpose({ ouvrir })
const inscrire = async (): Promise<void> => {
  if (choix.value === '') return
  const ok = await executer(() => api.inscrireDecision({ revue: props.seance, decision: choix.value }))
  if (ok) {
    ouvert.value = false
    emit('change')
  }
}
const retirer = async (decision: string): Promise<void> => {
  const ok = await executer(() => api.desinscrireDecision({ revue: props.seance, id: decision }))
  if (ok) emit('change')
}
const aReporter = ref('')
const motif = ref('')
const reporter = async (): Promise<void> => {
  if (motif.value.trim() === '') return
  const ok = await executer(() => api.reporterPoint({ revue: props.seance, decision: aReporter.value, motif: motif.value.trim() }))
  if (ok) {
    aReporter.value = ''
    motif.value = ''
    emit('change')
  }
}
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'demande', libelle: t('comites.investissement.col_demande') },
  { cle: 'initiative', libelle: t('comites.investissement.col_initiative') },
  { cle: 'nature', libelle: t('comites.investissement.col_nature') },
  { cle: 'montant', libelle: t('comites.investissement.col_montant') },
  { cle: 'exercice', libelle: t('comites.investissement.col_exercice') },
  { cle: 'statut', libelle: t('comites.investissement.col_statut') },
  { cle: 'action', libelle: t('comites.investissement.col_action') },
])
const couleurIssue = (i: LigneDemandeApi['issue']): CouleurPastille =>
  i === 'accordee' ? 'conforme' : i === 'accordee_partiellement' ? 'nuance' : i === 'refusee' ? 'ecart' : i === 'reportee' ? 'attente' : 'brouillon'
const libelleEnveloppe = (e: DemandesSeanceApi['enveloppes'][number]): string =>
  t(e.etat === 'dedans' ? 'comites.investissement.enveloppe_dedans' : 'comites.investissement.enveloppe_depasse', { portefeuille: e.portefeuille, montant: k(e.total) })
</script>

<template>
  <Carte
    :titre="t('comites.investissement.titre')"
    data-testid="seance-investissement"
  >
    <template #action>
      <button
        v-if="peutGerer && sansBouton !== true && lecture?.gestes.inscrire === true"
        type="button"
        class="bouton principal"
        data-testid="inscrire-demande"
        @click="ouvrir"
      >
        {{ t('comites.investissement.inscrire') }}
      </button>
    </template>
    <p class="aide">
      {{ t('comites.investissement.aide') }}
    </p>
    <MessageErreur :message="erreur" />
    <p
      v-if="lignes.length === 0"
      class="aide"
    >
      {{ t('comites.investissement.vide') }}
    </p>
    <Tableau
      v-else
      :colonnes="colonnes"
      :lignes="lignes"
      class="compact"
      cle-ligne="decision"
    >
      <template #cell-demande="{ ligne }">
        <NuxtLink :to="`/fiches/${ligne['decision']}`">
          <strong>{{ ligne['decision'] }}</strong>
        </NuxtLink>
        {{ ligne['motif'] === 'rallonge' ? t('comites.investissement.rallonge') : t('comites.investissement.hausse_baisse', { sens: t(`comites.investissement.sens.${ligne['sens']}`) }) }}
      </template>
      <template #cell-initiative="{ ligne }">
        {{ ligne['initiative'] }} · {{ ligne['titre'] }}
      </template>
      <template #cell-nature="{ ligne }">
        {{ t(`comites.investissement.nature.${ligne['nature']}`) }}
      </template>
      <template #cell-montant="{ ligne }">
        {{ signe(ligne as unknown as LigneDemandeApi) }}
        <small
          v-if="(ligne as unknown as LigneDemandeApi).accorde !== null && (ligne as unknown as LigneDemandeApi).issue === 'accordee_partiellement'"
          class="aide"
        >{{ t('comites.investissement.accorde', { montant: k((ligne as unknown as LigneDemandeApi).accorde?.montant ?? 0) }) }}</small>
      </template>
      <template #cell-statut="{ ligne }">
        <Pill
          :libelle="t(`comites.investissement.issue.${(ligne as unknown as LigneDemandeApi).issue ?? 'soumise'}`)"
          :couleur="couleurIssue((ligne as unknown as LigneDemandeApi).issue)"
        />
      </template>
      <template #cell-action="{ ligne }">
        <button
          v-if="peutGerer && lecture?.gestes.retirer === true && (ligne as unknown as LigneDemandeApi).issue === null"
          type="button"
          class="bouton"
          :aria-label="t('comites.investissement.retirer_aria', { id: String(ligne['decision']) })"
          @click="retirer(String(ligne['decision']))"
        >
          {{ t('comites.investissement.retirer') }}
        </button>
        <button
          v-if="peutReporter === true && lecture?.gestes.reporter === true && (ligne as unknown as LigneDemandeApi).issue === null"
          type="button"
          class="bouton"
          :aria-label="t('comites.investissement.reporter_aria', { id: String(ligne['decision']) })"
          @click="aReporter = String(ligne['decision']); motif = ''"
        >
          {{ t('comites.investissement.reporter') }}
        </button>
      </template>
    </Tableau>
    <p
      v-if="lecture !== null"
      class="aide"
      data-testid="total-demandes"
    >
      {{ t('comites.investissement.total', { n: lecture.total.nombre, montant: k(lecture.total.montant) }, lecture.total.nombre) }}
    </p>
    <ul
      v-if="enveloppes.length > 0"
      class="enveloppes"
      data-testid="enveloppes-restantes"
    >
      <li
        v-for="e in enveloppes"
        :key="e.portefeuille"
        :class="e.etat"
      >
        {{ libelleEnveloppe(e) }}
      </li>
    </ul>
    <p class="aide">
      {{ t('comites.investissement.issues') }}
    </p>
    <Dialogue
      v-if="aReporter !== ''"
      :titre="t('comites.investissement.reporter_titre', { id: aReporter })"
      variante="simple"
      soumettre
      @ferme="aReporter = ''"
      @soumet="reporter"
    >
      <p class="aide">
        {{ t('comites.investissement.reporter_aide') }}
      </p>
      <label for="motif-report">{{ t('comites.investissement.reporter_motif') }}</label>
      <textarea
        id="motif-report"
        v-model="motif"
        rows="3"
        maxlength="500"
        required
      />
      <template #pied>
        <PiedDialogue
          :valider="t('comites.investissement.reporter_valider')"
          @annule="aReporter = ''"
        />
      </template>
    </Dialogue>
    <Dialogue
      v-if="ouvert"
      :titre="t('comites.investissement.inscrire_titre')"
      variante="simple"
      soumettre
      @ferme="ouvert = false"
      @soumet="inscrire"
    >
      <p class="aide">
        {{ t('comites.investissement.inscrire_aide') }}
      </p>
      <p
        v-if="demandes.length === 0"
        class="aide"
      >
        {{ t('comites.investissement.aucune_a_inscrire') }}
      </p>
      <div
        v-if="demandes.length > 0"
        role="radiogroup"
        :aria-label="t('comites.investissement.choix_demande')"
      >
        <label
          v-for="d in demandes"
          :key="d.decision"
          class="option"
        >
          <input
            v-model="choix"
            type="radio"
            name="demande"
            :value="d.decision"
          >
          <span>
            <strong>{{ d.decision }}</strong> {{ d.titre }}
            <small class="aide">{{ t('comites.investissement.detail', { initiative: d.initiative, montant: signe(d), nature: t(`comites.investissement.nature.${d.nature}`), exercice: d.exercice ?? '—', soumise: d.soumiseLe }) }}</small>
          </span>
        </label>
      </div>
      <p class="aide">
        {{ t('comites.investissement.creer_aide') }}
        <a
          href="/budget"
          target="_blank"
          rel="noopener"
        >{{ t('comites.investissement.lien_externe', { libelle: t('comites.investissement.creer') }) }}</a>
      </p>
      <template #pied>
        <PiedDialogue
          :valider="t('comites.investissement.inscrire_valider', { id: choix })"
          @annule="ouvert = false"
        />
      </template>
    </Dialogue>
  </Carte>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0.4rem 0; }
.option { display: flex; gap: 0.6rem; align-items: flex-start; padding: 0.6rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); margin-top: 0.5rem; }
.option small { display: block; }
.enveloppes { list-style: none; padding: 0; margin: 0.4rem 0; font-size: 0.875rem; }
.enveloppes .depasse { color: var(--couleur-erreur, #b3261e); }
.bouton { padding: 0.3rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); font: inherit; cursor: pointer; white-space: nowrap; }
.bouton.principal { background: var(--couleur-accent); color: var(--surface); }
.compact :deep(th), .compact :deep(td) { padding: 0.4rem 0.35rem; font-size: 0.8125rem; }
.compact :deep(button) { padding: 0.2rem 0.5rem; }
</style>
