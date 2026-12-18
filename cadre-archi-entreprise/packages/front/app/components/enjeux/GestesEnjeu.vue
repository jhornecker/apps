<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiEnjeux, type ChoixOperationnels } from '~/api/enjeux'
import type { ApercuDepreciationEnjeuApi } from '~/api/enjeux.types'
import { useEnvoi } from '~/composables/useEnvoi'
import DialogueRaison from '~/components/notation/DialogueRaison.vue'

/**
 * Gestes de dépréciation d'un enjeu (UX-E42) : « Déprécier » (motif obligatoire ; pour un stratégique qui a des opérationnels actifs, choix
 * « les déprécier aussi » ou « les rattacher à un autre stratégique »), « Rétablir », et « Supprimer » pour un enjeu rattaché à rien.
 * `gestes` : ceux que le serveur permet (fiche) ; absent, ils se lisent sur l'aperçu servi, `peut` disant si l'utilisateur gère les enjeux.
 * Présentation seulement : le serveur revalide tout (droits, motif, arbre, liens).
 */
const props = defineProps<{
  id: string
  titre: string
  gestes?: { deprecier: boolean; retablir: boolean; supprimer: boolean } | null
  peut?: boolean
  empreinte?: string | null
}>()
const emit = defineEmits<{ change: [message: string]; supprime: [] }>()
const { t } = useI18n()
const api = useApiEnjeux()
const { envoi, erreur, executer } = useEnvoi()
const apercu = ref<ApercuDepreciationEnjeuApi | undefined>(undefined)
const fenetre = ref<'deprecier' | 'supprimer' | undefined>(undefined)
const motif = ref('')
const mode = ref<'deprecier' | 'rattacher'>('deprecier')
const vers = ref('')

const lireApercu = async (): Promise<void> => {
  try { apercu.value = await api.lireApercuDepreciation({ id: props.id }) } catch { apercu.value = undefined }
}
onMounted(() => { if (props.gestes === undefined && props.peut === true) void lireApercu() })
const permis = computed(() => {
  if (props.gestes !== undefined) return props.gestes ?? { deprecier: false, retablir: false, supprimer: false }
  const a = apercu.value
  if (props.peut !== true || a === undefined) return { deprecier: false, retablir: false, supprimer: false }
  return { deprecier: !a.deprecie, retablir: a.deprecie, supprimer: a.supprimable }
})
/** Opérationnels actifs d'un stratégique : le serveur exige un choix pour eux. */
const operationnels = computed(() => apercu.value?.operationnels ?? [])
const choixRequis = computed(() => apercu.value?.niveau === 'strategique' && operationnels.value.length > 0)
const pret = computed(() => motif.value.trim() !== '' && (!choixRequis.value || mode.value === 'deprecier' || vers.value !== ''))
const empreinte = computed(() => (props.empreinte === null || props.empreinte === undefined ? {} : { empreinte: props.empreinte }))

const ouvrirDeprecier = async (): Promise<void> => {
  motif.value = ''
  mode.value = 'deprecier'
  vers.value = ''
  erreur.value = ''
  await lireApercu()
  fenetre.value = 'deprecier'
}
const deprecier = async (): Promise<void> => {
  if (!pret.value) return
  const choix: ChoixOperationnels | undefined = !choixRequis.value ? undefined : mode.value === 'deprecier' ? { mode: 'deprecier' } : { mode: 'rattacher', vers: vers.value }
  const ok = await executer(() => api.deprecierEnjeu({ id: props.id, motif: motif.value.trim(), ...empreinte.value, ...(choix === undefined ? {} : { operationnels: choix }) }))
  if (!ok) return
  fenetre.value = undefined
  emit('change', t('enjeux.depreciation.message_deprecie', { titre: props.titre }))
}
const retablir = async (): Promise<void> => {
  const ok = await executer(() => api.retablirEnjeu({ id: props.id }))
  if (ok) emit('change', t('enjeux.depreciation.message_retabli', { titre: props.titre }))
}
const supprimer = async (raison: string): Promise<void> => {
  const ok = await executer(() => api.supprimerEnjeu({ id: props.id, motif: raison }))
  if (!ok) return
  fenetre.value = undefined
  emit('supprime')
}
</script>

<template>
  <span
    v-if="permis.deprecier || permis.retablir || permis.supprimer"
    class="gestes-enjeu"
    role="group"
    :aria-label="t('enjeux.depreciation.gestes')"
    data-testid="gestes-enjeu"
  >
    <button
      v-if="permis.deprecier"
      type="button"
      class="bouton"
      data-testid="deprecier-enjeu"
      @click="ouvrirDeprecier"
    >
      {{ t('enjeux.depreciation.deprecier') }}
    </button>
    <button
      v-if="permis.retablir"
      type="button"
      class="bouton"
      data-testid="retablir-enjeu"
      :disabled="envoi"
      @click="retablir"
    >
      {{ t('enjeux.depreciation.retablir') }}
    </button>
    <button
      v-if="permis.supprimer"
      type="button"
      class="supprimer"
      data-testid="supprimer-enjeu"
      :title="t('enjeux.depreciation.supprimer_aide')"
      @click="erreur = ''; fenetre = 'supprimer'"
    >
      {{ t('enjeux.depreciation.supprimer') }}
    </button>
    <MessageErreur
      v-if="fenetre === undefined"
      :message="erreur"
    />
    <Dialogue
      v-if="fenetre === 'deprecier'"
      :titre="t('enjeux.depreciation.titre', { titre })"
      soumettre
      @ferme="fenetre = undefined"
      @soumet="deprecier"
    >
      <p class="aide">{{ t('enjeux.depreciation.aide') }}</p>
      <p
        v-if="(apercu?.liesActifs.length ?? 0) > 0"
        class="aide"
        data-testid="lies-actifs"
      >
        {{ t('enjeux.depreciation.lies', { n: apercu?.liesActifs.length ?? 0 }, apercu?.liesActifs.length ?? 0) }}
      </p>
      <fieldset
        v-if="choixRequis"
        class="choix"
      >
        <legend>{{ t('enjeux.depreciation.operationnels', { n: operationnels.length }, operationnels.length) }}</legend>
        <ul class="ops">
          <li
            v-for="o in operationnels"
            :key="o.id"
          >
            <IdLink
              :id="o.id"
              :titre="o.titre"
              en-ligne
            />
          </li>
        </ul>
        <label class="radio">
          <input
            v-model="mode"
            type="radio"
            value="deprecier"
            name="mode-operationnels"
          >
          {{ t('enjeux.depreciation.deprecier_aussi') }}
        </label>
        <label class="radio">
          <input
            v-model="mode"
            type="radio"
            value="rattacher"
            name="mode-operationnels"
            :disabled="(apercu?.strategiquesCibles.length ?? 0) === 0"
          >
          {{ t('enjeux.depreciation.rattacher_a') }}
        </label>
        <select
          v-if="mode === 'rattacher'"
          v-model="vers"
          :aria-label="t('enjeux.depreciation.rattacher_a')"
          required
        >
          <option
            value=""
            disabled
          >
            {{ t('enjeux.depreciation.choisir') }}
          </option>
          <option
            v-for="s in apercu?.strategiquesCibles ?? []"
            :key="s.id"
            :value="s.id"
          >
            {{ s.code === null ? s.titre : `${s.code} · ${s.titre}` }}
          </option>
        </select>
      </fieldset>
      <label class="motif">
        {{ t('enjeux.depreciation.motif') }}
        <textarea
          v-model="motif"
          maxlength="500"
          required
        />
      </label>
      <MessageErreur :message="erreur" />
      <template #pied>
        <button
          type="button"
          class="bouton"
          @click="fenetre = undefined"
        >
          {{ t('enjeux.depreciation.annuler') }}
        </button>
        <button
          type="submit"
          class="bouton principal"
          :disabled="envoi || !pret"
        >
          {{ t('enjeux.depreciation.valider') }}
        </button>
      </template>
    </Dialogue>
    <DialogueRaison
      v-if="fenetre === 'supprimer'"
      :titre="t('enjeux.depreciation.supprimer_titre', { titre })"
      :libelle="t('enjeux.depreciation.supprimer_motif')"
      @ferme="fenetre = undefined"
      @valide="supprimer"
    />
  </span>
</template>

<style scoped>
.gestes-enjeu { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.aide { margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.88rem; }
.choix { border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.6rem 0.8rem; margin: 0 0 0.8rem; display: grid; gap: 0.45rem; }
.choix legend { font-weight: 600; font-size: 0.88rem; padding: 0 0.3rem; }
.ops { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.25rem; font-size: 0.88rem; }
.radio { display: flex; align-items: center; gap: 0.45rem; font-size: 0.9rem; }
.motif { display: grid; gap: 0.35rem; font-weight: 600; }
.motif textarea { font: inherit; font-weight: 400; min-height: 4.5rem; resize: vertical; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
select { font: inherit; padding: 0.4rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.supprimer {
  font: inherit; font-size: 0.8125rem; padding: 0.1rem 0.6rem; border: 1px solid var(--statut-ecart); border-radius: var(--rayon-petit);
  background: var(--surface); color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); cursor: pointer; white-space: nowrap;
}
.supprimer:hover { background: color-mix(in srgb, var(--statut-ecart) 14%, var(--surface)); }
.supprimer:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
</style>
