<script setup lang="ts">
import { computed, ref, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import type { OptionGesteApi, ResultatScenariosApi } from '~/api/instances.types'
import { useApiRevues } from '~/api/revues'
import type { CritereDecisionApi, EntreeOptionApi, SaisieCritereApi } from '~/api/revues.types'
import FenetreEchange, { type BilanEchange, type EnvoiEchange } from '~/components/assistant/FenetreEchange.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Pill from '~/components/socle/Pill.vue'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { octetsVersBase64 } from '~/utils/depot'

/**
 * « 1 · Initialiser le dossier » d'un ADR ou d'un arbitrage (PNG `fiche-adr`) : déposer un PPTX, échanger avec l'assistant, ou saisir à la main.
 * Le PPTX est joint à la décision (`deposerDossierPresente`), puis l'assistant PROPOSE des options et des critères (`proposerScenariosDossier`) : rien n'est écrit. La personne garde ou
 * retire, et c'est un clic qui écrit (`definirOptionsDecision` puis `definirCriteresDecision`, origine document ou assistant). Réservé à l'architecte : le serveur le dit (`peutProposer`).
 */
/** `liens` : version de l'étape « Ajoutez au moins deux options » (E28) : trois liens au lieu de la carte à trois cases. */
const props = defineProps<{ decision: string; options: readonly OptionGesteApi[]; criteres: readonly CritereDecisionApi[]; peutProposer: boolean; liens?: boolean }>()
const emit = defineEmits<{ saisir: []; change: [] }>()
const { t } = useI18n()
const apiRevues = useApiRevues()
const apiInstances = useApiInstances()
const { envoi, erreur, executer } = useEnvoi({ generique: 'geste_decision.initialiser.erreur' })
const message = ref('')
const proposition = ref<ResultatScenariosApi | null>(null)
const zoneDepot = ref(false)
const assistant = ref(false)
const MESSAGE_MAX = 2000
const optionsGardees = ref<ReadonlySet<number>>(new Set())
const criteresGardes = ref<ReadonlySet<number>>(new Set())
const recevoir = (p: ResultatScenariosApi): void => {
  proposition.value = p
  optionsGardees.value = new Set(p.scenarios.flatMap((s, i) => (s.refus === null ? [i] : [])))
  criteresGardes.value = new Set((p.criteres ?? []).flatMap((c, i) => (c.refus === null ? [i] : [])))
}
const basculer = (ensemble: Ref<ReadonlySet<number>>, i: number, e: Event): void => {
  const suite = new Set(ensemble.value)
  if ((e.target as HTMLInputElement).checked) suite.add(i)
  else suite.delete(i)
  ensemble.value = suite
}
const basculeOption = (i: number, e: Event): void => basculer(optionsGardees, i, e)
const basculeCritere = (i: number, e: Event): void => basculer(criteresGardes, i, e)
const refus = (): void => { message.value = t('geste_decision.initialiser.refus_fichier') }
const depot = async (fichiers: File[]): Promise<void> => {
  const fichier = fichiers[0]
  if (fichier === undefined) return
  message.value = ''
  proposition.value = null
  await executer(async () => {
    const contenuBase64 = octetsVersBase64(new Uint8Array(await fichier.arrayBuffer()))
    const depose = await apiRevues.deposerDossierPresente({ decision: props.decision, nom: fichier.name, contenuBase64 })
    message.value = t('geste_decision.initialiser.pptx_depose', { nom: fichier.name })
    emit('change')
    recevoir(await apiInstances.proposerScenariosDossier({ decision: props.decision, source: 'pptx', piece: depose.piece.nom }))
  })
}
const echanger = async (e: EnvoiEchange): Promise<BilanEchange> => {
  const manque: string[] = e.fichiers.filter((f) => f.texte === null).map((f) => t('geste_decision.initialiser.fichier_non_lu', { nom: f.nom }))
  const complet = [e.message, ...e.fichiers.flatMap((f) => (f.texte === null ? [] : [f.texte]))].filter((x) => x.trim() !== '').join('\n\n').trim()
  if (complet === '') return { fait: t('geste_decision.initialiser.echange_vide'), manque }
  const lue = await apiInstances.proposerScenariosDossier({ decision: props.decision, source: 'echange', message: complet.slice(0, MESSAGE_MAX) })
  recevoir(lue)
  if (lue.degrade) return { fait: t('geste_decision.initialiser.echange_degrade'), manque }
  return { fait: t('geste_decision.initialiser.echange_propose', { n: lue.scenarios.length }, lue.scenarios.length), manque }
}
const nouvellesOptions = computed(() => (proposition.value?.scenarios ?? []).filter((_, i) => optionsGardees.value.has(i)))
const nouveauxCriteres = computed(() => (proposition.value?.criteres ?? []).filter((_, i) => criteresGardes.value.has(i)))
const existantes = (): EntreeOptionApi[] => props.options.map((o) => ({
  id: o.id, titre: o.titre, resume: o.resume, recommandee: o.recommandee, accepte: o.accepte, origine: o.origine,
  effet: o.effet === null ? null : { code: o.effet.code, initiative: o.effet.initiative, jours: o.effet.jours, trimestres: o.effet.trimestres },
}))
/** Un clic écrit : d'abord les options gardées (à la suite des existantes), puis les critères, dont les valeurs se rattachent aux options par leur titre. */
const ecrire = async (): Promise<void> => {
  const origine = proposition.value?.source === 'pptx' ? 'document' : 'assistant'
  const ok = await executer(async () => {
    if (nouvellesOptions.value.length > 0) {
      await apiRevues.definirOptionsDecision({
        decision: props.decision,
        options: [...existantes(), ...nouvellesOptions.value.map((s) => ({ titre: s.titre, resume: s.resume, recommandee: false, origine: 'assistant' as const }))],
      })
    }
    if (nouveauxCriteres.value.length > 0) {
      const lue = await apiInstances.lireGesteDecision({ id: props.decision })
      const idDe = (titre: string): string | undefined => lue.options.find((o) => o.titre === titre)?.id
      const gardes: SaisieCritereApi[] = props.criteres.map((c) => ({ id: c.id, libelle: c.libelle, valeurs: { ...c.valeurs } }))
      const ajouts: SaisieCritereApi[] = nouveauxCriteres.value.map((c) => ({
        libelle: c.libelle, origine,
        valeurs: Object.fromEntries(c.valeurs.flatMap((v) => { const id = idDe(v.scenario); return id === undefined ? [] : [[id, v.texte]] })),
      }))
      await apiRevues.definirCriteresDecision({ decision: props.decision, criteres: [...gardes, ...ajouts] })
    }
  })
  if (ok) { proposition.value = null; emit('change') }
}
</script>

<template>
  <section
    :class="liens ? 'liens-options' : 'carte'"
    data-testid="initialiser-decision"
  >
    <div
      v-if="liens"
      class="liens"
    >
      <button
        type="button"
        class="lien"
        data-testid="saisir-a-la-main"
        @click="emit('saisir')"
      >
        {{ t('geste_decision.etapes.ajouter_option') }}
      </button>
      <button
        v-if="peutProposer && !zoneDepot"
        type="button"
        class="lien"
        :disabled="envoi"
        data-testid="ouvrir-depot-decision"
        @click="zoneDepot = true"
      >
        {{ t('geste_decision.etapes.partir_document') }}
      </button>
      <button
        v-if="peutProposer"
        type="button"
        class="lien assistant"
        :disabled="envoi"
        data-testid="ouvrir-assistant-decision"
        @click="assistant = true"
      >
        {{ t('geste_decision.etapes.proposer_assistant') }}
      </button>
    </div>
    <ZoneDepot
      v-if="liens && zoneDepot && peutProposer"
      :acceptees="['pptx']"
      :occupe="envoi"
      @fichiers="depot"
      @refus="refus"
    />
    <h2 v-if="!liens">
      <span class="num">{{ t('geste_decision.initialiser.num') }}</span> {{ t('geste_decision.initialiser.titre') }}
      <Pill
        couleur="brouillon"
        :libelle="t('geste_decision.initialiser.au_choix')"
      />
    </h2>
    <div
      v-if="!liens"
      class="trois"
    >
      <div
        v-if="peutProposer"
        class="case"
      >
        <b>{{ t('geste_decision.initialiser.document') }}</b>
        <span>{{ t('geste_decision.initialiser.document_aide') }}</span>
        <button
          v-if="!zoneDepot"
          type="button"
          :disabled="envoi"
          data-testid="ouvrir-depot-decision"
          @click="zoneDepot = true"
        >
          {{ t('geste_decision.initialiser.deposer') }}
        </button>
        <ZoneDepot
          v-else
          :acceptees="['pptx']"
          :occupe="envoi"
          @fichiers="depot"
          @refus="refus"
        />
      </div>
      <div
        v-if="peutProposer"
        class="case"
      >
        <b>{{ t('geste_decision.initialiser.assistant') }}</b>
        <span>{{ t('geste_decision.initialiser.assistant_aide') }}</span>
        <button
          type="button"
          :disabled="envoi"
          data-testid="ouvrir-assistant-decision"
          @click="assistant = true"
        >
          {{ t('geste_decision.initialiser.proposer') }}
        </button>
      </div>
      <button
        type="button"
        class="case"
        data-testid="saisir-a-la-main"
        @click="emit('saisir')"
      >
        <b>{{ t('geste_decision.initialiser.main') }}</b>
        <span>{{ t('geste_decision.initialiser.main_aide') }}</span>
      </button>
    </div>
    <p
      v-if="envoi"
      class="aide"
      role="status"
    >
      {{ t('geste_decision.initialiser.lecture_en_cours') }}
    </p>
    <p
      v-if="message !== ''"
      class="aide"
      role="status"
    >
      {{ message }}
    </p>
    <MessageErreur :message="proposition === null ? erreur : ''" />

    <div
      v-if="proposition !== null"
      class="propositions"
      data-testid="propositions-decision"
    >
      <p
        v-if="proposition.degrade"
        class="aide"
        role="status"
      >
        {{ t('geste_decision.initialiser.degrade') }}
      </p>
      <template v-else>
        <h3>{{ t('geste_decision.initialiser.options_proposees') }}</h3>
        <ul>
          <li
            v-for="(s, i) in proposition.scenarios"
            :key="`s${i}`"
          >
            <label>
              <input
                type="checkbox"
                :checked="optionsGardees.has(i)"
                :disabled="s.refus !== null"
                :data-testid="`garder-option-${i}`"
                @change="basculeOption(i, $event)"
              >
              <b>{{ s.titre }}</b> <span class="aide">{{ s.resume }}</span>
            </label>
            <span
              v-if="s.refus !== null"
              class="refus"
            >{{ t('geste_decision.initialiser.refus', { raison: s.refus }) }}</span>
          </li>
        </ul>
        <h3>{{ t('geste_decision.initialiser.criteres_proposes') }}</h3>
        <ul>
          <li
            v-for="(c, i) in proposition.criteres ?? []"
            :key="`c${i}`"
          >
            <label>
              <input
                type="checkbox"
                :checked="criteresGardes.has(i)"
                :disabled="c.refus !== null"
                :data-testid="`garder-critere-${i}`"
                @change="basculeCritere(i, $event)"
              >
              <b>{{ c.libelle }}</b>
              <span class="aide">{{ c.valeurs.map((v) => `${v.scenario} : ${v.texte}`).join(' · ') }}</span>
            </label>
            <span
              v-if="c.refus !== null"
              class="refus"
            >{{ t('geste_decision.initialiser.refus', { raison: c.refus }) }}</span>
          </li>
        </ul>
      </template>
      <div class="actions">
        <button
          type="button"
          @click="proposition = null"
        >
          {{ t('geste_decision.initialiser.ignorer') }}
        </button>
        <button
          v-if="!proposition.degrade"
          type="button"
          class="principal"
          :disabled="envoi || (nouvellesOptions.length === 0 && nouveauxCriteres.length === 0)"
          data-testid="garder-selection"
          @click="ecrire"
        >
          {{ t('geste_decision.initialiser.garder') }}
        </button>
      </div>
      <MessageErreur :message="erreur" />
    </div>

    <FenetreEchange
      v-if="assistant"
      :titre="t('geste_decision.initialiser.assistant')"
      :accroche="t('geste_decision.initialiser.assistant_accroche')"
      :envoyer="echanger"
      @ferme="assistant = false"
    />
  </section>
</template>

<style scoped>
.liens { display: flex; gap: 1.2rem; flex-wrap: wrap; }
.lien { all: unset; cursor: pointer; color: var(--couleur-accent); font-size: 0.9rem; }
.lien.assistant { color: var(--geste-assistant, var(--couleur-accent)); }
.lien:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.liens-options { display: grid; gap: 0.6rem; }
.carte { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); display: grid; gap: 0.6rem; }
@media (max-width: 56.25rem) { .carte { grid-template-columns: minmax(0, 1fr); } }
h2 { margin: 0; font-size: 1rem; display: flex; gap: 0.5rem; align-items: center; }
h3 { margin: 0.4rem 0 0.2rem; font-size: 0.95rem; }
.num { display: inline-grid; place-items: center; width: 1.4rem; height: 1.4rem; border-radius: 50%; background: color-mix(in srgb, var(--texte-secondaire) 14%, var(--surface)); font-size: 0.8125rem; }
.trois { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr)); gap: 0.7rem; }
.case { display: grid; gap: 0.3rem; justify-items: center; text-align: center; padding: 0.5rem 0.8rem; background: var(--surface); color: var(--texte); border: 2px dashed var(--bordure); border-radius: var(--rayon-petit); font: inherit; }
button.case { cursor: pointer; }
.case span { color: var(--texte-secondaire); font-size: 0.875rem; }
button.case:hover, button.case:focus-visible { border-color: var(--couleur-accent); }
.aide { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0; }
.refus { color: var(--graphe-alerte); font-size: 0.85rem; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { ul { grid-template-columns: minmax(0, 1fr); } }
.actions { display: flex; gap: 0.5rem; justify-content: end; }
.propositions button, .case button:not(.case) { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.propositions button.principal { background: var(--couleur-accent); color: var(--surface); }
button:disabled { opacity: 0.55; cursor: default; }
</style>
