<script setup lang="ts">
import { computed, ref } from 'vue'
import { useApiMep } from '~/api/mep'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import type { ReleaseApi, SeanceMepApi } from '~/utils/mep'
import { texteErreurMep } from '~/utils/mep-erreur'

/**
 * Ajout ou modification d'une release : version, rattachement (lot ou initiative), séance du comité, dates de mise en production.
 * La séance n'est proposée qu'avec le geste `inscrire` servi ; elle est figée quand le serveur dit la release non inscriptible (NC bloquante, release décidée).
 */
const props = defineProps<{ initiative: string; release: ReleaseApi | null; lots: { id: string; titre: string }[]; seances: SeanceMepApi[]; bloqueePar: string | null; inscrire: boolean }>()
const emit = defineEmits<{ ferme: []; enregistre: [] }>()
const { t, te } = useI18n()
const { date } = useFormat()
const api = useApiMep()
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

/** La release vient d'être ajoutée : son ID est celui de la dernière du fichier de l'initiative que le serveur rend. */
const idDeLaDerniere = (ecrit: { releases?: { id: string }[] }): string => ecrit.releases?.at(-1)?.id ?? ''

/**
 * Ajout ou modification (commandes `ajouterRelease` / `modifierRelease`), puis changement de séance par les commandes du comité : retrait de l'inscription
 * encore non décidée, nouvelle inscription. Le serveur refuse ce que les règles interdisent (NC bloquante, release décidée) ; le front ne le déduit pas.
 */
const enregistrer = async (): Promise<void> => {
  if (envoi.value || !valide.value) return
  envoi.value = true
  erreur.value = ''
  const champs = { lot: lot.value === '' ? null : lot.value, prevue: prevue.value === '' ? null : prevue.value, reelle: reelle.value === '' ? null : reelle.value, commentaire: commentaire.value }
  try {
    let id = props.release?.id ?? ''
    if (props.release === null) id = idDeLaDerniere(await api.ajouterRelease({ initiative: props.initiative, version: version.value.trim(), ...champs }))
    else {
      const avant = props.release
      const modifies = {
        ...(version.value.trim() === avant.version ? {} : { version: version.value.trim() }),
        ...(champs.lot === avant.lot ? {} : { lot: champs.lot }),
        ...(champs.prevue === avant.prevue ? {} : { prevue: champs.prevue }),
        ...(champs.reelle === avant.reelle ? {} : { reelle: champs.reelle }),
        ...(champs.commentaire === avant.commentaire ? {} : { commentaire: champs.commentaire }),
      }
      if (Object.keys(modifies).length > 0) await api.modifierRelease({ release: id, ...modifies })
    }
    if (props.inscrire && !seanceFigee.value && seance.value !== (props.release?.seance ?? '')) {
      if (props.release?.decidable === true) await api.retirerInscription({ release: id })
      if (seance.value !== '') await api.inscrireRelease({ release: id, seance: seance.value })
    }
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
          min="1900-01-01"
          max="9999-12-31"
        ></label>
        <label>{{ t('mep.dialogue.reelle') }}<input
          v-model="reelle"
          type="date"
          min="1900-01-01"
          max="9999-12-31"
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
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('mep.dialogue.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="!valide || envoi"
      >
        {{ t(modification ? 'mep.dialogue.enregistrer' : 'mep.dialogue.ajouter') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.9rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
input, select, textarea { min-width: 0; padding: 0.45rem 0.65rem; font: inherit; font-weight: 400; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
select:disabled, input:disabled { background: var(--surface-douce); cursor: default; }
fieldset { display: grid; gap: 0.6rem; margin: 0; padding: 0.75rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
@media (max-width: 56.25rem) { fieldset { grid-template-columns: minmax(0, 1fr); } }
legend { padding: 0 0.3rem; font-weight: 600; font-size: 0.8125rem; color: var(--texte-secondaire); }
.champs { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
.alerte { color: var(--texte-ecart); margin: 0; font-size: 0.85rem; }
.aide { color: var(--texte-secondaire); margin: 0; font-size: 0.85rem; }
</style>
