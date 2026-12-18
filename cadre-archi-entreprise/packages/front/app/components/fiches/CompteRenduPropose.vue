<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import FenetreEchange, { type BilanEchange } from '~/components/assistant/FenetreEchange.vue'
import PastilleEtatChamp from '~/components/fiches/PastilleEtatChamp.vue'
import Carte from '~/components/socle/Carte.vue'
import Markdown from '~/components/socle/Markdown.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import ZoneMarkdown from '~/components/socle/ZoneMarkdown.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { compteRenduSimule, type CompteRenduSimule } from '~/utils/assistant-d-abord'

/**
 * Compte rendu de séance proposé depuis la transcription (UX-E32-F05) : un seul geste « Proposer avec l'assistant » propose le compte rendu, les issues et les actions,
 * chacun avec le passage cité. Valider écrit le compte rendu (vraie commande `redigerCompteRendu`), un compte rendu déjà saisi n'est jamais écrasé sans geste.
 * Le serveur propose le compte rendu (markdown composé par le code) ; SIMULÉ seulement en repli, quand il ne propose rien (assistant indisponible, séance de démonstration sans transcription). Voir `utils/assistant-d-abord.ts`.
 */
const props = defineProps<{ revue: string; titre: string; corps: string | null | undefined; sujets: readonly { id: string; titre: string }[]; peutGerer: boolean }>()
const emit = defineEmits<{ change: []; main: [] }>()
const { t } = useI18n()
const api = useApiInstances()
const { erreur, envoi, executer } = useEnvoi()
const propose = ref<CompteRenduSimule | null>(null)
const texte = ref('')
const correction = ref(false)
const dejaSaisi = computed(() => (props.corps ?? '').trim() !== '')
const reel = ref(false)
const fenetre = ref(false)
const echanger = async (): Promise<BilanEchange> => {
  await proposer()
  const p = propose.value
  if (p === null) return { fait: t('echange_assistant.bilan.cr_rien'), manque: [t('echange_assistant.bilan.cr_manque_transcription')] }
  if (!reel.value) return { fait: t('echange_assistant.bilan.cr_fait', { issues: p.issues.length, actions: p.actions.length }), manque: [t('echange_assistant.bilan.cr_simule'), t('echange_assistant.bilan.cr_manque_transcription')] }
  return { fait: t('echange_assistant.bilan.cr_fait', { issues: p.issues.length, actions: p.actions.length }), manque: [t('echange_assistant.bilan.valider')] }
}
const proposer = async (): Promise<void> => {
  correction.value = false
  reel.value = false
  // Vrai serveur d'abord ; sans proposition de compte rendu (assistant indisponible, démonstration sans transcription analysable), exemple simulé.
  try {
    const r = await api.proposerIssuesDepuisTranscription({ revue: props.revue })
    const p = r.propositions
    if (p?.compteRendu != null) {
      propose.value = {
        markdown: p.compteRendu,
        issues: p.issues.map((i) => ({ sujet: i.adr, issue: i.issue, segment: i.citation.segment })),
        actions: p.actions.map((a) => ({ libelle: a.libelle, responsable: a.responsable, segment: a.citation.segment })),
      }
      reel.value = true
      texte.value = p.compteRendu
      return
    }
  } catch {
    // Repli simulé ci-dessous.
  }
  propose.value = compteRenduSimule(props.titre, props.sujets)
  texte.value = propose.value.markdown
}
const ecarter = (): void => { propose.value = null; correction.value = false }
const valider = async (): Promise<void> => {
  // Texte du serveur gardé tel quel : « retenir » (le serveur l'écrit) ; corrigé à la main : écriture du texte de la personne. Un exemple simulé n'est jamais écrit.
  if (!reel.value) return
  const telQuel = propose.value !== null && texte.value === propose.value.markdown
  const envoyer = telQuel
    ? () => api.retenirCompteRendu({ revue: props.revue, remplacer: dejaSaisi.value })
    : () => api.redigerCompteRendu({ revue: props.revue, compteRendu: texte.value })
  if (await executer(envoyer)) {
    propose.value = null
    emit('change')
  }
}
</script>

<template>
  <Carte
    :titre="t('assistant_d_abord.seance.titre')"
    data-testid="compte-rendu-propose"
  >
    <p
      v-if="propose !== null && !reel"
      class="aide simule"
    >
      {{ t('assistant_d_abord.simule') }}
    </p>
    <p class="etape">
      {{ t('assistant_d_abord.seance.etape_transcription') }} · <small v-if="!reel">{{ t('assistant_d_abord.seance.transcription_importee', { nom: 'Transcription Teams', duree: 47 }) }}</small>
    </p>
    <template v-if="!propose">
      <p class="aide">
        {{ t('assistant_d_abord.seance.aide') }}
      </p>
      <p
        v-if="dejaSaisi"
        class="aide"
      >
        {{ t('assistant_d_abord.seance.deja_saisi') }}
      </p>
      <div class="gestes">
        <button
          v-if="peutGerer"
          type="button"
          class="bouton principal"
          @click="fenetre = true"
        >
          {{ t('assistant.bandeau.demander') }}
        </button>
        <button
          v-if="peutGerer"
          type="button"
          class="lien"
          @click="emit('main')"
        >
          {{ t('assistant_d_abord.seance.main') }}
        </button>
      </div>
    </template>
    <template v-else>
      <div class="entete">
        <strong>{{ t('assistant_d_abord.seance.propose_titre') }}</strong>
        <PastilleEtatChamp etat="propose" />
      </div>
      <ZoneMarkdown
        v-if="correction"
        id="compte-rendu-propose"
        v-model="texte"
        :libelle="t('assistant_d_abord.seance.propose_titre')"
      />
      <Markdown
        v-else
        :source="texte"
      />
      <h4>{{ t('assistant_d_abord.seance.issues') }}</h4>
      <ul>
        <li
          v-for="i in propose.issues"
          :key="i.sujet"
        >
          {{ i.sujet }} · <strong>{{ i.issue }}</strong> <small>({{ t('assistant_d_abord.seance.segment', { n: i.segment }) }})</small>
        </li>
      </ul>
      <h4>{{ t('assistant_d_abord.seance.actions') }}</h4>
      <ul>
        <li
          v-for="a in propose.actions"
          :key="a.libelle"
        >
          {{ a.libelle }} <small>({{ t('assistant_d_abord.seance.segment', { n: a.segment }) }})</small>
        </li>
      </ul>
      <div class="gestes">
        <button
          type="button"
          class="bouton principal"
          :disabled="envoi || !reel || texte.trim() === ''"
          @click="valider"
        >
          {{ t('assistant_d_abord.seance.valider') }}
        </button>
        <button
          type="button"
          class="bouton"
          @click="correction = !correction"
        >
          {{ t('assistant_d_abord.seance.corriger') }}
        </button>
        <button
          type="button"
          class="bouton"
          @click="ecarter"
        >
          {{ t('assistant_d_abord.seance.ecarter') }}
        </button>
      </div>
      <p
        v-if="dejaSaisi"
        class="aide"
      >
        {{ t('assistant_d_abord.seance.deja_saisi') }}
      </p>
    </template>
    <MessageErreur :message="erreur" />
    <FenetreEchange
      v-if="fenetre"
      :titre="t('echange_assistant.compte_rendu.titre')"
      :accroche="t('echange_assistant.compte_rendu.accroche')"
      fichiers-simules
      :envoyer="echanger"
      @ferme="fenetre = false"
    />
  </Carte>
</template>

<style scoped>
.etape { margin: 0 0 0.6rem; font-weight: 600; }
.etape small { font-weight: 400; color: var(--texte-secondaire); }
.simule { font-style: italic; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.88rem; }
.entete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-bottom: 0.5rem; }
h4 { margin: 0.9rem 0 0.3rem; font-size: 0.9rem; }
ul { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { ul { grid-template-columns: minmax(0, 1fr); } }
small { color: var(--provenance-assistant-texte); }
.gestes { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-top: 0.9rem; }
.lien { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); text-decoration: underline; cursor: pointer; }
</style>
