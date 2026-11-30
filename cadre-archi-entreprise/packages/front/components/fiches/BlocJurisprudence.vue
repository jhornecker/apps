<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau from '~/components/socle/Tableau.vue'
import { lireErreurApi } from '~/utils/actions'
import { typeDeId } from '~/utils/ids'

/**
 * Jurisprudence d'une règle, d'un ADR ou d'une initiative : décisions rendues (relation, statut, date, évaluation) et, pour une
 * initiative, décisions comparables avec leurs raisons ; l'architecte peut demander à l'assistant de proposer les plus
 * comparables (suggestion affichée, jamais enregistrée). Tout contenu est affiché par interpolation (aucun HTML).
 */
type Decision = { adr: string; titre: string; statut: string; dateDecision: string | null; relation: string; initiative: string | null; evaluation: string | null }
type Groupe = { regle: string; titre: string; decisions: Decision[]; total: number }
type Comparable = { adr: string; titre: string; statut: string; dateDecision: string | null; initiative: string | null; score: number; raisons: { code: string; ref: string }[] }
type Vue = { cible: { type: 'regle' | 'adr' | 'initiative'; id: string }; regles: Groupe[]; comparables: Comparable[] }
type Proposees = { degrade: boolean; propositions: { adr: string; titre: string; statut: string; dateDecision: string | null; motif: string }[] }

const props = defineProps<{ id: string }>()
const MAX_AFFICHEES = 50
const { t, te } = useI18n()
const { aRole } = useSession()
const { date } = useFormat()
const api = useApi()

const vue = ref<Vue | null>(null)
const erreur = ref('')
const chargement = ref(true)
const occupe = ref(false)
const proposees = ref<Proposees | null>(null)

const estInitiative = computed(() => typeDeId(props.id) === 'initiative')
const aide = computed(() => t(`jurisprudence.aide_${typeDeId(props.id) ?? 'regle'}`))
const peutProposer = computed(() => estInitiative.value && aRole('architecte'))

const message = (e: unknown): string => {
  const err = lireErreurApi(e)
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
  return te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
}

const charger = async (): Promise<void> => {
  chargement.value = true
  erreur.value = ''
  proposees.value = null
  try {
    vue.value = await api.lire<Vue>(`jurisprudence/${encodeURIComponent(props.id)}`)
  } catch {
    vue.value = null
    erreur.value = t('jurisprudence.erreur_chargement')
  } finally {
    chargement.value = false
  }
}
onMounted(() => { void charger() })
watch(() => props.id, () => { void charger() })

const colonnesDecisions = computed(() => [
  { cle: 'adr', libelle: t('jurisprudence.col_adr') },
  { cle: 'statut', libelle: t('jurisprudence.col_statut'), texte: (l: Record<string, unknown>) => t(`statut.adr.${String(l['statut'])}`) },
  { cle: 'date', libelle: t('jurisprudence.col_date') },
  { cle: 'relation', libelle: t('jurisprudence.col_relation'), texte: (l: Record<string, unknown>) => t(`jurisprudence.relation.${String(l['relation'])}`) },
  { cle: 'initiative', libelle: t('jurisprudence.col_initiative') },
  { cle: 'evaluation', libelle: t('jurisprudence.col_evaluation'), texte: (l: Record<string, unknown>) => (l['evaluation'] ? t(`code.lien_evaluation.${String(l['evaluation'])}`) : '') },
])
const lignes = (g: Groupe): Record<string, unknown>[] => g.decisions.map((d) => ({ ...d, date: date(d.dateDecision) }))

const colonnesComparables = computed(() => [
  { cle: 'adr', libelle: t('jurisprudence.col_adr') },
  { cle: 'statut', libelle: t('jurisprudence.col_statut'), texte: (l: Record<string, unknown>) => t(`statut.adr.${String(l['statut'])}`) },
  { cle: 'date', libelle: t('jurisprudence.col_date') },
  { cle: 'score', libelle: t('jurisprudence.col_score') },
  { cle: 'pourquoi', libelle: t('jurisprudence.col_raisons') },
])
const lignesComparables = computed(() =>
  (vue.value?.comparables ?? []).map((c) => ({
    ...c, date: date(c.dateDecision),
    pourquoi: c.raisons.map((r) => {
      const raison = t(`code.raison_comparable.${r.code}`)
      return r.code === 'categorie' ? raison : `${raison} (${r.ref})`
    }).join(' · '),
  })),
)
const colonnesProposees = computed(() => [
  { cle: 'adr', libelle: t('jurisprudence.col_adr') },
  { cle: 'statut', libelle: t('jurisprudence.col_statut'), texte: (l: Record<string, unknown>) => t(`statut.adr.${String(l['statut'])}`) },
  { cle: 'date', libelle: t('jurisprudence.col_date') },
  { cle: 'motif', libelle: t('jurisprudence.col_motif') },
])
const lignesProposees = computed(() => (proposees.value?.propositions ?? []).map((p) => ({ ...p, date: date(p.dateDecision) })))

const proposer = async (): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    proposees.value = await api.ecrire<Proposees>('commandes/proposerDecisionsComparables', 'POST', { initiative: props.id })
  } catch (e) {
    erreur.value = message(e)
  } finally {
    occupe.value = false
  }
}
</script>

<template>
  <Carte :titre="t('jurisprudence.titre')">
    <p class="aide">
      {{ aide }}
    </p>
    <p
      v-if="chargement"
      role="status"
      class="aide"
    >
      {{ t('jurisprudence.chargement') }}
    </p>
    <p
      v-if="erreur"
      role="alert"
      class="erreur"
    >
      {{ erreur }}
    </p>
    <template v-if="vue">
      <div
        v-if="vue.regles.length === 0"
        class="vide"
      >
        <strong>{{ t('jurisprudence.aucune_regle_titre') }}</strong>
        <p class="aide">
          {{ t('jurisprudence.aucune_regle_texte') }}
        </p>
      </div>
      <section
        v-for="g in vue.regles"
        :key="g.regle"
        class="groupe"
      >
        <h3>
          <IdLink :id="g.regle" />
          {{ g.titre }}
          <small>{{ t('jurisprudence.total', g.total) }}</small>
        </h3>
        <div
          v-if="g.decisions.length === 0"
          class="vide"
        >
          <strong>{{ t('jurisprudence.vide_titre') }}</strong>
          <p class="aide">
            {{ t('jurisprudence.vide_texte') }}
          </p>
        </div>
        <Tableau
          v-else
          :colonnes="colonnesDecisions"
          :lignes="lignes(g)"
          cle-ligne="adr"
        >
          <template #cell-adr="{ ligne }">
            <IdLink
              :id="String(ligne['adr'])"
              :titre="String(ligne['titre'])"
            />
          </template>
          <template #cell-statut="{ ligne }">
            <Pill
              type="decision"
              :code="String(ligne['statut'])"
            />
          </template>
          <template #cell-relation="{ ligne }">
            {{ t(`jurisprudence.relation.${String(ligne['relation'])}`) }}
          </template>
          <template #cell-initiative="{ ligne }">
            <IdLink
              v-if="ligne['initiative']"
              :id="String(ligne['initiative'])"
            />
          </template>
          <template #cell-evaluation="{ ligne }">
            <template v-if="ligne['evaluation']">
              {{ t(`code.lien_evaluation.${String(ligne['evaluation'])}`) }}
            </template>
          </template>
        </Tableau>
        <p
          v-if="g.total > MAX_AFFICHEES"
          class="aide"
        >
          {{ t('jurisprudence.tronque', { max: MAX_AFFICHEES, n: g.total }) }}
        </p>
      </section>

      <section
        v-if="estInitiative"
        class="groupe"
      >
        <h3>{{ t('jurisprudence.comparables_titre') }}</h3>
        <p class="aide">
          {{ t('jurisprudence.comparables_aide') }}
        </p>
        <p
          v-if="vue.comparables.length === 0"
          class="aide"
        >
          {{ t('jurisprudence.comparables_vide') }}
        </p>
        <Tableau
          v-else
          :colonnes="colonnesComparables"
          :lignes="lignesComparables"
          cle-ligne="adr"
        >
          <template #cell-adr="{ ligne }">
            <IdLink
              :id="String(ligne['adr'])"
              :titre="String(ligne['titre'])"
            />
          </template>
          <template #cell-statut="{ ligne }">
            <Pill
              type="decision"
              :code="String(ligne['statut'])"
            />
          </template>
        </Tableau>

        <div
          v-if="peutProposer"
          class="assistant"
        >
          <button
            type="button"
            class="proposer"
            :disabled="occupe"
            @click="proposer"
          >
            {{ occupe ? t('jurisprudence.en_cours') : t('jurisprudence.proposer') }}
          </button>
        </div>
        <section
          v-if="proposees"
          class="groupe"
          aria-live="polite"
        >
          <h3>{{ t('jurisprudence.assistant_titre') }}</h3>
          <p class="aide">
            {{ t('jurisprudence.assistant_aide') }}
          </p>
          <p
            v-if="proposees.degrade"
            class="aide"
          >
            {{ t('jurisprudence.assistant_degrade') }}
          </p>
          <p
            v-else-if="proposees.propositions.length === 0"
            class="aide"
          >
            {{ t('jurisprudence.assistant_vide') }}
          </p>
          <Tableau
            v-else
            :colonnes="colonnesProposees"
            :lignes="lignesProposees"
            cle-ligne="adr"
          >
            <template #cell-adr="{ ligne }">
              <IdLink
                :id="String(ligne['adr'])"
                :titre="String(ligne['titre'])"
              />
            </template>
            <template #cell-statut="{ ligne }">
              <Pill
                type="decision"
                :code="String(ligne['statut'])"
              />
            </template>
          </Tableau>
        </section>
      </section>
    </template>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.erreur { margin: 0.5rem 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.groupe { margin-top: 1rem; }
h3 { margin: 0 0 0.5rem; font-size: 0.95rem; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem; }
h3 small { color: var(--texte-secondaire); font-weight: 400; }
.vide { margin-bottom: 0.75rem; }
.assistant { margin-top: 0.75rem; }
button { font: inherit; padding: 0.4rem 1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button:disabled { opacity: 0.55; cursor: not-allowed; }
</style>
