<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { rubriqueDeRoute } from '~/utils/menu'
import { peutRedirigerVersConnexion } from '~/utils/session'

/**
 * Trois zones fixes (spec) : menu latéral, barre haute, contenu. Le panneau de l'assistant (L3-E01) est une colonne à droite de tous les
 * écrans quand il est ouvert (UX-E13) ; sa session et le contexte de la page vivent avec ce layout. La page fournit titre et fil d'Ariane par `definirEcran`.
 */
declare const __MAQUETTE__: boolean
// Chargement conditionnel : hors maquette, `__MAQUETTE__` vaut `false` à la construction et le bandeau (composant, styles, textes) quitte le bundle.
const BandeauMaquette = __MAQUETTE__ ? defineAsyncComponent(() => import('~/components/BandeauMaquette.vue')) : null
const { t } = useI18n()
const route = useRoute()
const { charger, etat } = useSession()
const { recharger } = useBadges()
const { charger: chargerExtensions } = useExtensions()
const { theme } = useTheme()
const ecran = useEcran()
const { epingle } = useMenu()
const { actif: plein, quitter: quitterPlein } = usePleinEcran()
const surEchap = (e: KeyboardEvent): void => {
  if (e.key === 'Escape' && plein.value) quitterPlein()
}
onMounted(() => document.addEventListener('keydown', surEchap))
onBeforeUnmount(() => document.removeEventListener('keydown', surEchap))
const nomApp = t('commun.application.nom')
const chat = fournirChat()

useHead({ htmlAttrs: { 'data-theme': theme } })
const rubrique = computed(() => rubriqueDeRoute(route.path))
const titre = computed(() => ecran.value.titre ?? (rubrique.value ? t(`navigation.${rubrique.value.cle}`) : t('commun.application.nom')))
const fil = computed(() => ecran.value.fil ?? [])
const sousTitre = computed(() => ecran.value.sousTitre ?? '')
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
  // Connecté mais refusé par l'API (aucun rôle, domaine hors liste) : un écran clair plutôt qu'une application vide.
  if (etat.value.refus !== undefined) {
    await navigateTo({ path: '/acces-refuse', query: { raison: etat.value.refus } })
    return
  }
  await chargerExtensions()
  await recharger()
})
// Une navigation peut avoir changé les compteurs (un ADR décidé, une NC levée) : on les relit.
watch(() => route.path, () => etat.value.connecte && void recharger())
</script>

<template>
  <component
    :is="BandeauMaquette"
    v-if="BandeauMaquette"
  />
  <div
    class="coque"
    :class="{ rail: !epingle, plein, 'chat-ouvert': chat.ouvert.value && etat.connecte }"
  >
    <a
      class="saut"
      href="#contenu"
    >{{ t('navigation.aller_au_contenu') }}</a>
    <aside
      v-if="!plein"
      class="cote"
    >
      <AppMenu />
    </aside>
    <div class="centre">
      <header
        v-if="plein"
        class="barre-plein"
      >
        <h1 class="titre-plein">
          {{ titre }}
        </h1>
        <button
          type="button"
          class="quitter-plein"
          @click="quitterPlein"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />
          </svg>
          {{ t('socle.plein_ecran.quitter') }}
        </button>
      </header>
      <AppTopbar
        v-else
        :titre="titre"
        :fil="fil"
        :sous-titre="sousTitre"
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
/* Plein écran : une seule colonne, le panneau de chat n'est plus décalé par le menu. */
.coque.plein { grid-template-columns: minmax(0, 1fr); --menu-largeur: 0px; }
/* Panneau de l'assistant ouvert : troisième colonne à droite (maquette : 38 rem, bornée à 40 % de la fenêtre). */
.coque { --chat-largeur: min(30rem, 33vw); }
.coque.chat-ouvert { grid-template-columns: var(--menu-largeur) minmax(0, 1fr) var(--chat-largeur); }
.coque.plein.chat-ouvert { grid-template-columns: minmax(0, 1fr) var(--chat-largeur); }
.barre-plein { display: flex; align-items: center; justify-content: space-between; gap: 1rem; min-height: 3.25rem; padding: 0 2rem; background: var(--surface); border-bottom: 1px solid var(--bordure); }
.titre-plein { margin: 0; font-size: 1.1rem; }
.quitter-plein { display: inline-flex; align-items: center; gap: 0.5rem; font: inherit; font-size: 0.9rem; padding: 0.4rem 0.85rem; color: var(--couleur-accent); background: var(--surface-douce); border: 1px solid var(--couleur-accent); border-radius: var(--rayon); cursor: pointer; }
.cote { position: sticky; top: 0; height: 100vh; }
.centre { display: flex; flex-direction: column; min-width: 0; }
.zone { display: flex; flex: 1; min-width: 0; }
.contenu { flex: 1; min-width: 0; padding: 1.75rem 2rem 5rem; }
/* Le bouton flottant de l'assistant (2,75 rem, à 1 rem du bord) vit dans une gouttière à droite du contenu : il ne recouvre plus aucune case. */
@media (min-width: 901px) {
  .coque:not(.chat-ouvert) .contenu { padding-right: 4.75rem; }
}
.saut { position: absolute; left: -999px; }
.saut:focus { left: 0.5rem; top: 0.5rem; z-index: 20; background: var(--surface); padding: 0.4rem 0.8rem; }
@media (max-width: 900px) {
  .coque, .coque.chat-ouvert, .coque.plein.chat-ouvert { grid-template-columns: minmax(0, 1fr); }
  .cote { position: static; height: auto; }
}
</style>
