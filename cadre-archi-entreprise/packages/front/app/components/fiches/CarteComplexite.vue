<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import Carte from '~/components/socle/Carte.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import ChoixNiveau from '~/components/notation/ChoixNiveau.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { nomAffiche } from '~/utils/personnes'
import type { ValidationApi } from '~/utils/validation'

/**
 * Complexité de l'initiative, champ de « Qualification et valeur » (porte B explicite, 15 déc.) : l'assistant la propose à la création, jamais obligatoire. Le serveur
 * dit le niveau validé, le niveau proposé et les niveaux permis ; la porte B lit ce champ (ligne « Complexité » du recueil).
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApiObjets()
const { erreur, dire } = useEnvoi()
const donnees = ref<ValidationApi | undefined>(undefined)
const choix = ref('')
const justification = ref('')
const indisponible = ref(false)
const occupe = ref(false)

const charger = async (): Promise<void> => {
  try {
    donnees.value = await api.lireValidation({ id: props.id })
    choix.value = donnees.value.complexite.valeur ?? donnees.value.complexite.proposee ?? ''
  } catch (e) {
    dire(e)
  }
}
onMounted(charger)
watch(() => props.id, charger)

const libelle = (c: string): string => (te(`validation.complexite.niveau.${c}`) ? t(`validation.complexite.niveau.${c}`) : c)
const options = computed(() => (donnees.value?.complexite.choix ?? []).map((c) => ({ valeur: c, titre: libelle(c) })))
const modifiable = computed(() => donnees.value?.modifiable === true)
const valide = computed(() => donnees.value?.complexite.valeur ?? null)
const enCours = async (appel: () => Promise<unknown>): Promise<unknown> => {
  if (occupe.value) return undefined
  occupe.value = true
  erreur.value = ''
  try { const r = await appel(); await charger(); emit('change'); return r } catch (e) { dire(e); return undefined } finally { occupe.value = false }
}
const proposer = async (): Promise<void> => {
  indisponible.value = false
  justification.value = ''
  const r = (await enCours(() => api.proposerComplexite({ id: props.id }))) as { mode?: string; propose?: string | null; justification?: string | null } | undefined
  if (r === undefined) return
  indisponible.value = r.mode === 'indisponible'
  justification.value = r.justification ?? ''
  if (r.propose) choix.value = r.propose
}
const valider = (): Promise<unknown> => (choix.value === '' ? Promise.resolve(undefined) : enCours(() => api.validerComplexite({ id: props.id, complexite: choix.value })))
</script>

<template>
  <Carte
    v-if="donnees"
    id="complexite"
    :titre="t('validation.complexite.titre')"
    data-testid="carte-complexite"
  >
    <MessageErreur :message="erreur" />
    <p class="meta">
      {{ t('recueil.complexite.aide') }}
    </p>
    <p
      v-if="valide"
      class="statut"
    >
      {{ t('validation.complexite.valeur', { valeur: libelle(valide) }) }}<template v-if="donnees.complexite.validePar">
        · {{ t('validation.complexite.validee_par', { personne: nomAffiche(donnees.noms, donnees.complexite.validePar) }) }}
      </template>
    </p>
    <p
      v-else-if="donnees.complexite.proposee"
      class="statut"
    >
      {{ t('validation.complexite.proposee', { valeur: libelle(donnees.complexite.proposee) }) }}
    </p>
    <p
      v-else
      class="statut"
    >
      {{ t('validation.complexite.non_renseignee') }}
    </p>
    <p
      v-if="justification"
      class="meta"
    >
      {{ t('validation.complexite.justification', { texte: justification }) }}
    </p>
    <p
      v-if="indisponible"
      class="meta"
    >
      {{ t('validation.complexite.indisponible') }}
    </p>
    <template v-if="modifiable">
      <ChoixNiveau
        v-model="choix"
        :options="options"
        :etiquette="t('validation.complexite.choisir')"
        :modifiable="!occupe"
      />
      <div class="gestes">
        <button
          type="button"
          class="bouton"
          :disabled="occupe"
          @click="proposer"
        >
          {{ t('validation.complexite.proposer') }}
        </button>
        <button
          type="button"
          class="bouton principal"
          :disabled="occupe || choix === '' || choix === valide"
          @click="valider"
        >
          {{ t('validation.complexite.valider') }}
        </button>
      </div>
    </template>
  </Carte>
</template>

<style scoped>
.meta { margin: 0 0 0.5rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.statut { margin: 0 0 0.6rem; font-weight: 600; }
.gestes { display: flex; gap: 0.6rem; margin-top: 0.75rem; justify-content: flex-end; }
</style>
