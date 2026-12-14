<script setup lang="ts">
import { useApiIdees } from '~/api/idees'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import IdeesProchesDepot from '~/components/idees/IdeesProchesDepot.vue'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { base64 } from '~/utils/base64'
import type { EnjeuIdee } from '~/utils/ideation'

/** Dépôt d'une idée : titre, description, enjeux visés, gain estimé, visuel. Le serveur contrôle bornes, enjeux et nombre de dépôts du jour. */
const emit = defineEmits<{ ferme: []; depose: [id: string] }>()
const { t } = useI18n()
const api = useApiIdees()
const { envoi, erreur, executer, dire } = useEnvoi()
const titre = ref('')
const corps = ref('')
const enjeux = ref<string[]>([])
const gainTexte = ref('')
const gainMontant = ref('')
const visuel = ref<File | null>(null)
const refus = ref('')
const disponibles = ref<EnjeuIdee[]>([])
onMounted(async () => {
  try {
    disponibles.value = await api.lireEnjeuxIdees()
  } catch (e) {
    dire(e)
  }
})
const pret = computed(() => titre.value.trim().length >= 3)
const choisir = (fichiers: File[]): void => {
  refus.value = ''
  visuel.value = fichiers[0] ?? null
}
const montant = (): number | null => (gainMontant.value.trim() === '' ? null : Number(gainMontant.value.trim().replace(',', '.')))
const deposer = async (): Promise<void> => {
  let resultat: { id: string } | undefined
  const gain = gainTexte.value.trim() === '' ? null : gainTexte.value.trim()
  const ok = await executer(async () => {
    const f = visuel.value
    const contenu = f === null ? undefined : { nom: f.name, contenuBase64: base64(new Uint8Array(await f.arrayBuffer())) }
    resultat = await api.deposerIdee({
      titre: titre.value.trim(), corps: corps.value, enjeux: enjeux.value,
      ...(gain === null && montant() === null ? {} : { gains: { texte: gain, montantAnnuel: montant() } }),
      ...(contenu === undefined ? {} : { visuel: contenu }),
    })
  })
  if (ok && resultat !== undefined) emit('depose', resultat.id)
}
</script>

<template>
  <Dialogue
    :titre="t('ideation.depot.titre')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="deposer"
  >
    <div class="champs">
      <label>{{ t('ideation.depot.titre_idee') }}
        <input
          v-model="titre"
          maxlength="200"
          required
        >
      </label>
      <label>{{ t('ideation.depot.description') }}
        <textarea
          v-model="corps"
          rows="5"
          maxlength="5000"
        />
      </label>
      <IdeesProchesDepot
        :titre="titre"
        :enjeux="enjeux"
      />
      <fieldset v-if="disponibles.length > 0">
        <legend>{{ t('ideation.depot.enjeux') }}</legend>
        <label
          v-for="e in disponibles"
          :key="e.id"
          class="case"
        >
          <input
            v-model="enjeux"
            type="checkbox"
            :value="e.id"
            :disabled="!enjeux.includes(e.id) && enjeux.length >= 5"
          >{{ e.id }} · {{ e.titre }}
        </label>
      </fieldset>
      <div class="deux">
        <label>{{ t('ideation.depot.gains_texte') }}
          <input
            v-model="gainTexte"
            maxlength="300"
          >
        </label>
        <label>{{ t('ideation.depot.gains_montant') }}
          <input
            v-model="gainMontant"
            inputmode="numeric"
          >
        </label>
      </div>
      <div>
        <p class="etiquette">
          {{ t('ideation.depot.visuel') }}
        </p>
        <ZoneDepot
          :acceptees="['png', 'jpg']"
          :occupe="envoi"
          @fichiers="choisir"
          @refus="(noms) => (refus = t('ideation.depot.visuel_refuse', { noms: noms.join(', ') }))"
        />
        <p
          v-if="visuel"
          class="note"
        >
          {{ t('ideation.depot.visuel_choisi', { nom: visuel.name }) }}
        </p>
        <p
          v-if="refus"
          class="note"
          role="alert"
        >
          {{ refus }}
        </p>
      </div>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('ideation.depot.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || !pret"
      >
        {{ t('ideation.depot.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champs { display: grid; gap: 1rem; }
.deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.88rem; }
label.case { display: flex; align-items: center; gap: 0.5rem; font-weight: 400; }
fieldset { display: grid; gap: 0.3rem; margin: 0; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); max-height: 11rem; overflow: auto; }
legend { font-weight: 600; font-size: 0.88rem; padding: 0 0.3rem; }
input:not([type='checkbox']), textarea { font: inherit; font-weight: 400; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.etiquette { margin: 0 0 0.3rem; font-weight: 600; font-size: 0.88rem; }
.note { margin: 0.3rem 0 0; color: var(--texte-secondaire); font-size: 0.8rem; }
</style>
