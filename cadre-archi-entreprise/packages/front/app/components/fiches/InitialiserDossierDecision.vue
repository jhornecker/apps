<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FenetreEchange, { type BilanEchange, type EnvoiEchange } from '~/components/assistant/FenetreEchange.vue'
import PropositionsScenarios from '~/components/fiches/PropositionsScenarios.vue'
import MenuChoix from '~/components/socle/MenuChoix.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Pill from '~/components/socle/Pill.vue'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import type { DecisionRevueApi } from '~/api/revues.types'
import type { ResultatScenariosApi, ScenarioProposeApi } from '~/api/instances.types'
import { useApiInstances } from '~/api/instances'
import { urlDossierPresente, useApiRevues } from '~/api/revues'
import { useDossierDecision } from '~/composables/useDossierDecision'
import { useEnvoi } from '~/composables/useEnvoi'
import { octetsVersBase64 } from '~/utils/depot'
import { entreesDesOptions } from '~/utils/revues-engagement'

/**
 * En tête du dossier de décision d'une porte (PNG « dossier-decision-initialisation ») : avancement du dossier, initialisation (PPTX, assistant, saisie) tant que la décision
 * n'est pas rendue, puis le dossier présenté en séance, qui reste attaché à la décision (consultable après la clôture).
 * Le PPTX déposé est joint à la décision (`deposerDossierPresente`), puis l'assistant PROPOSE des scénarios (`proposerScenariosDossier`, rien n'est écrit) ; la personne garde ou retire,
 * et c'est un clic qui écrit (`definirOptionsDecision`, origine assistant). Tout s'enregistre au fil de l'eau : le seul geste de fin est « Proposer » (`soumettreDecision`).
 */
const props = defineProps<{ vue: DecisionRevueApi }>()
const emit = defineEmits<{ change: [] }>()
const apiRevues = useApiRevues()
const apiInstances = useApiInstances()
const { t } = useI18n()
const { date: formaterDate } = useFormat()
const { envoi, erreur, executer } = useEnvoi({ generique: 'validation.erreur' })

const rendue = computed(() => props.vue.decision.statut === 'acceptee' || props.vue.decision.statut === 'rejetee')
const { avancement, geste, charger } = useDossierDecision()
onMounted(() => { void charger(props.vue.decision.id) })
const pourcent = computed(() => avancement.value?.pourcent ?? 0)
const presentsAttendus = computed(() => avancement.value ?? { presents: 0, attendus: 0 })

/** Séances où replanifier : celles que sert le geste de la décision, sauf celle où elle est inscrite (le point part de là). */
const courante = computed(() => geste.value?.seance ?? null)
const choixSeances = computed(() => (geste.value?.seancesPossibles ?? []).filter((x) => x.id !== courante.value?.id)
  .map((x) => ({ valeur: x.id, libelle: `${t(`validation.porte.instance.${x.typeInstance}`)} ${t('revue.decision.du', { date: formaterDate(x.date) })}` })))
const replanifier = async (vers: string): Promise<void> => {
  const de = courante.value?.id
  if (de === undefined) return
  if (await executer(() => apiInstances.replanifierPoint({ decision: props.vue.decision.id, de, vers }))) {
    await charger(props.vue.decision.id)
    emit('change')
  }
}

const message = ref('')
const proposition = ref<ResultatScenariosApi | null>(null)
const relire = async (): Promise<void> => { await charger(props.vue.decision.id); emit('change') }
const refus = (): void => { message.value = t('revue.dossier_decision.init.refus') }
/** Dépose le PPTX (joint à la décision, il en devient le dossier présenté), puis demande les scénarios : proposition seulement. */
const depot = async (fichiers: File[]): Promise<void> => {
  const fichier = fichiers[0]
  if (fichier === undefined) return
  message.value = ''
  proposition.value = null
  const ok = await executer(async () => {
    const contenuBase64 = octetsVersBase64(new Uint8Array(await fichier.arrayBuffer()))
    const depose = await apiRevues.deposerDossierPresente({ decision: props.vue.decision.id, nom: fichier.name, contenuBase64 })
    message.value = t('revue.dossier_decision.init.pptx_depose', { nom: fichier.name })
    await relire()
    proposition.value = await apiInstances.proposerScenariosDossier({ decision: props.vue.decision.id, source: 'pptx', piece: depose.piece.nom })
  })
  if (!ok) await relire()
}

const assistant = ref(false)
const zoneDepot = ref(false)
const MESSAGE_MAX = 2000
/** Échange avec l'assistant : le message (et le texte des fichiers texte joints, au plus 2 000 caractères) part vers `proposerScenariosDossier` ; la réponse est une proposition à relire. */
const echanger = async (e: EnvoiEchange): Promise<BilanEchange> => {
  const manque: string[] = e.fichiers.filter((f) => f.texte === null).map((f) => t('revue.dossier_decision.init.fichier_non_lu', { nom: f.nom }))
  const complet = [e.message, ...e.fichiers.flatMap((f) => (f.texte === null ? [] : [f.texte]))].filter((x) => x.trim() !== '').join('\n\n').trim()
  if (complet.length > MESSAGE_MAX) manque.push(t('revue.dossier_decision.init.message_tronque', { n: MESSAGE_MAX }))
  if (complet === '') return { fait: t('revue.dossier_decision.init.echange_vide'), manque }
  const lue = await apiInstances.proposerScenariosDossier({ decision: props.vue.decision.id, source: 'echange', message: complet.slice(0, MESSAGE_MAX) })
  proposition.value = lue
  if (lue.degrade) return { fait: t('revue.dossier_decision.init.echange_degrade'), manque: [t('revue.dossier_decision.init.propositions.degrade'), ...manque] }
  return { fait: t('revue.dossier_decision.init.echange_propose', { n: lue.scenarios.length }, lue.scenarios.length), manque }
}
/** Un clic écrit les scénarios gardés, à la suite des options déjà au dossier (la liste est remplacée en entier par le serveur). */
const ecrire = async (retenus: ScenarioProposeApi[]): Promise<void> => {
  const nouvelles = retenus.map((s) => ({
    titre: s.titre, resume: s.resume, recommandee: false, origine: 'assistant' as const,
    demande: { perimetre: s.lots.length === 0 ? { portee: 'initiative' as const } : { portee: 'lots' as const, lots: s.lots }, ecart: { montant: s.montant, dureeTrimestres: s.dureeTrimestres } },
  }))
  if (await executer(() => apiRevues.definirOptionsDecision({ decision: props.vue.decision.id, options: [...entreesDesOptions(props.vue.options), ...nouvelles] }))) {
    proposition.value = null
    await relire()
  }
}

/** « Déposer » met la zone de dépôt du PPTX en vue ; « Lier » mène au document de la décision, sous les options. */
const versDossier = (choix: string): void => {
  if (choix === 'deposer') zoneDepot.value = true
  const cible = choix === 'deposer' ? '[data-testid="initialiser-dossier"] .zone' : '[data-testid="options-decision"] .document'
  document.querySelector(cible)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
const nomPresente = computed(() => { const d = geste.value?.document; return d?.nature === 'fichier' ? d.nom : d?.nature === 'lien' ? d.libelle : props.vue.document?.format ?? '' })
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
      <span class="note">{{ t('revue.dossier_decision.init.reperes', { scenarios: t('revue.dossier_decision.init.scenarios', { n: vue.options.length }, vue.options.length), presents: presentsAttendus.presents, total: presentsAttendus.attendus }) }}</span>
      <span class="dossier-presente">
        <a
          v-if="vue.document && lienDocument"
          class="bouton"
          :href="lienDocument"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="dossier-presente"
        >{{ t('revue.dossier_decision.init.ouvrir_presente', { nom: nomPresente }) }}</a>
        <a
          v-else-if="vue.document"
          class="bouton"
          :href="urlDossierPresente({ decision: vue.decision.id })"
          download
          data-testid="dossier-presente"
        >{{ t('revue.dossier_decision.init.ouvrir_presente', { nom: nomPresente }) }}</a>
        <MenuChoix
          v-else-if="!rendue"
          :libelle="t('revue.dossier_decision.init.presente_deposer')"
          :choix="[{ valeur: 'deposer', libelle: t('revue.dossier_decision.init.deposer_pptx') }, { valeur: 'lier', libelle: t('revue.dossier_decision.init.lier') }]"
          :vide="''"
          data-testid="dossier-presente"
          @choisir="versDossier"
        />
      </span>
      <div
        v-if="!rendue && courante !== null && vue.revue.gestes.changerSeance.permis"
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
          <p class="note">
            {{ t('revue.dossier_decision.init.pptx_aide') }}
          </p>
          <button
            v-if="!zoneDepot"
            type="button"
            :disabled="envoi"
            data-testid="ouvrir-depot"
            @click="zoneDepot = true"
          >
            {{ t('revue.dossier_decision.init.deposer_pptx') }}
          </button>
          <ZoneDepot
            v-else
            :acceptees="['pptx']"
            :occupe="envoi"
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
            :disabled="envoi"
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
        v-if="envoi"
        class="note"
        role="status"
      >
        {{ t('revue.dossier_decision.init.lecture_en_cours') }}
      </p>
      <p
        v-if="message"
        class="note"
        role="status"
      >
        {{ message }}
      </p>
      <MessageErreur :message="proposition === null ? erreur : ''" />
    </div>

    <PropositionsScenarios
      v-if="proposition !== null && !rendue"
      :scenarios="proposition.scenarios"
      :degrade="proposition.degrade"
      :occupe="envoi"
      :erreur="erreur"
      @ecrire="ecrire"
      @ignorer="proposition = null"
    />

    <FenetreEchange
      v-if="assistant"
      :titre="t('revue.dossier_decision.init.assistant')"
      :accroche="t('revue.dossier_decision.init.assistant_accroche')"
      :envoyer="echanger"
      @ferme="assistant = false"
    />
  </section>
</template>

<style scoped>
.init { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .init { grid-template-columns: minmax(0, 1fr); } }
.avance { display: flex; flex-wrap: nowrap; align-items: center; gap: 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.6rem 1rem; background: var(--surface); }
@media (max-width: 56.25rem) { .avance { flex-wrap: wrap; } }
.avance h2 { margin: 0; font-size: 1.05rem; }
progress { width: 8rem; flex: none; height: 0.55rem; accent-color: var(--couleur-accent); }
.bloc { border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.75rem 1rem; background: var(--surface); }
.bloc h3 { margin: 0 0 0.5rem; font-size: 1rem; display: flex; align-items: center; gap: 0.5rem; }
.zones { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.75rem; }
.zone { border: 2px dashed var(--bordure); border-radius: var(--rayon); padding: 0.6rem 0.8rem; display: grid; gap: 0.4rem; align-content: start; }
@media (max-width: 56.25rem) { .zone { grid-template-columns: minmax(0, 1fr); } }
.replanif { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin-left: auto; }
.dossier-presente { margin-left: auto; }
.dossier-presente + .replanif { margin-left: 0; }
.note { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0; }
.bouton, button { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; text-decoration: none; justify-self: start; margin-left: 0.5rem; }
button { margin-left: 0; }
button:disabled { opacity: 0.55; cursor: default; }
@media (max-width: 1100px) { .zones { grid-template-columns: 1fr; } }
</style>
