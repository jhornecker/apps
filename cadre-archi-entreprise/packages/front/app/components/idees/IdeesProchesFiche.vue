<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiIdees } from '~/api/idees'
import DialogueComparerIdees from '~/components/idees/DialogueComparerIdees.vue'
import { useRapprochement } from '~/composables/useRapprochement'
import type { PersonnesIdees } from '~/utils/ideation'
import { cleCouple, idesProches, type IdeePossible, type IdeeProche } from '~/utils/rapprochement-simule'

/**
 * Sur la fiche d'une idée (architecte, gouvernance, porteur du portefeuille) : le bandeau « idées proches détectées », la liste et les idées déjà liées.
 * Proximité SIMULÉE sur la vraie liste ; les décisions ne changent que l'écran (useRapprochement).
 */
const props = defineProps<{ idee: { id: string; titre: string; statut: string; votes: number; demandeur: string; enjeux: readonly string[] } }>()
const { t } = useI18n()
const api = useApiIdees()
const { decisions, decider } = useRapprochement()
const autres = ref<IdeePossible[]>([])
const personnes = ref<PersonnesIdees>({})
onMounted(async () => {
  try {
    const listes = await Promise.all((['a_l_etude', 'ecartee'] as const).map((statut) => api.lireListeIdees({ requete: `statut=${statut}` })))
    autres.value = listes.flatMap((l) => l.lignes.filter((i) => i.id !== props.idee.id).map((i) => ({ id: i.id, titre: i.titre, statut: i.statut, votes: i.votes, demandeur: i.demandeur, enjeux: i.enjeux.map((e) => e.id) })))
    personnes.value = Object.assign({}, ...listes.map((l) => l.personnes))
  } catch {
    autres.value = []
  }
})
const LIEN = '🔗'
const FUSION = '⊕'
const cle = (id: string): string => cleCouple(props.idee.id, id)
const proches = computed<IdeeProche[]>(() => idesProches(props.idee.titre, props.idee.enjeux, autres.value, 4).filter((p) => decisions.value[cle(p.id)] === undefined))
const liees = computed(() => autres.value.filter((i) => decisions.value[cle(i.id)]?.type === 'liees'))
const fusionnees = computed(() => autres.value.filter((i) => decisions.value[cle(i.id)]?.type === 'fusion'))
const comparee = ref<IdeeProche | null>(null)
const moi = computed<IdeePossible>(() => ({ ...props.idee }))
const points = (p: IdeeProche): string[] => [
  ...(p.motsCommuns.length > 0 ? [t('rapprochement.depot.communs', { mots: p.motsCommuns.join(', ') })] : []),
  ...(p.enjeuxCommuns.length > 0 ? [t('rapprochement.depot.meme_enjeu')] : []),
]
const decide = (type: 'pas_la_meme' | 'liees' | 'fusion', gardee?: string): void => {
  if (comparee.value === null) return
  decider(cle(comparee.value.id), { type, ...(gardee === undefined ? {} : { gardee }) })
  comparee.value = null
}
</script>

<template>
  <div
    v-if="proches.length > 0 || liees.length > 0 || fusionnees.length > 0"
    class="proches"
  >
    <div
      v-if="proches.length > 0"
      class="bandeau"
      role="status"
    >
      <span class="signe">{{ LIEN }}</span>
      <div class="texte">
        <strong>{{ proches.length === 1 ? t('rapprochement.idee.bandeau_un') : t('rapprochement.idee.bandeau_plusieurs', { n: proches.length }) }}</strong>
        <span>{{ t('rapprochement.idee.bandeau_detail') }}</span>
      </div>
      <button
        type="button"
        class="bouton principal"
        @click="comparee = proches[0] ?? null"
      >
        {{ t('rapprochement.idee.comparer') }}
      </button>
    </div>
    <Carte
      v-if="proches.length > 0"
      :titre="`${t('rapprochement.idee.liste')} (${proches.length})`"
    >
      <ul>
        <li
          v-for="p in proches"
          :key="p.id"
        >
          <div class="qui">
            <strong>{{ p.titre }}</strong>
            <span class="note"><IdLink
              :id="p.id"
              en-ligne
            /> · {{ t('rapprochement.idee.soutiens', { n: p.votes }) }}</span>
          </div>
          <Pill
            :libelle="t(`rapprochement.proximite.${p.proximite}`)"
            :couleur="p.proximite === 'tres' ? 'attente' : 'brouillon'"
          />
          <button
            type="button"
            class="bouton petit"
            @click="comparee = p"
          >
            {{ t('rapprochement.idee.comparer') }}
          </button>
        </li>
      </ul>
    </Carte>
    <Carte
      v-if="liees.length > 0 || fusionnees.length > 0"
      :titre="t('rapprochement.idee.deja_liees')"
    >
      <ul>
        <li
          v-for="i in liees"
          :key="i.id"
        >
          <span>{{ LIEN }} <IdLink
            :id="i.id"
            :titre="i.titre"
            en-ligne
          /></span>
        </li>
        <li
          v-for="i in fusionnees"
          :key="i.id"
        >
          <span>{{ FUSION }} {{ t('rapprochement.idee.fusionnee', { id: i.id }) }}</span>
        </li>
      </ul>
    </Carte>
    <DialogueComparerIdees
      v-if="comparee"
      :a="moi"
      :b="comparee"
      :points="points(comparee)"
      :personnes="personnes"
      @ferme="comparee = null"
      @decide="decide"
    />
  </div>
</template>

<style scoped>
.proches { display: grid; gap: 1rem; }
.bandeau { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; padding: 0.75rem 1rem; background: var(--surface-douce); border: 1px solid var(--statut-attente); border-radius: var(--rayon); }
.signe { font-size: 1.4rem; }
.texte { display: grid; flex: 1; font-size: 0.9rem; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
li { display: flex; align-items: center; gap: 0.8rem; padding: 0.5rem 0; border-bottom: 1px solid var(--bordure); }
li:last-child { border-bottom: 0; }
.qui { display: grid; flex: 1; }
.note { color: var(--texte-secondaire); font-size: 0.82rem; }
</style>
