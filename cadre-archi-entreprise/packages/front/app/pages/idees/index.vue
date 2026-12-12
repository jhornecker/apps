<script setup lang="ts">
import { useApiIdees } from '~/api/idees'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SortieListeIdees } from '~/utils/ideation'
import DialogueDeposerIdee from '~/components/idees/DialogueDeposerIdee.vue'
import ListeIdees from '~/components/idees/ListeIdees.vue'
import MatcherIdees from '~/components/idees/MatcherIdees.vue'
import MesMatchsIdees from '~/components/idees/MesMatchsIdees.vue'

/** Écran Idées (UX-E17) : Matcher, Mes matchs, Toutes les idées. La vue courante vit dans l'URL (`?vue=`). Ouvert à toute personne connectée, même sans rôle. */
const { t } = useI18n()
const api = useApiIdees()
const route = useRoute()
const router = useRouter()
definirEcran({ titre: t('ideation.titre') })
const VUES = ['matcher', 'mes_matchs', 'toutes'] as const
const vue = ref<string>(VUES.find((v) => v === route.query['vue']) ?? 'toutes')
watch(vue, (v) => { void router.replace({ query: { vue: v } }) })
const resume = ref<SortieListeIdees | null>(null)
const depot = ref(false)
const cle = ref(0)
const rafraichir = async (): Promise<void> => {
  try {
    resume.value = await api.lireListeIdees({ requete: 'statut=a_l_etude' })
  } catch {
    resume.value = null
  }
}
onMounted(rafraichir)
const total = computed(() => (resume.value === null ? undefined : resume.value.compteurs.a_l_etude + resume.value.compteurs.incorporee + resume.value.compteurs.ecartee))
const onglets = computed(() => [
  { cle: 'matcher', libelle: t('ideation.onglets.matcher') },
  { cle: 'mes_matchs', libelle: t('ideation.onglets.mes_matchs'), ...(resume.value === null ? {} : { compteur: resume.value.matchs }) },
  { cle: 'toutes', libelle: t('ideation.onglets.toutes'), ...(total.value === undefined ? {} : { compteur: total.value }) },
])
const depose = async (id: string): Promise<void> => {
  depot.value = false
  await router.push(`/idees/${id}`)
}
</script>

<template>
  <div class="idees">
    <div class="entete">
      <button
        v-if="resume === null || resume.peutDeposer"
        type="button"
        class="bouton principal"
        @click="depot = true"
      >
        {{ t('ideation.deposer') }}
      </button>
    </div>
    <Onglets
      v-model="vue"
      :onglets="onglets"
      :etiquette="t('ideation.onglets.etiquette')"
    >
      <MatcherIdees
        v-if="vue === 'matcher'"
        :key="`m${cle}`"
        @change="rafraichir"
      />
      <MesMatchsIdees
        v-else-if="vue === 'mes_matchs'"
        :key="`n${cle}`"
        @change="rafraichir"
      />
      <ListeIdees
        v-else
        :key="`l${cle}`"
        @change="rafraichir"
      />
    </Onglets>
    <DialogueDeposerIdee
      v-if="depot"
      @ferme="depot = false"
      @depose="depose"
    />
  </div>
</template>

<style scoped>
.idees { display: grid; gap: 1rem; }
.entete { display: flex; justify-content: flex-end; }
</style>
