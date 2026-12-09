<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { GroupeEquipesApi } from '~/utils/equipes'

/**
 * Rattache un ancien texte libre d'équipe (saisi à la main sur des lots) à une équipe déclarée et active : le serveur réécrit tous les lots qui portent ce
 * texte (commande `rattacherEquipe`) et dit combien. Les équipes proposées viennent du registre ; le serveur valide et fait foi.
 */
const props = defineProps<{ texte: string; groupes: readonly GroupeEquipesApi[] }>()
const emit = defineEmits<{ fait: [resultat: { texte: string; lots: number }]; ferme: [] }>()
const { t } = useI18n()
const api = useApi()
const equipe = ref('')
const { envoi, erreur, executer } = useEnvoi()
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)
const groupes = computed(() => props.groupes.map((g) => ({ ...g, equipes: g.equipes.filter((e) => e.active) })).filter((g) => g.equipes.length > 0))

const valider = async (): Promise<void> => {
  if (envoi.value) return
  erreur.value = ''
  if (equipe.value === '') {
    erreur.value = t('edition.erreur.requis')
    return
  }
  const fait = await executer(async () => {
    const r = await api.ecrire<{ lots: number }>('commandes/rattacherEquipe', 'POST', { texte: props.texte, equipe: equipe.value })
    emit('fait', { texte: props.texte, lots: r.lots })
  })
  if (fait) dialogue.value?.fermer()
}
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="t('equipes.non_reconnues.rattacher_texte', { texte })"
    variante="simple"
    soumettre
    @ferme="emit('ferme')"
    @soumet="valider"
  >
    <div class="champ">
      <label for="rattache-equipe">{{ t('equipes.non_reconnues.choix') }}</label>
      <select
        id="rattache-equipe"
        v-model="equipe"
      >
        <option value="">
          {{ t('equipes.non_reconnues.choisir') }}
        </option>
        <optgroup
          v-for="g in groupes"
          :key="g.portefeuille ?? '_'"
          :label="g.libelle ?? t('equipes.transverses')"
        >
          <option
            v-for="e in g.equipes"
            :key="e.code"
            :value="e.code"
          >
            {{ e.libelle }}
          </option>
        </optgroup>
      </select>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="dialogue?.fermer()"
      >
        {{ t('action.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi"
      >
        {{ t('equipes.non_reconnues.confirmer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champ { display: grid; gap: 0.3rem; margin-bottom: 0.9rem; }
label { font-weight: 600; font-size: 0.9rem; }
select { font: inherit; min-width: 0; padding: 0.45rem 0.65rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
