<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import DetailValeurDeclaree from '~/components/validation/DetailValeurDeclaree.vue'
import { avisManquant, couleurAvis, couleurEtatPorte, STATUTS_ATTENDU, symboleAttendu, type PorteApi } from '~/utils/validation'
import type { ValeurDeclareeApi } from '~/utils/valeur'

/**
 * Carte d'une porte (maquette 10) : titre, pastille d'état ou d'issue, score indicatif et barre, attendus (coche, points, cercle ;
 * croix rouge pour l'avis manquant), avis de la design authority (porte B), date prévue, décision. Les gestes (déclarer un attendu,
 * planifier, proposer la décision, demander l'avis) ne sont proposés que si le serveur dit que l'initiative est modifiable. La « Valeur déclarée » (porte B,
 * UX-E08-F02) montre son détail et un lien « Compléter » vers l'onglet Valeur, jamais bloquant.
 */
const props = defineProps<{ porte: PorteApi; modifiable: boolean; architecte: boolean; occupe: boolean; valeurDeclaree?: ValeurDeclareeApi | null }>()
const emit = defineEmits<{
  planifier: [porte: string, date: string | null]
  attendu: [porte: string, code: string, statut: string]
  proposer: [porte: string, issue: string | null]
  demanderAvis: []
}>()
const { t, te } = useI18n()

const issue = ref<string>('')
const titreAttendu = (code: string): string => (te(`validation.attendu.${code}`) ? t(`validation.attendu.${code}`) : code)
const libellePastille = computed(() => (props.porte.issue === null ? t(`validation.porte.etat.${props.porte.etat}`) : t(`validation.porte.issue.${props.porte.issue}`)))
const libelleAvis = computed(() => {
  const a = props.porte.avis
  if (a === null) return ''
  if (a.decision !== null) return t('validation.avis.rendu', { avis: a.avis === null ? '' : t(`validation.avis.${a.avis}`), decision: a.decision })
  if (a.demande !== null) return t('validation.avis.demande', { decision: a.demande.id })
  return t('validation.avis.non_demande')
})
const seance = computed(() => {
  const s = props.porte.avis?.prochaineSeance
  return s === null || s === undefined ? t('validation.avis.aucune_seance') : t('validation.avis.prochaine_revue', { date: s.date })
})
const changerDate = (e: Event): void => {
  const v = (e.target as HTMLInputElement).value
  emit('planifier', props.porte.code, v === '' ? null : v)
}
const changerStatut = (code: string, e: Event): void => emit('attendu', props.porte.code, code, (e.target as HTMLSelectElement).value)
const tranchee = computed(() => props.porte.issue !== null)
</script>

<template>
  <Carte class="porte">
    <header class="tete">
      <span
        class="losange"
        :class="{ plein: porte.etat === 'franchie' }"
        aria-hidden="true"
      />
      <h2>{{ t('validation.porte.titre', { porte: t(`validation.porte.${porte.code}`), libelle: porte.libelle }) }}</h2>
      <Pill
        :couleur="couleurEtatPorte(porte.etat)"
        :libelle="libellePastille"
      />
      <span class="score">{{ t('validation.porte.attendus_score', porte.score) }}</span>
    </header>
    <progress
      :value="porte.score.pourcent"
      max="100"
      :aria-label="t('validation.porte.attendus_score', porte.score)"
    >
      {{ porte.score.pourcent }} %
    </progress>
    <p class="indicatif">
      {{ t('validation.porte.score_indicatif') }}
    </p>

    <p
      v-if="porte.attendus.length === 0"
      class="vide"
    >
      {{ t('validation.vide_porte') }}
    </p>
    <ul
      v-else
      class="attendus"
      :aria-label="t('validation.porte.attendus', { porte: t(`validation.porte.${porte.code}`) })"
    >
      <li
        v-for="a in porte.attendus"
        :key="a.code"
        :class="`attendu attendu--${a.statut}`"
      >
        <span
          class="symbole"
          :class="`symbole--${symboleAttendu(a.statut)}`"
          aria-hidden="true"
        />
        <span class="texte">
          <strong>{{ titreAttendu(a.code) }}</strong>
          <span class="meta">
            {{ t(`validation.attendu.statut.${a.statut}`) }}<template v-if="a.calcule"> · {{ t('validation.attendu.calcule') }}</template>
            <template v-if="a.note"> · {{ a.note }}</template>
          </span>
          <DetailValeurDeclaree
            v-if="a.code === 'valeur_declaree' && valeurDeclaree"
            :detail="valeurDeclaree"
          />
        </span>
        <NuxtLink
          v-if="a.code === 'valeur_declaree'"
          class="completer"
          :to="{ query: { onglet: 'valeur' } }"
        >
          {{ t('validation.valeur.completer') }}
        </NuxtLink>
        <select
          v-if="modifiable && !a.calcule && !tranchee"
          :value="a.statut"
          :disabled="occupe"
          :aria-label="t('validation.attendu.etat', { attendu: titreAttendu(a.code) })"
          @change="changerStatut(a.code, $event)"
        >
          <option
            v-for="s in STATUTS_ATTENDU"
            :key="s"
            :value="s"
          >
            {{ t(`validation.attendu.statut.${s}`) }}
          </option>
        </select>
      </li>
      <li
        v-if="porte.avis"
        class="attendu avis"
        :class="{ 'avis--manquant': avisManquant(porte) }"
      >
        <span
          class="symbole"
          :class="avisManquant(porte) ? 'symbole--croix' : porte.avis.decision !== null ? 'symbole--coche' : 'symbole--cercle'"
          aria-hidden="true"
        />
        <span class="texte">
          <strong>{{ t('validation.avis.titre') }}</strong>
          <span class="meta">
            {{ libelleAvis }} · {{ seance }}
            <Pill
              v-if="porte.avis.avis"
              :couleur="couleurAvis(porte.avis.avis)"
              :libelle="t(`validation.avis.${porte.avis.avis}`)"
            />
          </span>
        </span>
        <button
          v-if="modifiable && porte.avis.decision === null && porte.avis.demande === null"
          type="button"
          :disabled="occupe"
          :aria-label="t('validation.avis.demander_titre')"
          @click="emit('demanderAvis')"
        >
          {{ t('validation.avis.demander') }}
        </button>
      </li>
    </ul>

    <dl class="faits">
      <dt>{{ t('validation.porte.decision') }}</dt>
      <dd>
        <IdLink
          v-if="porte.decision"
          :id="porte.decision"
        />
        <template v-else-if="porte.decisionOuverte">
          {{ t('validation.porte.decision_en_cours') }} · <IdLink :id="porte.decisionOuverte.id" />
        </template>
        <template v-else>
          —
        </template>
        · {{ t(`validation.porte.instance.${porte.instance}`) }}
      </dd>
      <dt>{{ t('validation.porte.date_prevue') }}</dt>
      <dd>
        <input
          v-if="modifiable && !tranchee"
          type="date"
          :value="porte.prevue ?? ''"
          :disabled="occupe"
          :aria-label="t('validation.porte.date_prevue')"
          @change="changerDate"
        >
        <template v-else>
          {{ porte.prevue ?? '—' }}
        </template>
      </dd>
    </dl>

    <form
      v-if="architecte && !tranchee && !porte.decisionOuverte"
      class="proposer"
      @submit.prevent="emit('proposer', porte.code, issue === '' ? null : issue)"
    >
      <label>
        {{ t('validation.porte.issue_proposee') }}
        <select
          v-model="issue"
          :disabled="occupe"
        >
          <option value="">{{ t('validation.porte.issue_aucune') }}</option>
          <option
            v-for="i in porte.issuesPermises"
            :key="i"
            :value="i"
          >{{ t(`validation.porte.issue.${i}`) }}</option>
        </select>
      </label>
      <button
        type="submit"
        :disabled="occupe"
      >
        {{ t('validation.porte.proposer') }}
      </button>
    </form>
  </Carte>
</template>

<style scoped>
.tete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.tete h2 { margin: 0; font-size: 1.05rem; }
.score { margin-left: auto; color: var(--texte-secondaire); font-size: 0.875rem; }
.losange { width: 0.8rem; height: 0.8rem; transform: rotate(45deg); border: 2px solid var(--statut-attente); border-radius: 2px; }
.losange.plein { background: var(--statut-conforme); border-color: var(--statut-conforme); }
progress { width: 100%; height: 0.5rem; margin: 0.6rem 0 0.2rem; accent-color: var(--statut-attente); }
.indicatif { margin: 0 0 0.5rem; color: var(--texte-secondaire); font-size: 0.8125rem; }
.vide { color: var(--texte-secondaire); }
.attendus { list-style: none; margin: 0; padding: 0; }
.attendu { display: grid; grid-template-columns: 1.5rem 1fr auto; align-items: center; gap: 0.6rem; padding: 0.55rem 0.25rem; border-top: 1px solid var(--bordure); }
.texte { display: grid; }
.meta { color: var(--texte-secondaire); font-size: 0.8125rem; }
.symbole { width: 1.1rem; height: 1.1rem; border-radius: 50%; border: 2px solid var(--bordure); position: relative; }
.symbole--coche { background: color-mix(in srgb, var(--statut-conforme) 20%, var(--surface)); border-color: var(--statut-conforme); }
.symbole--coche::after { content: ''; position: absolute; left: 0.28rem; top: 0.05rem; width: 0.28rem; height: 0.55rem; border: solid var(--statut-conforme); border-width: 0 2px 2px 0; transform: rotate(45deg); }
.symbole--points { border-color: var(--statut-attente); background: color-mix(in srgb, var(--statut-attente) 18%, var(--surface)); }
.symbole--points::after { content: '…'; position: absolute; inset: -0.35rem 0 0; text-align: center; color: var(--statut-attente); font-weight: 700; }
.symbole--croix { border-color: var(--statut-ecart); background: color-mix(in srgb, var(--statut-ecart) 15%, var(--surface)); }
.symbole--croix::after { content: '×'; position: absolute; inset: -0.2rem 0 0; text-align: center; color: var(--statut-ecart); font-weight: 700; }
.avis--manquant { background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); border-radius: var(--rayon-petit); }
.faits { display: grid; grid-template-columns: max-content 1fr; gap: 0.35rem 1rem; margin: 0.75rem 0 0; }
.faits dt { color: var(--texte-secondaire); } .faits dd { margin: 0; }
.proposer { display: flex; flex-wrap: wrap; align-items: end; gap: 0.6rem; margin-top: 0.75rem; }
.proposer label { display: grid; gap: 0.2rem; font-size: 0.875rem; color: var(--texte-secondaire); }
button, select, input[type='date'] { font: inherit; padding: 0.2rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button { cursor: pointer; }
.completer { padding: 0.2rem 0.6rem; border: 1px solid var(--bordure-controle); border-radius: 99px; font-size: 0.82rem; white-space: nowrap; }
</style>
