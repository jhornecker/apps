<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRapprochement } from '~/api/rapprochement'
import type { IdeeProche, SortieFusionIdees, SortieRapprochementIdee } from '~/api/rapprochement.types'
import DialogueComparerIdees from '~/components/idees/DialogueComparerIdees.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import { nomPersonne, type FicheIdee } from '~/utils/ideation'

/**
 * Sur la fiche d'une idée : le rapprochement lu au serveur (`GET ideas/{id}/similar`). Le bandeau « idée proche détectée » et la liste des idées proches ne s'affichent que si le serveur
 * annonce `gestes.decider` ; les idées liées et celles fusionnées dedans viennent aussi du serveur. Après une décision, le rapprochement est relu et la fiche est rechargée par l'appelant.
 */
const props = defineProps<{ fiche: FicheIdee }>()
const emit = defineEmits<{ decide: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiRapprochement()
const { erreur, executer } = useEnvoi()
const donnees = ref<SortieRapprochementIdee | null>(null)
const comparee = ref<IdeeProche | null>(null)
const resultat = ref<SortieFusionIdees | null>(null)
const charger = async (): Promise<void> => {
  await executer(async () => { donnees.value = await api.rapprochementIdee({ id: props.fiche.idee.id }) })
}
onMounted(charger)
watch(() => props.fiche.idee.id, charger)
const proches = computed(() => donnees.value?.proches ?? [])
const peutDecider = computed(() => donnees.value?.gestes.decider === true)
const premiere = computed(() => proches.value[0])
const liees = computed(() => donnees.value?.liees ?? [])
const fusionnees = computed(() => donnees.value?.fusionnees ?? [])
const moi = computed(() => ({ id: props.fiche.idee.id, titre: props.fiche.idee.titre, statut: props.fiche.idee.statut, votes: props.fiche.idee.votes, demandeur: props.fiche.idee.demandeur }))
/** Les personnes que le serveur cite dans le rapprochement, complétées par celles de la fiche (déposant, commentateurs). */
const personnes = computed(() => ({ ...props.fiche.personnes, ...(donnees.value?.personnes ?? {}) }))
const nomPar = (id: string): string => nomPersonne(personnes.value, id)
const LIEN = '🔗'
const FUSION = '⊕'
const decide = async (_type: string, fusion?: SortieFusionIdees): Promise<void> => {
  comparee.value = null
  resultat.value = fusion ?? null
  await charger()
  emit('decide')
}
</script>

<template>
  <div class="proches">
    <MessageErreur :message="erreur" />
    <div
      v-if="peutDecider && premiere"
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
      v-if="peutDecider && proches.length > 0"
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
          <span class="note">{{ t('rapprochement.idee.lien_pose', { par: nomPar(i.par), date: date(i.le, 'long') }) }}</span>
        </li>
        <li
          v-for="i in fusionnees"
          :key="i.id"
        >
          <span>{{ FUSION }} <IdLink
            :id="i.id"
            :titre="i.titre"
            en-ligne
          /></span>
          <span class="note">{{ t('rapprochement.idee.fusionnee_le', { date: date(i.le, 'long') }) }}</span>
        </li>
      </ul>
    </Carte>
    <p
      v-if="resultat"
      class="encart"
      role="status"
    >
      {{ t('rapprochement.fusion.fait', { id: resultat.gardee, votes: resultat.votes }) }}
    </p>
    <p
      v-if="peutDecider"
      class="encart"
    >
      {{ t('rapprochement.idee.qui_traite') }}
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
      :peut-fusionner="donnees?.gestes.fusionner === true"
      @ferme="comparee = null"
      @decide="decide"
    />
  </div>
</template>

<style scoped>
.proches { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .proches { grid-template-columns: minmax(0, 1fr); } }
.bandeau { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; padding: 0.75rem 1rem; background: var(--surface-douce); border: 1px solid var(--statut-attente); border-radius: var(--rayon); }
.signe { font-size: 1.4rem; }
.texte { display: grid; flex: 1; font-size: 0.9rem; }
@media (max-width: 56.25rem) { .texte { grid-template-columns: minmax(0, 1fr); } }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { ul { grid-template-columns: minmax(0, 1fr); } }
li { display: flex; align-items: center; gap: 0.8rem; padding: 0.5rem 0; border-bottom: 1px solid var(--bordure); }
li:last-child { border-bottom: 0; }
.qui { display: grid; flex: 1; }
@media (max-width: 56.25rem) { .qui { grid-template-columns: minmax(0, 1fr); } }
.note { color: var(--texte-secondaire); font-size: 0.82rem; }
.encart { margin: 0; padding: 0.5rem 0.7rem; border: 1px dashed var(--bordure-controle); border-radius: var(--rayon-petit); font-size: 0.82rem; color: var(--texte-secondaire); }
</style>
