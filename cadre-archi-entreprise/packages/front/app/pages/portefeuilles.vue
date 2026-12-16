<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useApiParametrage } from '~/api/parametrage'
import { useI18n } from 'vue-i18n'
import { PARAMETRAGE_VIDE, type ParametrageApi, type PortefeuilleApi } from '~/utils/parametrage'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import FenetrePortefeuille from '~/components/parametrage/FenetrePortefeuille.vue'

/**
 * Portefeuilles (L4-E01-F01) : liste du paramétrage ; création (« + » du tableau) et modification (crayon de chaque ligne) d'un portefeuille par l'architecte, dans une fenêtre.
 * Le serveur valide (code neutre, code unique) et écrit `parametrage/portefeuilles.yaml` ; cette page ne fait que présenter et envoyer.
 */
const { t, te, n } = useI18n()
const api = useApiParametrage()
const { aRole } = useSession()
const modifiable = computed(() => aRole('architecte'))
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'code', libelle: t('portefeuilles.page.col.code'), tri: false },
  { cle: 'libelle', libelle: t('portefeuilles.page.col.libelle'), tri: false },
  { cle: 'proprietaire', libelle: t('portefeuilles.page.col.proprietaire'), tri: false },
  { cle: 'instance', libelle: t('portefeuilles.page.col.instance'), tri: false },
  { cle: 'plafondP1', libelle: t('portefeuilles.page.col.plafond'), tri: false },
  ...(modifiable.value ? [{ cle: 'actions', libelle: t('portefeuilles.page.col.actions'), tri: false, filtre: false }] : []),
])
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const parametrage = ref<ParametrageApi>(PARAMETRAGE_VIDE)
const cache = useState<ParametrageApi | null>('parametrage-portefeuilles', () => null)

/** Fenêtre ouverte : `null` fermée, `'creation'`, ou le portefeuille à modifier. */
const fenetre = ref<'creation' | PortefeuilleApi | null>(null)
const confirmation = ref('')

const charger = async (): Promise<void> => {
  try {
    parametrage.value = await api.lirePortefeuilles()
    cache.value = null
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}

const ouvrir = (ouverte: 'creation' | PortefeuilleApi): void => {
  confirmation.value = ''
  fenetre.value = ouverte
}
const fait = async (r: { libelle: string; modifie: boolean }): Promise<void> => {
  confirmation.value = t(r.modifie ? 'portefeuilles.page.modifie' : 'portefeuilles.page.cree', { libelle: r.libelle })
  await charger()
}

onMounted(charger)
definirEcran({ titre: t('portefeuilles.page.titre') })
</script>

<template>
  <div class="portefeuilles">
    <Carte :titre="t('portefeuilles.page.titre')">
      <template
        v-if="modifiable && etat === 'pret'"
        #action
      >
        <BoutonPlus
          petit
          :libelle="t('portefeuilles.page.nouveau')"
          @click="ouvrir('creation')"
        />
      </template>
      <p class="aide">
        {{ t('portefeuilles.page.aide') }}
      </p>
      <Chargement v-if="etat === 'chargement'" />
      <Erreur
        v-else-if="etat === 'erreur'"
        :texte="t('portefeuilles.page.chargement_erreur')"
        @reessayer="charger"
      />
      <template v-else>
        <p
          v-if="confirmation"
          role="status"
          class="confirmation"
        >
          {{ confirmation }}
        </p>
        <p
          v-if="parametrage.erreur"
          role="alert"
          class="alerte"
        >
          {{ t('portefeuilles.parametrage_invalide', { erreur: parametrage.erreur }) }}
        </p>
        <p
          v-if="parametrage.origines.length > 0"
          class="aide"
        >
          {{ t('portefeuilles.page.origines', { liste: parametrage.origines.map((o) => (te(`code.origine.${o}`) ? t(`code.origine.${o}`) : o)).join(', ') }) }}
        </p>
        <EtatVide
          v-if="parametrage.portefeuilles.length === 0"
          :texte="t('portefeuilles.page.vide')"
        />
        <Tableau
          v-else
          :colonnes="colonnes"
          :lignes="parametrage.portefeuilles"
          cle-ligne="code"
          lisible
          deborde
        >
          <template #cell-code="{ ligne }">
            <code>{{ ligne['code'] }}</code>
          </template>
          <template #cell-proprietaire="{ ligne }">
            {{ ligne['proprietaire'] ?? '' }}
          </template>
          <template #cell-instance="{ ligne }">
            <IdLink
              v-if="ligne['instanceLien']"
              :id="(ligne['instanceLien'] as { id: string }).id"
              :titre="(ligne['instanceLien'] as { titre: string }).titre"
            />
            <template v-else>
              {{ ligne['instance'] ?? '' }}
            </template>
          </template>
          <template #cell-actions="{ ligne }">
            <button
              type="button"
              class="crayon"
              :aria-label="t('portefeuilles.page.modifier', { libelle: ligne['libelle'] })"
              :title="t('portefeuilles.page.modifier', { libelle: ligne['libelle'] })"
              @click="ouvrir(ligne as unknown as PortefeuilleApi)"
            >
              <span aria-hidden="true">{{ t('portefeuilles.page.glyphe_modifier') }}</span>
            </button>
          </template>
          <template #cell-plafondP1="{ ligne }">
            {{ ligne['plafondP1'] === null ? '' : n(ligne['plafondP1'] as number) }}
          </template>
        </Tableau>
      </template>
    </Carte>
    <FenetrePortefeuille
      v-if="fenetre !== null"
      :portefeuille="fenetre === 'creation' ? undefined : fenetre"
      @fait="fait"
      @ferme="fenetre = null"
    />
    <p
      v-if="!modifiable"
      class="aide"
    >
      {{ t('portefeuilles.page.lecture_seule') }}
    </p>
  </div>
</template>

<style scoped>
.portefeuilles { display: grid; gap: 1.25rem; max-width: 56rem; }
@media (max-width: 56.25rem) { .portefeuilles { grid-template-columns: minmax(0, 1fr); } }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.alerte { margin: 0.75rem 0 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
.confirmation { margin: 0 0 0.75rem; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: var(--texte); background: color-mix(in srgb, var(--statut-conforme) 12%, var(--surface)); }
.crayon { display: inline-grid; place-items: center; width: 2rem; height: 2rem; padding: 0; font: inherit; color: var(--couleur-accent); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); cursor: pointer; }
.crayon:hover { border-color: var(--couleur-accent); background: var(--surface-douce); }
.crayon:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>
