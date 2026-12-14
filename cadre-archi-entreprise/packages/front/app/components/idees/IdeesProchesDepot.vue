<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiIdees } from '~/api/idees'
import { useEnvoi } from '~/composables/useEnvoi'
import { idesProches, type IdeePossible } from '~/utils/rapprochement-simule'
import MessageErreur from '~/components/socle/MessageErreur.vue'

/**
 * Au dépôt d'une idée : « Votre idée est proche de… ». Les idées voisines viennent de la vraie liste ; la proximité est SIMULÉE (utils/rapprochement-simule.ts).
 * « +1 C'est la même » ajoute un vrai soutien (commande existante) à l'idée proche encore à l'étude ; rien d'autre n'est créé.
 */
const props = defineProps<{ titre: string; enjeux: readonly string[] }>()
const emit = defineEmits<{ soutenue: [id: string] }>()
const { t } = useI18n()
const api = useApiIdees()
const { envoi, erreur, executer } = useEnvoi()
const autres = ref<IdeePossible[]>([])
onMounted(async () => {
  try {
    const listes = await Promise.all((['a_l_etude', 'ecartee'] as const).map((statut) => api.lireListeIdees({ requete: `statut=${statut}` })))
    autres.value = listes.flatMap((l) => l.lignes.map((i) => ({ id: i.id, titre: i.titre, statut: i.statut, votes: i.votes, demandeur: i.demandeur, enjeux: i.enjeux.map((e) => e.id) })))
  } catch {
    autres.value = []
  }
})
const proches = computed(() => (props.titre.trim().length < 4 ? [] : idesProches(props.titre, props.enjeux, autres.value, 2)))
const soutenue = ref('')
const soutenir = async (id: string): Promise<void> => {
  if (await executer(() => api.soutenirIdee({ id }))) {
    soutenue.value = id
    emit('soutenue', id)
  }
}
</script>

<template>
  <aside
    v-if="proches.length > 0"
    class="proches"
    :aria-label="t('rapprochement.depot.titre')"
  >
    <h3>{{ t('rapprochement.depot.titre') }}</h3>
    <p class="note">
      {{ t('rapprochement.depot.intro') }}
    </p>
    <ul>
      <li
        v-for="p in proches"
        :key="p.id"
      >
        <div class="ligne">
          <strong>{{ p.titre }}</strong>
          <Pill
            :libelle="t(`rapprochement.proximite.${p.proximite}`)"
            :couleur="p.proximite === 'tres' ? 'attente' : 'brouillon'"
          />
        </div>
        <p class="note">
          <IdLink
            :id="p.id"
            en-ligne
          /> · {{ t('rapprochement.idee.soutiens', { n: p.votes }) }}
        </p>
        <p class="note">
          {{ t('rapprochement.depot.communs', { mots: p.motsCommuns.join(', ') }) }}<template v-if="p.enjeuxCommuns.length > 0">
            · {{ t('rapprochement.depot.meme_enjeu') }}
          </template>
        </p>
        <p
          v-if="soutenue === p.id"
          class="note"
          role="status"
        >
          {{ t('rapprochement.depot.soutenue', { id: p.id }) }}
        </p>
        <div
          v-else
          class="actions"
        >
          <button
            v-if="p.statut === 'a_l_etude'"
            type="button"
            class="bouton principal petit"
            :disabled="envoi"
            @click="soutenir(p.id)"
          >
            {{ t('rapprochement.depot.soutenir') }}
          </button>
          <span
            v-else
            class="note"
          >{{ t('rapprochement.depot.statut_ecartee') }}</span>
          <NuxtLink
            :to="`/idees/${p.id}`"
            target="_blank"
            class="bouton petit"
          >
            {{ t('rapprochement.depot.voir') }}
          </NuxtLink>
        </div>
      </li>
    </ul>
    <MessageErreur :message="erreur" />
    <p class="simule">
      {{ t('rapprochement.simule') }}
    </p>
  </aside>
</template>

<style scoped>
.proches { padding: 0.8rem 1rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon); background: var(--surface-douce); display: grid; gap: 0.5rem; }
h3 { margin: 0; font-size: 1rem; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
li { padding: 0.6rem 0.8rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.ligne { display: flex; justify-content: space-between; gap: 0.6rem; align-items: center; }
.note { margin: 0.2rem 0 0; color: var(--texte-secondaire); font-size: 0.82rem; }
.actions { display: flex; gap: 0.5rem; margin-top: 0.4rem; align-items: center; }
.simule { margin: 0; padding: 0.4rem 0.6rem; border: 1px dashed var(--bordure-controle); border-radius: var(--rayon-petit); font-size: 0.78rem; color: var(--texte-secondaire); }
</style>
