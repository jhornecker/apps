<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiIdees } from '~/api/idees'
import DialogueComparerIdees from '~/components/idees/DialogueComparerIdees.vue'
import { useFormat } from '~/composables/useFormat'
import { useRapprochement } from '~/composables/useRapprochement'
import type { FicheIdee, PersonnesIdees } from '~/utils/ideation'
import { cleCouple, idesProches, type IdeePossible, type IdeeProche } from '~/utils/rapprochement-simule'

/**
 * Sur la fiche d'une idée à l'étude (architecte, gouvernance, porteur du portefeuille) : bandeau « idée proche détectée » qui nomme l'idée, liste des idées proches,
 * idées déjà liées, et rappel de qui voit et traite. Seules les idées à l'étude sont rapprochées. Proximité SIMULÉE sur la vraie liste ; les décisions ne changent que l'écran.
 */
const props = defineProps<{ fiche: FicheIdee }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiIdees()
const { decisions, decider } = useRapprochement()
const autres = ref<IdeePossible[]>([])
const personnes = ref<PersonnesIdees>({})
const moi = computed<IdeePossible>(() => ({ id: props.fiche.idee.id, titre: props.fiche.idee.titre, statut: props.fiche.idee.statut, votes: props.fiche.idee.votes, demandeur: props.fiche.idee.demandeur, enjeux: props.fiche.idee.enjeux.map((e) => e.id) }))
onMounted(async () => {
  try {
    const liste = await api.lireListeIdees({ requete: 'statut=a_l_etude' })
    autres.value = liste.lignes.filter((i) => i.id !== moi.value.id).map((i) => ({ id: i.id, titre: i.titre, statut: i.statut, votes: i.votes, demandeur: i.demandeur, enjeux: i.enjeux.map((e) => e.id) }))
    personnes.value = liste.personnes
  } catch {
    autres.value = []
  }
})
const cle = (id: string): string => cleCouple(moi.value.id, id)
const proches = computed<IdeeProche[]>(() => idesProches(moi.value.titre, moi.value.enjeux, autres.value, 4).filter((p) => decisions.value[cle(p.id)] === undefined))
const liees = computed(() => autres.value.filter((i) => decisions.value[cle(i.id)]?.type === 'liees'))
const fusionnees = computed(() => autres.value.filter((i) => decisions.value[cle(i.id)]?.type === 'fusion'))
const comparee = ref<IdeeProche | null>(null)
const LIEN = '🔗'
const FUSION = '⊕'
const decide = (type: 'pas_la_meme' | 'liees' | 'fusion', gardee?: string): void => {
  if (comparee.value === null) return
  decider(cle(comparee.value.id), { type, ...(gardee === undefined ? {} : { gardee }) })
  comparee.value = null
}
const premiere = computed(() => proches.value[0])
</script>

<template>
  <div class="proches">
    <div
      v-if="premiere"
      class="bandeau"
      role="status"
    >
      <span class="signe">{{ LIEN }}</span>
      <div class="texte">
        <strong>{{ proches.length === 1 ? t(`rapprochement.idee.bandeau_un_${premiere.proximite}`) : t('rapprochement.idee.bandeau_plusieurs', { n: proches.length }) }}</strong>
        <span v-if="proches.length === 1">{{ t('rapprochement.idee.bandeau_detail', { titre: premiere.titre, id: premiere.id }) }}</span>
        <span v-else>{{ t('rapprochement.idee.bandeau_detail_plusieurs', { liste: proches.map((p) => `« ${p.titre} » (${p.id})`).join(' et ') }) }}</span>
      </div>
      <button
        type="button"
        class="bouton principal"
        @click="comparee = premiere"
      >
        {{ t('rapprochement.idee.comparer_les_deux') }}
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
            :couleur="p.proximite === 'tres' ? 'accent' : 'brouillon'"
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
          <span
            v-if="decisions[cle(i.id)]?.par"
            class="note"
          >{{ t('rapprochement.idee.lien_pose', { par: decisions[cle(i.id)]?.par ?? '', date: date(decisions[cle(i.id)]?.le ?? '', 'long') }) }}</span>
        </li>
        <li
          v-for="i in fusionnees"
          :key="i.id"
        >
          <span>{{ FUSION }} {{ t('rapprochement.idee.fusionnee', { id: i.id }) }}</span>
        </li>
      </ul>
    </Carte>
    <p class="encart">
      {{ t('rapprochement.idee.qui_traite') }} {{ t('rapprochement.simule') }}
    </p>
    <DialogueComparerIdees
      v-if="comparee"
      :a="moi"
      :b="comparee"
      :mots="comparee.motsCommuns"
      :enjeux-communs="comparee.enjeuxCommuns"
      :proximite="comparee.proximite"
      :position="Math.max(0, proches.findIndex((p) => p.id === comparee?.id)) + 1"
      :total="proches.length"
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
.encart { margin: 0; padding: 0.5rem 0.7rem; border: 1px dashed var(--bordure-controle); border-radius: var(--rayon-petit); font-size: 0.82rem; color: var(--texte-secondaire); }
</style>
