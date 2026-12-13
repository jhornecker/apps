<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import AlertesCapacites from '~/components/capacites/AlertesCapacites.vue'
import BlocOrphelines from '~/components/capacites/BlocOrphelines.vue'
import CarteCapacites from '~/components/capacites/CarteCapacites.vue'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'
import { creationVisible, type ActionConfig } from '~/utils/actions'
import { actionAjoutEnfant, type ParentCapacite } from '~/utils/capacites-ajout'
import { LEGENDES, MODES, peutGererCapacites, type CarteApi, type ModeCouleur } from '~/utils/capacites'

/** Carte des capacités métier (`GET /carte-capacites`, maquette 09) : zones imbriquées (quartiers, îlots, capacités métier), coloration au choix, trois alertes. */
const { t } = useI18n()
const api = useApiObjets()
const { etat: session } = useSession()
const carte = ref<CarteApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const mode = ref<ModeCouleur>('couverture')
const TOTAUX = ['zones', 'quartiers', 'ilots', 'capacites_metier'] as const
const CLE_TOTAL = { zones: 'zones', quartiers: 'quartiers', ilots: 'ilots', capacites_metier: 'capacitesMetier' } as const
const totaux = computed(() => {
  const c = carte.value
  return c === undefined ? '' : TOTAUX.map((n) => t(`capacites.total.${n}`, { n: c.totaux[CLE_TOTAL[n]] }, c.totaux[CLE_TOTAL[n]])).join(' · ')
})
/** Formulaire de création ouvert (zone par le « + » global, sinon préremplie sous un bloc de la carte). */
const formulaire = ref<ActionConfig | undefined>(undefined)
const creation = computed(() => creationVisible('capacite', session.value.roles))
/** Supprimer et rattacher : l'architecte seulement (le serveur revérifie). */
const gestion = computed(() => peutGererCapacites(session.value.roles))

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    carte.value = await api.lireCarteCapacites()
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
const ajouterSous = (parent: ParentCapacite): void => { formulaire.value = actionAjoutEnfant(parent) }
const cree = (): void => {
  formulaire.value = undefined
  void charger()
}
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !carte"
    @reessayer="charger"
  />
  <div
    v-else
    class="capacites"
  >
    <Carte v-if="carte.zones.length === 0 && carte.orphelines.length === 0">
      <EtatVide
        :titre="t('capacites.vide_titre')"
        :texte="t('capacites.vide_texte')"
      >
        <template
          v-if="creation"
          #action
        >
          <BoutonPlus
            :libelle="t(`action.titre.${creation.cle}`)"
            @click="formulaire = creation"
          />
        </template>
      </EtatVide>
    </Carte>
    <template v-else>
      <div class="barre">
        <span class="total">{{ totaux }}</span>
        <div
          class="modes"
          role="group"
          :aria-label="t('capacites.colorer_par')"
        >
          <span class="modes-libelle">{{ t('capacites.colorer_par') }}</span>
          <button
            v-for="m in MODES"
            :key="m"
            type="button"
            class="mode"
            :class="{ 'mode--actif': mode === m }"
            :aria-pressed="mode === m"
            @click="mode = m"
          >
            {{ t(`capacites.mode.${m}`) }}
          </button>
        </div>
        <ul
          class="legende"
          :aria-label="t('capacites.legende_titre')"
        >
          <li
            v-for="l in LEGENDES[mode]"
            :key="l.cle"
          >
            <Pill
              :libelle="t(`capacites.legende.${mode}.${l.cle}`)"
              :couleur="l.couleur"
            />
          </li>
        </ul>
        <BoutonExportSlide
          commande="exporterSlideCapacites"
          :libelle="t('export.slide_capacites')"
          testid="exporter-slide-capacites"
        />
        <BoutonPlus
          v-if="creation"
          :libelle="t(`action.titre.${creation.cle}`)"
          @click="formulaire = creation"
        />
      </div>
      <CarteCapacites
        :carte="carte"
        :mode="mode"
        :peut-creer="creation !== undefined"
        :peut-supprimer="gestion"
        @ajouter="ajouterSous"
        @supprimee="charger"
      />
      <BlocOrphelines
        v-if="carte.orphelines.length > 0"
        :orphelines="carte.orphelines"
        :peut-gerer="gestion"
        @change="charger"
      />
      <AlertesCapacites :alertes="carte.alertes" />
    </template>
    <FormulaireCommande
      v-if="formulaire"
      :action="formulaire"
      @fait="cree"
      @ferme="formulaire = undefined"
    />
  </div>
</template>

<style scoped>
.barre { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1.25rem; margin-bottom: 1rem; }
.total { color: var(--texte-secondaire); font-size: 0.9375rem; }
.modes { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.modes-libelle { color: var(--texte-secondaire); }
.mode {
  padding: 0.2rem 0.75rem; border: 1px solid var(--bordure); border-radius: 999px; background: var(--fond); color: var(--texte-secondaire);
  font: inherit; font-size: 0.8125rem; font-weight: 600; cursor: pointer;
}
.mode--actif { background: var(--surface-douce); color: var(--couleur-accent); border-color: var(--couleur-accent); }
.legende { display: flex; flex-wrap: wrap; gap: 0.5rem; list-style: none; margin: 0 0 0 auto; padding: 0; }
</style>
