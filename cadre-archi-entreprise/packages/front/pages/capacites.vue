<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AlertesCapacites from '~/components/capacites/AlertesCapacites.vue'
import CarteCapacites from '~/components/capacites/CarteCapacites.vue'
import { creationVisible } from '~/utils/actions'
import { LEGENDES, MODES, type CarteApi, type ModeCouleur } from '~/utils/capacites'

/** Carte des capacités métier (`GET /carte-capacites`, maquette 09) : domaines en colonnes, coloration au choix, trois alertes. */
const { t } = useI18n()
const api = useApi()
const { etat: session } = useSession()
const carte = ref<CarteApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const mode = ref<ModeCouleur>('couverture')
const creer = ref(false)
const creation = computed(() => creationVisible('capacite', session.value.roles))

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    carte.value = await api.lire<CarteApi>('carte-capacites')
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
const cree = (): void => {
  creer.value = false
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
    <Carte v-if="carte.domaines.length === 0">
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
            @click="creer = true"
          />
        </template>
      </EtatVide>
    </Carte>
    <template v-else>
      <div class="barre">
        <span class="total">{{ t('capacites.total', { n: carte.total }, carte.total) }}</span>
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
        <BoutonPlus
          v-if="creation"
          :libelle="t(`action.titre.${creation.cle}`)"
          @click="creer = true"
        />
      </div>
      <CarteCapacites
        :carte="carte"
        :mode="mode"
      />
      <AlertesCapacites :alertes="carte.alertes" />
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
