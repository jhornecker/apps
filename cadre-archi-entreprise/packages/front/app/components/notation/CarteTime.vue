<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'
import IconeInfo from '~/components/socle/IconeInfo.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import CarteTimeSvg from '~/components/notation/CarteTimeSvg.vue'
import LegendeCarteTime from '~/components/notation/LegendeCarteTime.vue'
import PanneauxCarteTime from '~/components/notation/PanneauxCarteTime.vue'
import TableauCarteTime from '~/components/notation/TableauCarteTime.vue'
import { CRITICITES, type CarteTimeApi } from '~/utils/notation'

/**
 * Carte TIME du parc (UX-E10-F09, maquette 02) : filtres domaine et criticité (appliqués par le serveur), couleur par criticité ou fin de
 * support, carte en bulles, légende, tableau équivalent, panneaux. Export pptx désactivé avec sa raison.
 */
const { t } = useI18n()
const api = useApiNotation()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const carte = ref<CarteTimeApi | null>(null)
const domaine = ref('')
const criticite = ref('')
const mode = ref<'criticite' | 'fin'>('criticite')
const echelle = ref(1)
/** Plein écran : l'application masque son menu et sa barre (Échap en sort) et la carte reprend toute la largeur ; sinon elle reste de taille raisonnable. */
const { actif: pleinEcran, basculer: basculerPleinEcran } = usePleinEcran()
let numero = 0
const charger = async (): Promise<void> => {
  numero += 1
  const moi = numero
  const q = new URLSearchParams({ ...(domaine.value ? { domaine: domaine.value } : {}), ...(criticite.value ? { criticite: criticite.value } : {}) }).toString()
  try {
    const lue = await api.lireCarteTime({ requete: q })
    if (moi !== numero) return
    carte.value = lue
    etat.value = 'pret'
  } catch {
    if (moi === numero) etat.value = 'erreur'
  }
}
onMounted(charger)
watch([domaine, criticite], () => void charger())
/** Compteurs dans la barre haute, à côté du titre (maquette 02) ; retirés quand la carte s'en va (bascule vers la liste). */
const sousTitre = computed(() => {
  const c = carte.value?.compteurs
  if (c === undefined) return ''
  const n = (cle: keyof typeof c): string => t(`notation.carte.sous_titre_n.${cle}`, c[cle])
  return t('notation.carte.sous_titre', { applications: n('applications'), placees: n('placees'), nonPlacees: n('nonPlacees'), ecarts: n('ecarts'), aRevoir: n('aRevoir') })
})
watch(sousTitre, (s) => definirEcran({ sousTitre: s }))
onBeforeUnmount(() => definirEcran({}))
const modes = computed(() => [{ cle: 'criticite', libelle: t('notation.carte.couleur_criticite') }, { cle: 'fin', libelle: t('notation.carte.couleur_fin') }])
const changerMode = (cle: string): void => {
  mode.value = cle === 'fin' ? 'fin' : 'criticite'
}
</script>

<template>
  <Chargement v-if="etat === 'chargement' && !carte" />
  <Erreur
    v-else-if="etat === 'erreur' || !carte"
    @reessayer="charger"
  />
  <div
    v-else
    class="carte-time-vue"
  >
    <div class="outils">
      <slot name="bascule" />
      <select
        v-model="domaine"
        class="selecteur"
        :aria-label="t('notation.carte.domaine')"
      >
        <option value="">
          {{ t('notation.carte.domaine_tous') }}
        </option>
        <option
          v-for="d in carte.filtres.domaines"
          :key="d"
          :value="d"
        >
          {{ d }}
        </option>
      </select>
      <select
        v-model="criticite"
        class="selecteur"
        :aria-label="t('notation.carte.criticite')"
      >
        <option value="">
          {{ t('notation.carte.criticite_toutes') }}
        </option>
        <option
          v-for="c in CRITICITES"
          :key="c"
          :value="c"
        >
          {{ t(`code.criticite.${c}`) }}
        </option>
      </select>
      <span class="espace" />
      <span class="discret">{{ t('notation.carte.couleur') }}</span>
      <InterrupteurChoix
        :model-value="mode"
        :options="modes"
        :etiquette="t('notation.carte.couleur')"
        @update:model-value="changerMode"
      />
      <button
        type="button"
        class="plein-ecran"
        data-testid="carte-time-plein-ecran"
        :aria-pressed="pleinEcran"
        @click="basculerPleinEcran"
      >
        {{ t(pleinEcran ? 'socle.plein_ecran.quitter' : 'socle.plein_ecran.entrer') }}
      </button>
      <BoutonExportSlide
        v-if="carte.gestes.exporterPptx.permis"
        commande="exporterSlideTime"
        :libelle="t('export.slide_time')"
        :corps="{ ...(domaine ? { domaine } : {}), ...(criticite ? { criticite } : {}) }"
        testid="exporter-slide-time"
      />
      <BoutonGeste
        v-else
        :geste="carte.gestes.exporterPptx"
        :libelle="t('notation.carte.exporter')"
        export-pptx
      />
    </div>
    <div class="grille">
      <Carte :titre="t('notation.carte.titre')">
        <template #action>
          <Infobulle
            :titre="t('notation.carte.time_bulle_titre')"
            :liste="[t('notation.time_bulle.invest'), t('notation.time_bulle.migrate'), t('notation.time_bulle.tolerate'), t('notation.time_bulle.eliminate')]"
            alignement="droite"
          >
            <span
              class="time-info"
              :aria-label="t('notation.carte.time_bulle_titre')"
            >
              <IconeInfo :taille="16" />
            </span>
          </Infobulle>
        </template>
        <p class="aide">
          {{ t('notation.carte.titre_aide') }}
        </p>
        <EtatVide
          v-if="carte.points.length === 0"
          :titre="t('notation.carte.vide')"
        />
        <div
          v-else
          class="dessin"
          :class="{ large: pleinEcran }"
        >
          <CarteTimeSvg
            :points="carte.points"
            :mode="mode"
            @echelle="echelle = $event"
          />
        </div>
        <LegendeCarteTime
          :legende="carte.legende"
          :mode="mode"
          :echelle="echelle"
        />
        <details
          v-if="carte.points.length > 0"
          class="equivalent"
        >
          <summary>{{ t('notation.carte.tableau.titre') }}</summary>
          <TableauCarteTime
            :points="carte.points"
            :tranches="carte.legende.tranches"
          />
        </details>
      </Carte>
      <PanneauxCarteTime :carte="carte" />
    </div>
  </div>
</template>

<style scoped>
.carte-time-vue { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .carte-time-vue { grid-template-columns: minmax(0, 1fr); } }
.outils { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.espace { flex: 1; }
.dessin { max-width: 42rem; margin-inline: auto; }
.dessin.large { max-width: none; }
.plein-ecran { font: inherit; padding: 0.3rem 0.85rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.plein-ecran:hover { border-color: var(--couleur-accent); color: var(--couleur-accent); }
.discret { color: var(--texte-secondaire); font-size: 0.85rem; }
.grille { display: grid; grid-template-columns: minmax(0, 1fr) 22rem; gap: 1rem; align-items: start; }
.aide { margin: -0.25rem 0 0.75rem; color: var(--texte-secondaire); font-size: 0.85rem; }
.equivalent { margin-top: 0.75rem; }
.equivalent summary { cursor: pointer; color: var(--couleur-accent); font-size: 0.85rem; }
@media (max-width: 62.5rem) { .grille { grid-template-columns: minmax(0, 1fr); } }
</style>
