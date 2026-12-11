<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import type { ReleaseApi, SeanceApi } from '~/utils/mep'

/** Ajout ou modification d'une release : version, rattachement (lot ou initiative), séance du comité, dates de mise en production. Simulé en maquette. */
const props = defineProps<{ initiative: string; release: ReleaseApi | null; lots: { id: string; titre: string }[]; seances: SeanceApi[]; bloquee: boolean }>()
const emit = defineEmits<{ ferme: []; enregistre: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApi()
const version = ref(props.release?.version ?? '')
const lot = ref(props.release?.lot ?? '')
const seance = ref(props.release?.seance ?? '')
const prevue = ref(props.release?.prevue ?? '')
const reelle = ref(props.release?.reelle ?? '')
const commentaire = ref(props.release?.commentaire ?? '')
const erreur = ref('')
const envoi = ref(false)
const modification = computed(() => props.release !== null)
const valide = computed(() => version.value.trim() !== '')

const enregistrer = async (): Promise<void> => {
  if (envoi.value || !valide.value) return
  envoi.value = true
  erreur.value = ''
  const corps = {
    initiative: props.initiative, version: version.value.trim(), lot: lot.value === '' ? null : lot.value, seance: seance.value === '' ? null : seance.value,
    prevue: prevue.value === '' ? null : prevue.value, reelle: reelle.value === '' ? null : reelle.value, commentaire: commentaire.value,
  }
  try {
    if (props.release === null) await api.ecrire('simule/mep/releases', 'POST', corps)
    else await api.ecrire(`simule/mep/releases/${encodeURIComponent(props.release.id)}`, 'POST', corps)
    emit('enregistre')
  } catch (e) {
    erreur.value = t(`mep.erreur.${(e as { data?: { erreur?: { code?: string } } }).data?.erreur?.code ?? 'url_invalide'}`)
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <Dialogue
    :titre="t(modification ? 'mep.dialogue.titre_modif' : 'mep.dialogue.titre_ajout')"
    soumettre
    data-testid="dialogue-release"
    @ferme="emit('ferme')"
    @soumet="enregistrer"
  >
    <div class="champs">
      <label>{{ t('mep.dialogue.version') }}<input
        v-model="version"
        type="text"
        required
      ></label>
      <label>{{ t('mep.dialogue.rattache') }}
        <select v-model="lot">
          <option value="">{{ t('mep.dialogue.initiative') }}</option>
          <option
            v-for="l in lots"
            :key="l.id"
            :value="l.id"
          >{{ l.id }} · {{ l.titre }}</option>
        </select>
      </label>
      <fieldset>
        <legend>{{ t('mep.dialogue.section_comite') }}</legend>
        <label>{{ t('mep.dialogue.seance') }}
          <select
            v-model="seance"
            :disabled="bloquee && seance === ''"
          >
            <option value="">{{ t('mep.dialogue.pas_de_seance') }}</option>
            <option
              v-for="s in seances"
              :key="s.id"
              :value="s.id"
            >{{ s.id }} · {{ date(s.date) }}</option>
          </select>
        </label>
        <p
          v-if="bloquee && seance === ''"
          class="alerte"
        >
          {{ t('mep.erreur.nc_bloquante_ouverte') }}
        </p>
      </fieldset>
      <fieldset>
        <legend>{{ t('mep.dialogue.section_mep') }}</legend>
        <label>{{ t('mep.dialogue.prevue') }}<input
          v-model="prevue"
          type="date"
        ></label>
        <label>{{ t('mep.dialogue.reelle') }}<input
          v-model="reelle"
          type="date"
        ></label>
      </fieldset>
      <label>{{ t('mep.dialogue.commentaire') }}<input
        v-model="commentaire"
        type="text"
      ></label>
      <MessageErreur :message="erreur" />
    </div>
    <template #pied>
      <button
        type="button"
        class="geste"
        @click="emit('ferme')"
      >
        {{ t('mep.dialogue.annuler') }}
      </button>
      <button
        type="submit"
        class="geste geste--principal"
        :disabled="!valide || envoi"
      >
        {{ t(modification ? 'mep.dialogue.enregistrer' : 'mep.dialogue.ajouter') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champs { display: grid; gap: 0.75rem; }
label { display: grid; gap: 0.25rem; font-size: 0.85rem; }
fieldset { display: grid; gap: 0.5rem; border: 1px solid var(--bordure); border-radius: 8px; }
.alerte { color: var(--texte-ecart); margin: 0; font-size: 0.85rem; }
</style>
