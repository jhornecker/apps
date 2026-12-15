<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FenetreEchange, { type BilanEchange } from '~/components/assistant/FenetreEchange.vue'
import Pill from '~/components/socle/Pill.vue'
import MenuChoix from '~/components/socle/MenuChoix.vue'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import type { DecisionRevueApi } from '~/api/revues.types'
import { useApiRevues } from '~/api/revues'
import { useDossierDecision } from '~/composables/useDossierDecision'

/**
 * En tête du dossier de décision d'une porte (PNG « dossier-decision-initialisation ») : avancement du dossier, initialisation (PPTX, assistant, saisie) tant que la décision
 * n'est pas rendue, puis le dossier présenté en séance, qui reste attaché à la décision (consultable après la clôture).
 * SIMULÉ (maquette, à écrire côté serveur après validation) : l'initialisation depuis un PPTX et par l'assistant, et la finalisation du dossier présenté.
 */
const props = defineProps<{ vue: DecisionRevueApi }>()
const emit = defineEmits<{ change: [] }>()
const apiRevues = useApiRevues()
const { t } = useI18n()
const { date: formaterDate } = useFormat()

const rendue = computed(() => props.vue.decision.statut === 'acceptee' || props.vue.decision.statut === 'rejetee')
const { avancement, charger } = useDossierDecision()
onMounted(() => { void charger(props.vue.decision.id) })
const pourcent = computed(() => avancement.value?.pourcent ?? 0)
const presentsAttendus = computed(() => avancement.value ?? { presents: 0, attendus: 0 })

const autresSeances = computed(() => props.vue.revue.seancesPossibles.filter((x) => x.id !== props.vue.seance?.id))
const libelleSeance = (x: { typeInstance: string; date: string }): string => `${t(`validation.porte.instance.${x.typeInstance}`)} ${t('revue.decision.du', { date: formaterDate(x.date) })}`
const choixSeances = computed(() => autresSeances.value.map((x) => ({ valeur: x.id, libelle: libelleSeance(x) })))
const replanifier = async (id: string): Promise<void> => {
  try {
    await apiRevues.modifierRevue({ id: props.vue.initiative.id, revue: props.vue.revue.id, seance: id })
    emit('change')
  } catch {
    message.value = t('seance.blocs.replanifier_refus')
  }
}
const message = ref('')
const depot = (fichiers: File[]): void => { message.value = t('revue.dossier_decision.init.pptx_simule', { nom: fichiers[0]?.name ?? '' }) }
const refus = (): void => { message.value = t('revue.dossier_decision.init.refus') }
const assistant = ref(false)
const echanger = (): Promise<BilanEchange> => Promise.resolve({ fait: t('revue.dossier_decision.init.assistant_fait'), manque: [t('revue.dossier_decision.init.assistant_manque')] })
const enregistre = ref(false)
const enregistrerDossier = async (): Promise<void> => { await charger(props.vue.decision.id); enregistre.value = true }
const lienDocument = computed(() => (props.vue.document?.nature === 'lien' ? props.vue.document.url : null))
</script>

<template>
  <section
    class="init"
    data-testid="initialiser-dossier"
  >
    <header class="avance">
      <h2>{{ t('revue.dossier_decision.init.avancement') }}</h2>
      <strong>{{ pourcent }} %</strong>
      <progress
        :value="pourcent"
        max="100"
        :aria-label="t('revue.dossier_decision.avancement', { n: pourcent })"
      />
      <span class="note">{{ t('revue.dossier_decision.init.reperes', { scenarios: vue.options.length, presents: presentsAttendus.presents, total: presentsAttendus.attendus }) }}</span>
      <div
        v-if="!rendue && vue.revue.gestes.changerSeance.permis"
        class="replanif"
        :title="t('seance.blocs.replanifier_aide')"
      >
        <MenuChoix
          :libelle="t('seance.blocs.replanifier')"
          :choix="choixSeances"
          :vide="t('seance.blocs.aucune_autre')"
          @choisir="replanifier"
        />
      </div>
    </header>

    <div
      v-if="!rendue"
      class="bloc"
    >
      <h3>
        {{ t('revue.dossier_decision.init.titre') }}
        <Pill
          :libelle="t('revue.dossier_decision.init.au_choix')"
          couleur="brouillon"
        />
      </h3>
      <div class="zones">
        <div class="zone">
          <strong>{{ t('revue.dossier_decision.init.pptx') }}</strong>
          <ZoneDepot
            :acceptees="['pptx']"
            @fichiers="depot"
            @refus="refus"
          />
        </div>
        <div class="zone">
          <strong>{{ t('revue.dossier_decision.init.assistant') }}</strong>
          <p class="note">
            {{ t('revue.dossier_decision.init.assistant_aide') }}
          </p>
          <button
            type="button"
            @click="assistant = true"
          >
            {{ t('revue.dossier_decision.init.proposer') }}
          </button>
        </div>
        <div class="zone">
          <strong>{{ t('revue.dossier_decision.init.saisie') }}</strong>
          <p class="note">
            {{ t('revue.dossier_decision.init.saisie_aide') }}
          </p>
        </div>
      </div>
      <p
        v-if="message"
        class="note"
        role="status"
      >
        {{ message }}
      </p>
    </div>

    <div class="bloc">
      <h3>{{ t('revue.dossier_decision.init.presente') }}</h3>
      <p v-if="vue.document">
        <strong>{{ vue.document.format }}</strong>
        <template v-if="vue.document.nature === 'lien'">
          · {{ vue.document.libelle }}
        </template>
        · {{ t('revue.dossier_decision.init.depose', { par: vue.document.par, le: formaterDate(vue.document.le) }) }}
        <a
          v-if="lienDocument"
          class="bouton"
          :href="lienDocument"
          target="_blank"
          rel="noopener noreferrer"
        >{{ t('revue.dossier_decision.telecharger') }}</a>
      </p>
      <p
        v-else
        class="note"
      >
        {{ t('revue.dossier_decision.init.aucun') }}
      </p>
      <p class="note">
        {{ t('revue.dossier_decision.init.reste_attache') }}
      </p>
    </div>

    <p
      v-if="!rendue"
      class="enregistrer"
    >
      <button
        type="button"
        class="principal"
        data-testid="enregistrer-dossier"
        @click="enregistrerDossier"
      >
        {{ t('revue.dossier_decision.init.enregistrer_dossier') }}
      </button>
      <span
        v-if="enregistre"
        class="note"
        role="status"
      >{{ t('revue.dossier_decision.init.enregistre') }}</span>
    </p>

    <FenetreEchange
      v-if="assistant"
      :titre="t('revue.dossier_decision.init.assistant')"
      :accroche="t('revue.dossier_decision.init.assistant_accroche')"
      fichiers-simules
      :envoyer="echanger"
      @ferme="assistant = false"
    />
  </section>
</template>

<style scoped>
.init { display: grid; gap: 0.75rem; }
.avance { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.6rem 1rem; background: var(--surface); }
.avance h2 { margin: 0; font-size: 1.05rem; }
progress { width: 14rem; height: 0.55rem; accent-color: var(--couleur-accent); }
.bloc { border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.75rem 1rem; background: var(--surface); }
.bloc h3 { margin: 0 0 0.5rem; font-size: 1rem; display: flex; align-items: center; gap: 0.5rem; }
.zones { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.75rem; }
.zone { border: 2px dashed var(--bordure); border-radius: var(--rayon); padding: 0.6rem 0.8rem; display: grid; gap: 0.4rem; align-content: start; }
.replanif { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin-left: auto; }
.enregistrer { display: flex; align-items: center; gap: 0.75rem; margin: 0; }
.note { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0; }
.bouton, button { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; text-decoration: none; justify-self: start; margin-left: 0.5rem; }
button { margin-left: 0; }
@media (max-width: 1100px) { .zones { grid-template-columns: 1fr; } }
</style>
