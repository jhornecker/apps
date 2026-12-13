<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import DetailValeurDeclaree from '~/components/validation/DetailValeurDeclaree.vue'
import VoletBudgetRevue from '~/components/validation/VoletBudgetRevue.vue'
import ProposerPorte from '~/components/validation/ProposerPorte.vue'
import { attendusAffiches, compteAttendus, type DocumentsInitiative } from '~/utils/gouvernance-onglet'
import { avisManquant, type PorteApi } from '~/utils/validation'
import type { ValeurDeclareeApi } from '~/utils/valeur'

/**
 * Carte d'une porte (onglet « Gouvernance », UX-E20) : une porte déjà tranchée est repliée sur une ligne, la prochaine est dépliée ; une porte
 * jamais passée est grisée, sans statut. Séance choisie dans le calendrier (jamais saisie), avis préalable de la Design Authority, attendus cochés
 * tout seuls quand Cadre les constate (badge « auto · source »). Aucune règle ici : tout vient du serveur.
 */
export type SeanceChoix = { id: string; date: string; titre: string }
const props = defineProps<{
  porte: PorteApi; modifiable: boolean; occupe: boolean; ignoree?: boolean; deplie?: boolean; valeurDeclaree?: ValeurDeclareeApi | null
  seances: readonly SeanceChoix[]; documents: DocumentsInitiative; complexite?: string | null; dossierEnCours?: boolean; maturite?: string
  /** Base des chiffres simulés du volet budgétaire (UX-E21) : coût de build, lots et début de l'initiative. */
  budget?: { build: number; lots: readonly string[]; debut: string; dateA?: string } | null
}>()
const emit = defineEmits<{
  planifier: [porte: string, date: string | null]
  attendu: [porte: string, code: string, statut: string]
  proposer: [porte: string, issue: string | null]
  demanderAvis: []
  preparerDossier: []
}>()
const { t, te } = useI18n()
const { date: formaterDate } = useFormat()

const tranchee = computed(() => props.porte.issue !== null)
const titre = computed(() => t('validation.porte.titre', { porte: t(`validation.porte.${props.porte.code}`), libelle: props.porte.libelle }))
const titreAttendu = (code: string): string => (te(`validation.attendu.${code}`) ? t(`validation.attendu.${code}`) : code)
const attendus = computed(() => attendusAffiches(props.porte, props.documents))
const compte = computed(() => compteAttendus(attendus.value))

const seanceChoisie = computed(() => props.seances.find((s) => s.date === props.porte.prevue)?.id ?? '')
const libelleSeance = (s: SeanceChoix): string => t('validation.onglet.seance_option', { instance: t('revue.instance_investissement'), date: formaterDate(s.date) })
const choisirSeance = (e: Event): void => {
  const id = (e.target as HTMLSelectElement).value
  emit('planifier', props.porte.code, props.seances.find((s) => s.id === id)?.date ?? null)
}
const cocher = (code: string, e: Event): void => emit('attendu', props.porte.code, code, (e.target as HTMLInputElement).checked ? 'fourni' : 'non_demarre')

const avis = computed(() => props.porte.avis)
const etatAvis = computed(() => {
  const a = avis.value
  if (a === null) return ''
  if (a.decision !== null) return t('validation.onglet.avis_rendu')
  return a.demande !== null ? t('validation.onglet.avis_demande') : t('validation.onglet.avis_non_demande')
})
const dateAvis = computed(() => avis.value?.prochaineSeance?.date ?? null)
const perimetreLibelle = ref('')
const libelleComplexite = (c: string): string => (te(`validation.complexite.niveau.${c}`) ? t(`validation.complexite.niveau.${c}`) : c)
/** Portes A et B : séance du comité d'investissement (UX-E21, SIMULÉ : l'instance du serveur est encore le comité DSI ou portefeuille). */
/** Porte B tranchée en partie : « Validé en partie » (vocabulaire de la revue d'engagement). */
const issueLibelle = (issue: string | null): string => (issue === 'go_reserves' ? t('revue.budget.valide_en_partie') : t(`validation.porte.issue.${issue ?? ''}`))
const instance = computed(() => t('revue.instance_investissement'))
</script>

<template>
  <details
    v-if="tranchee || ignoree || !deplie"
    :open="tranchee && porte.code === 'b'"
    class="porte porte--repliee"
    :class="{ 'porte--ignoree': ignoree }"
  >
    <summary>
      <strong>{{ titre }}</strong>
      <template v-if="!ignoree && !tranchee">
        <span class="note">{{ porte.prevue ? t('validation.parcours.prevue', { date: formaterDate(porte.prevue) }) : t('validation.parcours.a_preparer') }}</span>
      </template>
      <template v-else-if="!ignoree">
        <span class="issue">{{ porte.franchieLe ? t('validation.onglet.issue_le', { issue: issueLibelle(porte.issue), date: formaterDate(porte.franchieLe) }) : issueLibelle(porte.issue) }}</span>
        <span>{{ porte.decision ? t('validation.onglet.instance_decision', { instance }) : instance }}</span>
        <IdLink
          v-if="porte.decision"
          :id="porte.decision"
        />
        <span class="note">{{ t('validation.onglet.porte_repliee') }}</span>
      </template>
      <span
        v-else-if="ignoree"
        class="note"
      >{{ t('validation.onglet.porte_ignoree') }}</span>
    </summary>
    <p
      v-if="!ignoree && tranchee"
      class="detail"
    >
      {{ t('validation.porte.date_prevue') }} : {{ porte.prevue ? formaterDate(porte.prevue) : '—' }}
    </p>
    <VoletBudgetRevue
      v-if="!ignoree && tranchee && budget"
      variante="porte"
      figee
      :validee-le="porte.franchieLe ? formaterDate(porte.franchieLe) : undefined"
      :porte-a="porte.code === 'a'"
      :accorde="porte.issue === 'no_go' ? 'refuse' : porte.issue === 'go_reserves' ? 'partie' : 'total'"
      :build="budget.build"
      :lots="budget.lots"
      :debut="budget.debut"
    />
  </details>

  <section
    v-else
    class="porte porte--ouverte"
  >
    <header class="tete">
      <h2>{{ titre }}</h2>
      <span class="pastille pastille--verte">{{ t('revue.porte.prochaine') }}</span>
      <span
        v-if="budget && perimetreLibelle"
        class="pastille"
      >{{ t('revue.porte.perimetre', { lots: perimetreLibelle }) }}</span>
    </header>
    <div class="corps">
      <div class="gauche">
        <dl class="faits">
          <dt>{{ t('validation.onglet.seance') }}</dt>
          <dd>
            <select
              v-if="modifiable"
              :value="seanceChoisie"
              :disabled="occupe"
              :aria-label="t('validation.onglet.seance')"
              @change="choisirSeance"
            >
              <option value="">
                {{ seances.length === 0 ? t('validation.onglet.seance_aucune') : t('validation.onglet.seance_choisir') }}
              </option>
              <option
                v-for="s in seances"
                :key="s.id"
                :value="s.id"
              >
                {{ libelleSeance(s) }}
              </option>
            </select>
            <template v-else>
              {{ porte.prevue ? formaterDate(porte.prevue) : '—' }}
            </template>
            <span
              v-if="modifiable"
              class="note"
            >{{ t('validation.onglet.seance_aide') }}</span>
          </dd>
          <template v-if="avis">
            <dt>{{ t('validation.onglet.avis_prealable') }}</dt>
            <dd :class="{ manquant: avisManquant(porte) }">
              <template v-if="dateAvis">
                {{ t('revue.porte.avis_da', { date: formaterDate(dateAvis) }) }} ·
              </template>
              <strong>{{ etatAvis }}</strong>
              <span
                v-if="dateAvis"
                class="avant"
              >{{ t('revue.porte.avant_porte') }}</span>
              <button
                v-if="modifiable && avis.decision === null && avis.demande === null"
                type="button"
                class="petit"
                :disabled="occupe"
                @click="emit('demanderAvis')"
              >
                {{ t('validation.avis.demander') }}
              </button>
              <span
                v-if="!dateAvis"
                class="note"
              >{{ t('validation.onglet.seance_aucune_min') }}</span>
            </dd>
          </template>
          <template v-if="porte.code === 'b'">
            <dt>{{ t('validation.onglet.complexite') }}</dt>
            <dd>
              <template v-if="complexite">
                {{ libelleComplexite(complexite) }}
              </template>
              <template v-else>
                {{ t('validation.complexite.non_renseignee') }}
              </template>
              <slot name="complexite" />
            </dd>
          </template>
        </dl>
      </div>

      <div class="droite">
        <p class="score">
          <strong>{{ t('validation.onglet.attendus', { fournis: compte.fournis, total: compte.total }) }}</strong>
          <progress
            :value="compte.pourcent"
            max="100"
            :aria-label="t('validation.onglet.attendus', { fournis: compte.fournis, total: compte.total })"
          />
        </p>
        <p
          v-if="porte.attendus.length === 0"
          class="note"
        >
          {{ t('validation.vide_porte') }}
        </p>
        <ul
          v-else
          class="attendus"
          :aria-label="t('validation.porte.attendus', { porte: t(`validation.porte.${porte.code}`) })"
        >
          <li
            v-for="a in attendus"
            :key="a.code"
          >
            <label>
              <input
                type="checkbox"
                :checked="a.coche"
                :indeterminate.prop="a.partiel"
                :disabled="!modifiable || a.auto || occupe"
                @change="cocher(a.code, $event)"
              >
              {{ titreAttendu(a.code) }}
            </label>
            <span
              v-if="a.auto && a.source"
              class="badge"
            >{{ t('validation.onglet.auto') }} · {{ t(`validation.onglet.source.${a.source}`) }}<template v-if="a.simule"> · {{ t('validation.onglet.simule') }}</template></span>
            <span
              v-else-if="a.code === 'chiffrage_ferme' && maturite"
              class="note"
            >{{ t('validation.onglet.confiance_actuelle', { valeur: t(`validation.confiance.${maturite}`) }) }}</span>
            <span
              v-else-if="!a.coche"
              class="note"
            >{{ t('validation.onglet.a_fournir') }}<template v-if="a.note"> · {{ a.note }}</template></span>
            <span
              v-else-if="a.note"
              class="note"
            >{{ a.note }}</span>
            <NuxtLink
              v-if="a.code === 'valeur_declaree'"
              class="completer"
              :to="{ query: { onglet: 'qualification-valeur' } }"
            >
              {{ t('validation.valeur.completer') }}
            </NuxtLink>
            <DetailValeurDeclaree
              v-if="a.code === 'valeur_declaree' && valeurDeclaree"
              :detail="valeurDeclaree"
            />
          </li>
        </ul>
      </div>
    </div>
    <VoletBudgetRevue
      v-if="budget && porte.code === 'b'"
      variante="porte"
      :date-a="budget.dateA"
      :build="budget.build"
      :lots="budget.lots"
      :debut="budget.debut"
      @perimetre="(v) => { perimetreLibelle = v }"
    />
    <div class="gestes">
      <button
        v-if="modifiable"
        type="button"
        class="principal"
        :disabled="occupe || dossierEnCours"
        :aria-busy="dossierEnCours"
        @click="emit('preparerDossier')"
      >
        {{ dossierEnCours ? t('validation.action.dossier_en_cours_bouton') : t('validation.onglet.dossier', { porte: porte.code.toUpperCase() }) }}
      </button>
      <ProposerPorte
        v-if="porte.proposer.permis && !porte.decisionOuverte"
        :porte="porte"
        :occupe="occupe"
        @proposer="(p, i) => emit('proposer', p, i)"
      />
    </div>
  </section>
</template>

<style scoped>
.porte { border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); padding: 0.75rem 1rem; }
.porte--repliee summary { cursor: pointer; display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: baseline; }
.porte--repliee .note { margin-left: auto; }
.porte--ignoree { background: color-mix(in srgb, var(--texte-secondaire) 8%, var(--surface)); color: var(--texte-secondaire); }
.issue { color: var(--statut-conforme); font-weight: 600; }
.detail { margin: 0.5rem 0 0; color: var(--texte-secondaire); }
.tete { display: flex; align-items: center; gap: 0.6rem; }
.tete h2 { margin: 0; font-size: 1.05rem; }
.tete .note { margin-left: auto; }
.pastille { font-size: 0.8125rem; padding: 0.1rem 0.65rem; border-radius: 999px; background: color-mix(in srgb, var(--texte-secondaire) 12%, var(--surface)); color: var(--texte-secondaire); }
.pastille--verte { background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); color: var(--statut-conforme); font-weight: 600; }
.corps { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1.5rem; margin-top: 0.6rem; }
.faits { display: grid; grid-template-columns: max-content 1fr; gap: 0.5rem 1rem; margin: 0 0 0.75rem; }
.faits dt { color: var(--texte-secondaire); } .faits dd { margin: 0; }
.avant { color: var(--statut-conforme); }
.manquant { color: var(--texte-ecart); }
.vert { color: var(--statut-conforme); font-weight: 600; }
.note { color: var(--texte-secondaire); font-size: 0.875rem; }
.faits dd { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem 0.75rem; margin: 0; }
.faits .note { white-space: normal; }
.gestes { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: end; }
.gestes :deep(.proposer) { margin-top: 0; }
.score { display: flex; align-items: center; gap: 0.75rem; margin: 0 0 0.5rem; }
progress { width: 12rem; height: 0.5rem; accent-color: var(--couleur-accent); }
.attendus { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.45rem; }
.attendus li { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.completer { padding: 0.1rem 0.6rem; border: 1px solid var(--bordure); border-radius: 99px; font-size: 0.82rem; white-space: nowrap; }
.badge { padding: 0.05rem 0.5rem; border-radius: 99px; font-size: 0.8125rem; background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); color: var(--statut-conforme); }
button, select { font: inherit; padding: 0.2rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button { cursor: pointer; }
.principal { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); }
.petit { margin-left: 0.5rem; }
@media (max-width: 1100px) { .corps { grid-template-columns: 1fr; } }
</style>
