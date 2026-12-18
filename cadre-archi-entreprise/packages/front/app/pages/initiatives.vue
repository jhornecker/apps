<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import InterrupteurNiveau, { type NiveauAffichage } from '~/components/socle/InterrupteurNiveau.vue'
import InterrupteurVue, { type VueInitiatives } from '~/components/socle/InterrupteurVue.vue'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import CreerOpportunite from '~/components/preparation/CreerOpportunite.vue'
import GrapheInitiatives from '~/components/socle/GrapheInitiatives.vue'
import ListeInitiatives from '~/components/socle/ListeInitiatives.vue'
import ListeLots from '~/components/socle/ListeLots.vue'
import { creationVisible } from '~/utils/actions'
import { lienFiche } from '~/utils/ids'
import TableauPortefeuilles from '~/components/socle/TableauPortefeuilles.vue'

// Liste de la rubrique « initiatives » : tout est dans la configuration (utils/listes.ts) ; l'interrupteur bascule vers les lots,
// la bascule de vue vers les cartes par portefeuille (déplacer une carte rattache l'initiative).
// Les sous-vues sont dans l'adresse (`?vue=lots`, `?vue=portefeuilles` ou `?vue=liste`, le graphe coût × valeur étant la vue sans paramètre) : retour arrière, rechargement et lien direct rouvrent la même vue (UX-E27).
const { etat: session } = useSession()
const { actives: extensions } = useExtensions()
const { t } = useI18n()
const route = useRoute()
const choisir = (v: 'lots' | 'portefeuilles' | 'liste' | undefined): void => { void navigateTo({ query: { ...route.query, vue: v } }) }
const niveau = computed<NiveauAffichage>({
  get: () => (route.query['vue'] === 'lots' ? 'lots' : 'initiatives'),
  set: (n) => { choisir(n === 'lots' ? 'lots' : undefined) },
})
const vue = computed<VueInitiatives>({
  get: () => (route.query['vue'] === 'portefeuilles' ? 'portefeuilles' : route.query['vue'] === 'liste' ? 'liste' : 'cout_valeur'),
  set: (v) => { choisir(v === 'portefeuilles' ? 'portefeuilles' : v === 'liste' ? 'liste' : undefined) },
})
/** La création vit dans la liste (`ListeObjets`) ; la vue Coût × valeur, vue par défaut, porte le même bouton et la même fenêtre pour ne pas la cacher. */
const creation = computed(() => creationVisible('initiative', session.value.roles, extensions.value))
const creer = ref(false)
const cree = async (resultat: unknown): Promise<void> => {
  creer.value = false
  const id = (resultat as { id?: unknown } | null)?.id
  if (typeof id === 'string') await navigateTo(lienFiche(id))
}
</script>

<template>
  <div class="page">
    <div class="commandes">
      <InterrupteurNiveau v-model="niveau" />
      <InterrupteurVue
        v-if="niveau === 'initiatives'"
        v-model="vue"
      />
      <BoutonPlus
        v-if="niveau === 'initiatives' && vue === 'cout_valeur' && creation"
        :libelle="t(`action.titre.${creation.cle}`)"
        @click="creer = true"
      />
    </div>
    <CreerOpportunite
      v-if="creer && creation && creation.cle === 'creer_initiative'"
      @ferme="creer = false"
      @cree="(id) => { creer = false; void navigateTo(lienFiche(id)) }"
    />
    <FormulaireCommande
      v-else-if="creer && creation"
      :action="creation"
      @fait="cree"
      @ferme="creer = false"
    />
    <template v-if="niveau === 'initiatives'">
      <GrapheInitiatives v-if="vue === 'cout_valeur'" />
      <ListeInitiatives v-else-if="vue === 'liste'" />
      <Carte v-else>
        <TableauPortefeuilles />
      </Carte>
    </template>
    <ListeLots v-else />
  </div>
</template>

<style scoped>
.page { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .page { grid-template-columns: minmax(0, 1fr); } }
.commandes { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; }
</style>
