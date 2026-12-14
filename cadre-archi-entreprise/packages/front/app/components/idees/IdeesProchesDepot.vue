<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiIdees } from '~/api/idees'
import TexteSurligne from '~/components/idees/TexteSurligne.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { nomPersonne, type PersonnesIdees } from '~/utils/ideation'
import { idesProches, type IdeePossible } from '~/utils/rapprochement-simule'

/**
 * Panneau du dépôt d'une idée : « Votre idée est proche de… ». Seules les idées encore à l'étude sont proposées (une idée écartée ou archivée ne l'est jamais).
 * La proximité est SIMULÉE (utils/rapprochement-simule.ts). « +1 C'est la même » ajoute un vrai soutien ; « Non, mon idée est différente » lève le blocage du dépôt.
 */
const props = defineProps<{ titre: string; enjeux: readonly string[] }>()
const emit = defineEmits<{ change: [e: { proches: number; mots: readonly string[] }]; continuer: []; soutenue: [id: string] }>()
const { t } = useI18n()
const api = useApiIdees()
const { envoi, erreur, executer } = useEnvoi()
const autres = ref<IdeePossible[]>([])
const personnes = ref<PersonnesIdees>({})
onMounted(async () => {
  try {
    const liste = await api.lireListeIdees({ requete: 'statut=a_l_etude' })
    autres.value = liste.lignes.map((i) => ({ id: i.id, titre: i.titre, statut: i.statut, votes: i.votes, demandeur: i.demandeur, enjeux: i.enjeux.map((e) => e.id) }))
    personnes.value = liste.personnes
  } catch {
    autres.value = []
  }
})
const proches = computed(() => (props.titre.trim().length < 4 ? [] : idesProches(props.titre, props.enjeux, autres.value, 3)))
watch(proches, (p) => emit('change', { proches: p.length, mots: [...new Set(p.flatMap((i) => i.motsCommuns))] }), { immediate: true })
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
          <strong><TexteSurligne
            :texte="p.titre"
            :mots="p.motsCommuns"
          /></strong>
          <Pill
            :libelle="t(`rapprochement.proximite.${p.proximite}`)"
            :couleur="p.proximite === 'tres' ? 'accent' : 'brouillon'"
          />
        </div>
        <p class="note">
          <IdLink
            :id="p.id"
            en-ligne
          /> · {{ nomPersonne(personnes, p.demandeur) }} · {{ t('rapprochement.idee.soutiens', { n: p.votes }) }}
        </p>
        <p
          v-if="p.proximite === 'tres'"
          class="note"
        >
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
            v-if="p.proximite === 'tres'"
            type="button"
            class="bouton ok petit"
            :disabled="envoi"
            @click="soutenir(p.id)"
          >
            {{ t('rapprochement.depot.soutenir') }}
          </button>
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
    <button
      type="button"
      class="bouton principal continuer"
      @click="emit('continuer')"
    >
      {{ t('rapprochement.depot.continuer') }}
    </button>
  </aside>
  <p class="simule">
    {{ t('rapprochement.simule') }}
  </p>
</template>

<style scoped>
.proches { padding: 0.8rem 1rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon); background: var(--surface-douce); display: grid; gap: 0.5rem; }
h3 { margin: 0; font-size: 1rem; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
li { padding: 0.6rem 0.8rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.ligne { display: flex; justify-content: space-between; gap: 0.6rem; align-items: center; }
.note { margin: 0.2rem 0 0; color: var(--texte-secondaire); font-size: 0.82rem; }
.actions { display: flex; gap: 0.5rem; margin-top: 0.4rem; align-items: center; }
.ok { background: color-mix(in srgb, var(--statut-conforme) 15%, var(--surface)); border-color: var(--statut-conforme); }
.continuer { justify-self: center; }
.simule { margin: 0.6rem 0 0; padding: 0.4rem 0.6rem; border: 1px dashed var(--bordure-controle); border-radius: var(--rayon-petit); font-size: 0.78rem; color: var(--texte-secondaire); }
</style>
