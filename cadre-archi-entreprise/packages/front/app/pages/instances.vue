<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useApiInstances } from '~/api/instances'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import CalendrierInstances from '~/components/instances/CalendrierInstances.vue'
import EcheancesInstances from '~/components/instances/EcheancesInstances.vue'
import ComiteMep from '~/components/mep/ComiteMep.vue'
import { aplatirAgendas, type AgendaApi, type EcheancesApi } from '~/utils/agenda'
import { creationVisible } from '~/utils/actions'
import { dateDeUrl, vueDeUrl, type VueCalendrier } from '~/utils/calendrier'
import { dateVersIsoLocale } from '~/utils/dates'
import { lienFiche } from '~/utils/ids'

/**
 * Instances : le calendrier des séances (semaine de travail ou mois) avec, à côté, les échéances des 30 prochains jours ; la liste des séances et l'agenda
 * par instance restent disponibles en affichage « Liste ». Les critères (`affichage`, `vue`, `date`) sont dans l'URL ; le jour du jour vient du serveur.
 */
const { t } = useI18n()
const route = useRoute()
const api = useApiInstances()
const { etat: session } = useSession()
const { actives: extensions } = useExtensions()
const { charger: chargerParametrage } = useParametrage()

type Affichage = 'calendrier' | 'liste' | 'comite'
/** Affichage lu dans l'URL (`?affichage=liste` ou `comite` : l'onglet du comité de mise en production) ; le calendrier par défaut. */
const affichageDeUrl = (v: unknown): Affichage => (v === 'liste' || v === 'comite' ? v : 'calendrier')
const affichage = ref<Affichage>(affichageDeUrl(route.query['affichage']))
const vue = ref<VueCalendrier>(vueDeUrl(route.query['vue']))
/** Jour de référence demandé dans l'URL ; vide : le jour du serveur. */
const dateDemandee = ref(typeof route.query['date'] === 'string' ? route.query['date'] : '')

const agendas = ref<readonly AgendaApi[]>([])
const echeances = ref<EcheancesApi | null>(null)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const creer = ref(false)
const creation = computed(() => creationVisible('instance', session.value.roles, extensions.value))
const seances = computed(() => aplatirAgendas(agendas.value))
const aujourdhui = computed(() => echeances.value?.aujourdhui ?? '')
/** Sans date dans l'URL, le calendrier s'ouvre sur la semaine en cours (jour du navigateur ; repli : jour du serveur). */
const jourCourant = dateVersIsoLocale(new Date())
const date = computed(() => dateDeUrl(dateDemandee.value, jourCourant || aujourdhui.value))

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    const [a, e] = await Promise.all([api.lireAgenda(), api.lireEcheances()])
    agendas.value = a
    echeances.value = e
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(() => {
  void chargerParametrage()
  void charger()
})

// Les critères vivent dans l'URL (les valeurs par défaut n'y figurent pas) ; le bouton « précédent » du navigateur les rétablit.
const requete = (): Record<string, string | undefined> => ({
  ...route.query as Record<string, string | undefined>,
  affichage: affichage.value === 'calendrier' ? undefined : affichage.value,
  vue: vue.value === 'mois' ? 'mois' : undefined,
  date: dateDemandee.value === '' || dateDemandee.value === aujourdhui.value ? undefined : dateDemandee.value,
})
watch([affichage, vue, dateDemandee], () => void navigateTo({ query: requete() }, { replace: true }))
watch(() => route.query, (q) => {
  affichage.value = affichageDeUrl(q['affichage'])
  vue.value = vueDeUrl(q['vue'])
  dateDemandee.value = typeof q['date'] === 'string' ? q['date'] : ''
})

const affichages = computed(() => [
  { cle: 'calendrier', libelle: t('instances.affichage.calendrier') },
  { cle: 'liste', libelle: t('instances.affichage.liste') },
  { cle: 'comite', libelle: t('instances.affichage.comite') },
])
const cree = async (resultat: unknown): Promise<void> => {
  creer.value = false
  const id = (resultat as { id?: unknown } | null)?.id
  if (typeof id === 'string') await navigateTo(lienFiche(id))
  else await charger()
}
</script>

<template>
  <div class="instances">
    <InterrupteurChoix
      :model-value="affichage"
      :options="affichages"
      :etiquette="t('instances.affichage.etiquette')"
      @update:model-value="(v) => (affichage = affichageDeUrl(v))"
    />
    <template v-if="affichage === 'calendrier'">
      <Chargement v-if="etat === 'chargement'" />
      <Erreur
        v-else-if="etat === 'erreur'"
        @reessayer="charger"
      />
      <div
        v-else-if="echeances"
        class="calendrier"
      >
        <CalendrierInstances
          :seances="seances"
          :aujourdhui="aujourdhui"
          :vue="vue"
          :date="date"
          @update:vue="(v) => (vue = v)"
          @update:date="(d) => (dateDemandee = d)"
        >
          <template
            v-if="creation"
            #action
          >
            <BoutonPlus
              :libelle="t('instances.calendrier.planifier')"
              @click="creer = true"
            />
          </template>
        </CalendrierInstances>
        <EcheancesInstances :echeances="echeances" />
      </div>
    </template>
    <ComiteMep v-else-if="affichage === 'comite'" />
    <template v-else>
      <AgendaInstances />
      <ListeObjets rubrique="instances" />
    </template>
    <FormulaireCommande
      v-if="creer && creation"
      :action="creation"
      @fait="cree"
      @ferme="creer = false"
    />
  </div>
</template>

<style scoped>
.instances {
  display: grid;
  gap: 1rem;
  min-width: 0;
}
.instances > :first-child { justify-self: start; }
.calendrier {
  display: grid;
  gap: 1rem;
  align-items: start;
  min-width: 0;
}
@media (min-width: 72rem) {
  .calendrier { grid-template-columns: minmax(0, 1fr) 17rem; }
}
</style>
