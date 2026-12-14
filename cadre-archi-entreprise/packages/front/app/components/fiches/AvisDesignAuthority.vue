<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRevues } from '~/api/revues'
import Carte from '~/components/socle/Carte.vue'
import IdLink from '~/components/socle/IdLink.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { RevueApi } from '~/api/revues.types'

/**
 * Avis de la Design Authority d'une initiative (UX-E20), réutilisable (onglets Architecture et Gouvernance) : une ligne d'état lue sur la validation
 * (« Demandé · DEC-024 · séance du … »), et un lien « Demander un avis ou une revue d'architecture » tant que rien n'est demandé. Le serveur décide
 * des droits (`modifiable`) et de la séance ; ce composant n'affiche que cela.
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { date } = useFormat()
const api = useApiRevues()
const { erreur, executer, envoi: occupe } = useEnvoi({ generique: 'validation.erreur' })
const revue = ref<RevueApi | undefined>(undefined)
const message = ref('')
const charger = async (): Promise<void> => {
  try {
    const v = await api.lireRevues({ id: props.id })
    const portes = v.revues.filter((r) => r.type !== 'intermediaire')
    revue.value = portes.find((r) => r.type === 'b' && r.issue === null) ?? portes.find((r) => r.type === 'b')
  } catch {
    revue.value = undefined
  }
}
onMounted(charger)
watch(() => props.id, () => { void charger() })
const avis = computed(() => revue.value?.avisPrealable ?? null)
const libelleAvis = (code: string): string => (te(`validation.avis.${code}`) ? t(`validation.avis.${code}`) : '')
const etat = computed(() => {
  const a = avis.value
  if (a === null) return undefined
  if (a.etat === 'favorable' || a.etat === 'reserves' || a.etat === 'defavorable') return { libelle: libelleAvis(a.etat === 'reserves' ? 'avec_reserves' : a.etat), id: a.decision ?? undefined, ton: 'rendu' as const }
  if (a.etat === 'demande') return { libelle: t('fiche_archi.avis.demande'), id: a.decision ?? undefined, ton: 'demande' as const }
  return { libelle: t('fiche_archi.avis.non_demande'), id: undefined, ton: 'non' as const }
})
/** Seule une séance à venir (aujourd'hui compris) est affichée : une date passée n'est plus « la prochaine ». */
const aujourdhui = (): string => new Date().toISOString().slice(0, 10)
const seance = computed(() => {
  const s = avis.value?.seance ?? null
  return s !== null && s.date >= aujourdhui() ? s : null
})
const peutDemander = computed(() => revue.value?.gestes.demanderAvis.permis === true && avis.value?.etat === 'a_demander')
const demander = async (): Promise<void> => { await executer(async () => {
  if (revue.value === undefined) return
  await api.demanderAvisArchitecture({ id: props.id, revue: revue.value.id })
  message.value = t('fiche_archi.avis.demande_ok')
  await charger()
  emit('change')
}) }
</script>

<template>
  <Carte
    v-if="etat !== undefined"
    :titre="t('fiche_archi.avis.titre')"
    data-testid="avis-da"
  >
    <p class="etat">
      <strong :class="`ton-${etat.ton}`">{{ etat.libelle }}</strong>
      <template v-if="etat.id !== undefined">
        · <IdLink :id="etat.id" />
      </template>
      <template v-if="seance !== null">
        · {{ etat.ton === 'non' ? t('fiche_archi.avis.prochaine', { date: date(seance.date) }) : t('fiche_archi.avis.seance', { date: date(seance.date) }) }}
      </template>
      <template v-else-if="etat.ton !== 'rendu'">
        · {{ t('fiche_archi.avis.aucune_seance') }}
      </template>
    </p>
    <button
      v-if="peutDemander"
      type="button"
      class="lien"
      :disabled="occupe"
      @click="demander"
    >
      {{ t('fiche_archi.avis.demander') }}
    </button>
    <MessageErreur :message="erreur" />
    <p
      v-if="message"
      role="status"
      class="aide"
    >
      {{ message }}
    </p>
  </Carte>
</template>

<style scoped>
.etat { margin: 0 0 0.35rem; }
.ton-demande { color: var(--texte-attente); }
.ton-non { color: var(--texte-secondaire); }
.lien { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); font-weight: 600; cursor: pointer; text-align: left; }
.lien:disabled { opacity: 0.6; cursor: default; }
.aide { margin: 0.35rem 0 0; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>
