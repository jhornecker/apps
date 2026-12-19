<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ExportReferentiel from '~/components/parametrage/ExportReferentiel.vue'
import ChargerJeuDonnees from '~/components/parametrage/ChargerJeuDonnees.vue'
import OngletEquipes from '~/components/parametrage/OngletEquipes.vue'
import OngletIdees from '~/components/parametrage/OngletIdees.vue'
import OngletChecklistMep from '~/components/parametrage/OngletChecklistMep.vue'
import OngletTags from '~/components/parametrage/OngletTags.vue'
import LicenceContributeurs from '~/components/parametrage/LicenceContributeurs.vue'
import CarteTjmGlobal from '~/components/parametrage/CarteTjmGlobal.vue'
import CartePlanningDepassement from '~/components/parametrage/CartePlanningDepassement.vue'
import SeuilsNotation from '~/components/parametrage/SeuilsNotation.vue'
import OngletUtilisateurs from '~/components/utilisateurs/OngletUtilisateurs.vue'
import { useAccesUtilisateurs } from '~/composables/useUtilisateurs'
import { THEMES } from '~/utils/themes'

/**
 * Paramétrage (lecture au MVP) : le thème se choisit ici ; les autres réglages de la spec sont des paramètres de
 * déploiement (variables d'environnement du port Configuration), présentés avec leur état.
 */
const { t } = useI18n()
const { theme } = useTheme()
const { aRole } = useSession()
const route = useRoute()
// Onglets (maquette 08) : Général, Équipes (registre des équipes), puis Qualification (seuils de la notation, UX-E10-F08), Tags et Idées (durée de vie, architecte, UX-E17-F06) ; l'onglet ouvert est dans l'URL (`?onglet=`).
// Libellés traduits à l'affichage (changement de langue) ; l'URL fait foi : retour arrière, lien direct.
// Utilisateurs (UX-E15-F07) : l'onglet n'existe que si le serveur l'annonce (annuaire configuré ET rôle architecte).
const { ouvert: utilisateursOuvert, charger: chargerAcces } = useAccesUtilisateurs()
onMounted(chargerAcces)
const ONGLETS = computed(() => [{ cle: 'general', libelle: t('parametrage.onglet.general') }, { cle: 'equipes', libelle: t('parametrage.onglet.equipes') }, { cle: 'qualification', libelle: t('parametrage.onglet.qualification') }, { cle: 'tags', libelle: t('parametrage.onglet.tags') }, { cle: 'mep', libelle: t('parametrage.onglet.mep') }, ...(aRole('architecte') ? [{ cle: 'idees', libelle: t('parametrage.onglet.idees') }] : []), ...(utilisateursOuvert.value ? [{ cle: 'utilisateurs', libelle: t('utilisateurs.onglet') }] : [])])
const depuisUrl = (q: unknown): string => (q === 'qualification' || q === 'equipes' || q === 'tags' || q === 'mep' || q === 'idees' || q === 'utilisateurs' ? q : 'general')
const onglet = ref(depuisUrl(route.query['onglet']))
watch(() => route.query['onglet'], (q) => { onglet.value = depuisUrl(q) })
watch(onglet, (o) => {
  if (o !== depuisUrl(route.query['onglet'])) void navigateTo({ query: { ...route.query, onglet: o === 'general' ? undefined : o } }, { replace: true })
})
const SECTIONS = ['categories', 'questions', 'gravites', 'gabarits', 'llm', 'connecteurs', 'utilisateurs'] as const
</script>

<template>
  <Onglets
    v-model="onglet"
    :onglets="ONGLETS"
    :etiquette="t('parametrage.onglet.etiquette')"
  >
    <OngletEquipes v-if="onglet === 'equipes'" />
    <OngletTags v-else-if="onglet === 'tags'" />
    <OngletChecklistMep v-else-if="onglet === 'mep'" />
    <OngletIdees v-else-if="onglet === 'idees'" />
    <OngletUtilisateurs v-else-if="onglet === 'utilisateurs' && utilisateursOuvert" />
    <SeuilsNotation v-else-if="onglet === 'qualification'" />
    <div
      v-else
      class="parametrage"
    >
      <CarteTjmGlobal v-if="aRole('architecte')" />
      <CartePlanningDepassement v-if="aRole('architecte')" />
      <LicenceContributeurs v-if="aRole('architecte')" />
      <ExportReferentiel v-if="aRole('architecte')" />
      <ChargerJeuDonnees v-if="aRole('architecte')" />
      <ReglagesNotifications v-if="aRole('architecte')" />
      <PreferencesNotifications />
      <Carte :titre="t('parametrage.themes')">
        <p class="aide">
          {{ t('parametrage.themes_aide') }}
        </p>
        <ul class="themes">
          <li
            v-for="th in THEMES"
            :key="th"
          >
            <label>
              <input
                v-model="theme"
                type="radio"
                name="theme"
                :value="th"
              >
              {{ t(`theme.${th}`) }}
            </label>
          </li>
        </ul>
      </Carte>
      <Carte
        v-for="s in SECTIONS"
        :key="s"
        :titre="t(`parametrage.section.${s}.titre`)"
      >
        <p class="aide">
          {{ t(`parametrage.section.${s}.texte`) }}
        </p>
        <Pill
          :libelle="t('parametrage.deploiement')"
          couleur="brouillon"
        />
      </Carte>
    </div>
  </Onglets>
</template>

<style scoped>
.parametrage { display: grid; gap: 1.25rem; max-width: 52rem; }
@media (max-width: 56.25rem) { .parametrage { grid-template-columns: minmax(0, 1fr); } }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.themes { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 1.25rem; }
</style>
