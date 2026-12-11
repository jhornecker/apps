<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import type { ReleaseApi, SeanceApi } from '~/utils/mep'
import { texteErreurMep } from '~/utils/mep-erreur'

/**
 * Ajout ou modification d'une release : version, rattachement (lot ou initiative), séance du comité, dates de mise en production. Simulé en maquette.
 * La séance n'est proposée qu'avec le geste `inscrire` servi ; elle est figée quand le serveur dit la release non inscriptible (NC bloquante, release décidée).
 */
const props = defineProps<{ initiative: string; release: ReleaseApi | null; lots: { id: string; titre: string }[]; seances: SeanceApi[]; bloqueePar: string | null; inscrire: boolean }>()
const emit = defineEmits<{ ferme: []; enregistre: [] }>()
const { t, te } = useI18n()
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
/** Séance modifiable : nouvelle release sans NC bloquante, ou release que le serveur dit inscriptible ou encore retirable (inscrite, non décidée). */
const seanceFigee = computed(() => (props.release === null ? props.bloqueePar !== null : !(props.release.inscriptible || props.release.decidable)))

const enregistrer = async (): Promise<void> => {
  if (envoi.value || !valide.value) return
  envoi.value = true
  erreur.value = ''
  const corps = {
    initiative: props.initiative, version: version.value.trim(), lot: lot.value === '' ? null : lot.value,
    ...(props.inscrire ? { seance: seance.value === '' ? null : seance.value } : {}),
    prevue: prevue.value === '' ? null : prevue.value, reelle: reelle.value === '' ? null : reelle.value, commentaire: commentaire.value,
  }
  try {
    if (props.release === null) await api.ecrire('simule/mep/releases', 'POST', corps)
    else await api.ecrire(`simule/mep/releases/${encodeURIComponent(props.release.id)}`, 'POST', corps)
    emit('enregistre')
  } catch (e) {
    erreur.value = texteErreurMep(e, t, te)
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
        maxlength="40"
        required
      ></label>
      <label>{{ t('mep.dialogue.rattache') }}
        <select v-model="lot">
          <option value="">{{ t('mep.dialogue.initiative') }}</option>
          <option
            v-for="l in lots"
            :key="l.id"
            :value="l.id"
          >{{ t('mep.dialogue.option', { id: l.id, libelle: l.titre }) }}</option>
        </select>
      </label>
      <p
        v-if="!inscrire"
        class="aide"
      >
        {{ t('mep.dialogue.seance_reservee') }}
      </p>
      <fieldset v-if="inscrire">
        <legend>{{ t('mep.dialogue.section_comite') }}</legend>
        <label>{{ t('mep.dialogue.seance') }}
          <select
            v-model="seance"
            :disabled="seanceFigee"
          >
            <option value="">{{ t('mep.dialogue.pas_de_seance') }}</option>
            <option
              v-for="s in seances"
              :key="s.id"
              :value="s.id"
            >{{ t('mep.dialogue.option', { id: s.id, libelle: date(s.date) }) }}</option>
          </select>
        </label>
        <p
          v-if="seanceFigee && bloqueePar !== null"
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
        maxlength="500"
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
.aide { color: var(--texte-secondaire); margin: 0; font-size: 0.85rem; }
</style>
