<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { rubriqueDeRoute } from '~/utils/menu'
import { accesRubrique } from '~/utils/menu-profil'
import { profilEffectif, profilVu, revenirAMoi } from '~/utils/vue-en-tant-que'

/**
 * Bandeau fixe de « Voir en tant que » : rappelle le profil vu et ramène l'admin à lui.
 * Une page masquée pour le profil affiché renvoie au Flash (garde de route `profil.global.ts`, et ici quand le profil change sur place).
 */
const { t } = useI18n()
const route = useRoute()
/** Page quittée par le garde (`middleware/profil.global.ts`, `?masquee=`) : on le dit une fois. */
const avis = computed(() => (typeof route.query['masquee'] === 'string' ? t('profils.bandeau.page_masquee', { profil: t(`profils.nom.${profilEffectif.value}`) }) : ''))
/** À l'ouverture (session lue après le premier garde) et quand le profil change sur place : une page masquée pour ce profil renvoie au Flash. */
watch(profilEffectif, async (p) => {
  const r = rubriqueDeRoute(route.path)
  if (r !== undefined && r.cle !== 'flash' && accesRubrique(p, r.cle) === 'masque') await navigateTo({ path: '/flash', query: { masquee: r.cle } })
}, { immediate: true })
const revenir = (): void => {
  revenirAMoi()
}
</script>

<template>
  <section
    v-if="profilVu"
    class="bandeau-vue"
    :aria-label="t('profils.bandeau.region')"
  >
    <div class="texte">
      <strong>{{ t('profils.bandeau.texte', { profil: t(`profils.nom.${profilVu}`) }) }}</strong>
      <span>{{ t('profils.bandeau.precision') }}</span>
      <span
        v-if="avis"
        role="status"
      >{{ avis }}</span>
    </div>
    <button
      type="button"
      class="bouton principal"
      @click="revenir"
    >
      {{ t('profils.bandeau.revenir') }}
    </button>
  </section>
</template>

<style scoped>
.bandeau-vue {
  position: sticky; top: 0; z-index: 30; display: flex; align-items: center; gap: 1rem; padding: 0.5rem 1rem;
  background: var(--surface-douce); border-bottom: 2px solid var(--couleur-accent); font-size: 0.875rem;
}
.texte { display: grid; flex: 1; gap: 0.1rem; }
@media (max-width: 56.25rem) { .bandeau-vue { flex-wrap: wrap; } .texte { grid-template-columns: minmax(0, 1fr); } }
</style>
