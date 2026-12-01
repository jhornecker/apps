<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { rubriqueDeRoute } from '~/utils/menu'
import { peutRedirigerVersConnexion } from '~/utils/session'

/**
 * Trois zones fixes (spec) : menu latéral, barre haute, contenu. Le panneau de chat assistant (L3-E01) est ancré en bas de
 * tous les écrans ; sa session vit avec ce layout. La page fournit titre et fil d'Ariane par `definirEcran`.
 */
const { t } = useI18n()
const route = useRoute()
const { charger, etat } = useSession()
const { recharger } = useBadges()
const { charger: chargerExtensions } = useExtensions()
const { theme } = useTheme()
const ecran = useEcran()
const { epingle } = useMenu()
const nomApp = t('commun.application.nom')
fournirChat()

useHead({ htmlAttrs: { 'data-theme': theme } })
const rubrique = computed(() => rubriqueDeRoute(route.path))
const titre = computed(() => ecran.value.titre ?? (rubrique.value ? t(`navigation.${rubrique.value.cle}`) : t('commun.application.nom')))
const fil = computed(() => ecran.value.fil ?? [])
// Titre du document (WCAG 2.4.2) : écran puis nom de l'application.
useHead({ title: titre, titleTemplate: (page) => (page && page !== nomApp ? `${page} · ${nomApp}` : nomApp) })

const CLE_TENTATIVE = 'cadre_tentative_connexion'
const connexionEnEchec = ref(false)
const lireTentative = (): number | null => {
  try {
    const v = sessionStorage.getItem(CLE_TENTATIVE)
    return v === null ? null : Number(v)
  } catch {
    return null
  }
}
const noterTentative = (v: number | null): void => {
  try {
    if (v === null) sessionStorage.removeItem(CLE_TENTATIVE)
    else sessionStorage.setItem(CLE_TENTATIVE, String(v))
  } catch {
    // Stockage indisponible (navigation privée) : pas de garde-fou, la redirection reste possible.
  }
}

onMounted(async () => {
  await charger()
  // Sans session, il n'y a rien à montrer : on passe par la connexion (BFF), pas par un menu aux badges en 401.
  if (!etat.value.connecte) {
    // Deux redirections en quelques secondes : la connexion échoue et revient ici. On s'arrête et on le dit, au lieu de boucler.
    if (!peutRedirigerVersConnexion(lireTentative(), Date.now())) {
      connexionEnEchec.value = true
      return
    }
    noterTentative(Date.now())
    await navigateTo('/auth/connexion', { external: true })
    return
  }
  noterTentative(null)
  await chargerExtensions()
  await recharger()
})
// Une navigation peut avoir changé les compteurs (un ADR décidé, une NC levée) : on les relit.
watch(() => route.path, () => etat.value.connecte && void recharger())
</script>

<template>
  <div
    class="coque"
    :class="{ rail: !epingle }"
  >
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
          <Carte v-if="connexionEnEchec">
            <EtatVide
              :titre="t('navigation.connexion_impossible')"
              :texte="t('navigation.connexion_impossible_texte')"
            >
              <template #action>
                <a href="/auth/connexion">{{ t('navigation.reessayer_connexion') }}</a>
              </template>
            </EtatVide>
          </Carte>
          <slot v-else />
        </main>
      </div>
    </div>
    <PanneauChat v-if="etat.connecte" />
  </div>
</template>

<style scoped>
.coque { display: grid; grid-template-columns: var(--menu-largeur) minmax(0, 1fr); min-height: 100vh; }
/* Menu non épinglé : la colonne se réduit à la barre d'icônes ; le panneau de chat (calé sur --menu-largeur) suit. */
.coque.rail { --menu-largeur: var(--menu-largeur-rail); }
.cote { position: sticky; top: 0; height: 100vh; }
.centre { display: flex; flex-direction: column; min-width: 0; }
.zone { display: flex; flex: 1; min-width: 0; }
.contenu { flex: 1; min-width: 0; padding: 1.75rem 2rem 5rem; }
.saut { position: absolute; left: -999px; }
.saut:focus { left: 0.5rem; top: 0.5rem; z-index: 20; background: var(--surface); padding: 0.4rem 0.8rem; }
@media (max-width: 900px) {
  .coque { grid-template-columns: minmax(0, 1fr); }
  .cote { position: static; height: auto; }
}
</style>
