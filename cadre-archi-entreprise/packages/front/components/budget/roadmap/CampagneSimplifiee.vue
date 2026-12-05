<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PisteTrimestres, { type BandePiste } from '~/components/roadmap/PisteTrimestres.vue'
import BlocCampagne from '~/components/budget/roadmap/BlocCampagne.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useModeEdition } from '~/composables/useModeEdition'
import { teintePortefeuille } from '~/utils/roadmap'
import { nombreDeRangees, rangerBlocs, trimestreCible, type BandeCampagneApi, type BlocCampagneApi, type RoadmapCampagneApi } from '~/utils/roadmap-campagne'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Roadmap de campagne, vue Simplifiée (F09) : une bande par portefeuille sur huit trimestres (la piste commune), des blocs rangés par la page, le coût en k€.
 * Lecture : les blocs « à placer » (fantômes, V9-10) se montrent par une case. Édition : ils se montrent d'office et un bloc `deplacable` se glisse ou se décale
 * aux flèches ; chaque geste est une commande `definirDemarrage` revalidée par le serveur. Après chaque écriture, la vue et le bandeau sont relus (`modifie`).
 */
const props = defineProps<{ exercice: string; portefeuille: string | null; libelle: (code: string) => string; version: number }>()
const emit = defineEmits<{ ouvrir: [id: string]; modifie: [] }>()
const { t } = useI18n()
const api = useApi()
const { edition } = useModeEdition()
const { erreur, executer } = useEnvoi()
const donnees = ref<RoadmapCampagneApi | undefined>(undefined)
const echec = ref(false)
const montrerAPlacer = ref(false)
let numero = 0
const charger = async (): Promise<void> => {
  const mien = ++numero
  const filtre = props.portefeuille === null ? '' : `?portefeuille=${encodeURIComponent(props.portefeuille)}`
  try {
    const lue = await api.lire<RoadmapCampagneApi>(`budget/exercices/${encodeURIComponent(props.exercice)}/roadmap${filtre}`)
    if (mien !== numero) return
    donnees.value = lue
    echec.value = false
  } catch {
    if (mien !== numero) return
    echec.value = true
  }
}
watch(() => [props.exercice, props.portefeuille, props.version], () => void charger(), { immediate: true })

const codes = computed(() => (donnees.value?.bandes ?? []).flatMap((b) => (b.portefeuille === null ? [] : [b.portefeuille])))
const fantomesVisibles = computed(() => edition.value || montrerAPlacer.value)
const visibles = (b: BandeCampagneApi): readonly BlocCampagneApi[] => b.blocs.filter((x) => x.datee || fantomesVisibles.value)
const bandesPiste = computed<BandePiste[]>(() => (donnees.value?.bandes ?? []).map((b) => ({
  cle: b.portefeuille ?? '_', lignes: nombreDeRangees(rangerBlocs(visibles(b))), aria: t('roadmap.bande.aria', { portefeuille: b.portefeuille === null ? t('budget.roadmap.sans_portefeuille') : props.libelle(b.portefeuille) }),
})))
const bandeDe = (i: number): BandeCampagneApi | undefined => donnees.value?.bandes[i]
const nom = (b: BandeCampagneApi): string => (b.portefeuille === null ? t('budget.roadmap.sans_portefeuille') : props.libelle(b.portefeuille))
const annee = computed(() => Number(partiesTrimestre(donnees.value?.trimestres[0] ?? '2027-T1').annee))
const vide = computed(() => (donnees.value?.bandes ?? []).every((b) => b.blocs.length === 0))
const lienAPlacer = (b: BandeCampagneApi): string => `/arbitrage?exercice=${encodeURIComponent(props.exercice)}&vue=grille&planification=a_placer${b.portefeuille === null ? '' : `&portefeuille=${encodeURIComponent(b.portefeuille)}`}`
const piste = ref<{ $el?: HTMLElement } | null>(null)
const largeurColonne = (): number => (piste.value?.$el?.querySelector('.zone')?.getBoundingClientRect().width ?? 0) / 8

const deplacer = async (b: BlocCampagneApi, ecart: number): Promise<void> => {
  const cible = trimestreCible(donnees.value?.trimestres ?? [], b.debut, ecart)
  if (cible === null) return
  const ok = await executer(() => api.ecrire('commandes/definirDemarrage', 'POST', { id: b.initiative, empreinte: b.empreinte, exercice: props.exercice, demarrage: cible }))
  if (ok) emit('modifie')
  await charger()
}
</script>

<template>
  <section
    class="simplifiee"
    data-testid="campagne-simplifiee"
  >
    <Chargement v-if="donnees === undefined && !echec" />
    <Erreur
      v-else-if="donnees === undefined"
      :texte="t('budget.roadmap.erreur_lecture')"
      @reessayer="charger"
    />
    <template v-else>
      <div class="outils">
        <label v-if="!edition">
          <input
            v-model="montrerAPlacer"
            type="checkbox"
            data-testid="montrer-a-placer"
          >
          {{ t('budget.roadmap.montrer_a_placer') }}
        </label>
        <ul
          class="legende"
          aria-hidden="true"
        >
          <li>{{ t('budget.roadmap.legende.bloc') }}</li>
          <li>{{ t('budget.roadmap.legende.fantome') }}</li>
          <li>{{ t('budget.roadmap.legende.reliquat') }}</li>
        </ul>
      </div>
      <MessageErreur :message="erreur" />
      <PisteTrimestres
        ref="piste"
        :annee="annee"
        :trimestres="donnees.trimestres"
        :bandes="bandesPiste"
        :vide="vide"
      >
        <template #etiquette="{ index }">
          <template v-if="bandeDe(index)">
            <strong>{{ nom(bandeDe(index) as BandeCampagneApi) }}</strong>
            <NuxtLink
              v-if="(bandeDe(index)?.aPlacer ?? 0) > 0"
              class="a-placer"
              :to="lienAPlacer(bandeDe(index) as BandeCampagneApi)"
              data-testid="lien-a-placer"
            >
              {{ t('budget.roadmap.a_placer', { n: bandeDe(index)?.aPlacer ?? 0 }, bandeDe(index)?.aPlacer ?? 0) }}
            </NuxtLink>
            <span
              v-else
              class="tout-place"
            >{{ t('budget.roadmap.tout_place') }}</span>
          </template>
        </template>
        <template #vide>
          {{ t('budget.roadmap.vide') }}
        </template>
        <template #bande="{ index, rangee }">
          <template v-if="bandeDe(index)">
            <BlocCampagne
              v-for="b in visibles(bandeDe(index) as BandeCampagneApi)"
              :key="b.initiative"
              :bloc="b"
              :teinte="teintePortefeuille(codes, b.portefeuille ?? '')"
              :rangee="rangee + (rangerBlocs(visibles(bandeDe(index) as BandeCampagneApi)).get(b.initiative) ?? 0)"
              :edition="edition"
              :largeur-colonne="largeurColonne"
              :libelle="libelle"
              :fantome="!b.datee"
              @ouvrir="emit('ouvrir', b.initiative)"
              @deplace="(e) => deplacer(b, e)"
            />
          </template>
        </template>
      </PisteTrimestres>
    </template>
  </section>
</template>

<style scoped>
.simplifiee { display: grid; gap: 0.75rem; min-width: 0; overflow-x: auto; }
.outils { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem 1rem; }
.legende { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; margin: 0; padding: 0; list-style: none; font-size: 0.8125rem; color: var(--texte-secondaire); }
.a-placer { font-size: 0.8125rem; }
.tout-place { font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>
