<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { rubriqueDeRoute } from '~/utils/menu'

/**
 * Trois zones fixes (spec) : menu latéral, barre haute, contenu. À droite, `#panneau-assistant` est la cible de
 * téléportation du panneau assistant (epic IA) : vide, il ne prend aucune place. La page fournit titre et fil
 * d'Ariane par `definirEcran`.
 */
const { t } = useI18n()
const route = useRoute()
const { charger, etat } = useSession()
const { recharger } = useBadges()
const { theme } = useTheme()
const ecran = useEcran()
const nomApp = t('commun.application.nom')

useHead({ htmlAttrs: { 'data-theme': theme } })
const rubrique = computed(() => rubriqueDeRoute(route.path))
const titre = computed(() => ecran.value.titre ?? (rubrique.value ? t(`navigation.${rubrique.value.cle}`) : t('commun.application.nom')))
const fil = computed(() => ecran.value.fil ?? [])
// Titre du document (WCAG 2.4.2) : écran puis nom de l'application.
useHead({ title: titre, titleTemplate: (page) => (page && page !== nomApp ? `${page} · ${nomApp}` : nomApp) })

onMounted(async () => {
  await charger()
  // Sans session, il n'y a rien à montrer : on passe par la connexion (BFF), pas par un menu aux badges en 401.
  if (!etat.value.connecte) {
    await navigateTo('/auth/connexion', { external: true })
    return
  }
  await recharger()
})
// Une navigation peut avoir changé les compteurs (un ADR décidé, une NC levée) : on les relit.
watch(() => route.path, () => etat.value.connecte && void recharger())
</script>

<template>
  <div class="coque">
    <a
      class="saut"
      href="#contenu"
    >{{ t('navigation.aller_au_contenu') }}</a>
    <aside class="cote">
      <AppMenu />
    </aside>
    <div class="centre">
      <AppTopbar
        :titre="titre"
        :fil="fil"
      />
      <div class="zone">
        <main
          id="contenu"
          class="contenu"
          tabindex="-1"
        >
          <slot />
        </main>
        <aside
          id="panneau-assistant"
          class="assistant"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.coque { display: grid; grid-template-columns: var(--menu-largeur) minmax(0, 1fr); min-height: 100vh; }
.cote { position: sticky; top: 0; height: 100vh; }
.centre { display: flex; flex-direction: column; min-width: 0; }
.zone { display: flex; flex: 1; min-width: 0; }
.assistant { width: 22rem; border-left: 1px solid var(--bordure); background: var(--surface); }
.assistant:empty { display: none; }
.contenu { flex: 1; min-width: 0; padding: 1.75rem 2rem 3rem; }
.saut { position: absolute; left: -999px; }
.saut:focus { left: 0.5rem; top: 0.5rem; z-index: 20; background: var(--surface); padding: 0.4rem 0.8rem; }
@media (max-width: 900px) {
  .coque { grid-template-columns: minmax(0, 1fr); }
  .cote { position: static; height: auto; }
}
</style>
