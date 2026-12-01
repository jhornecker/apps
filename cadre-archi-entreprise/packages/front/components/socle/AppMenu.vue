<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { rubriquesVisibles, type Rubrique } from '~/utils/menu'

/** Menu latéral : rubriques et badges de la spec ; en pied, l'état du LLM et de l'index (tirets tant qu'aucune route ne les expose). */
const { t } = useI18n()
const { badges } = useBadges()
const { actives } = useExtensions()
const route = useRoute()
const { etat: session } = useSession()
const groupe = (g: Rubrique['groupe']) => rubriquesVisibles(actives.value, session.value.roles).filter((r) => r.groupe === g)
const actif = (r: Rubrique): boolean => route.path === r.route || route.path.startsWith(`${r.route}/`)
const badgeDe = (r: Rubrique) => (r.badge ? badges.value[r.badge] : undefined)
</script>

<template>
  <nav
    class="menu"
    :aria-label="t('navigation.menu')"
  >
    <div class="marque">
      <p class="nom">
        {{ t('commun.application.nom').slice(0, -2) }}<span class="nom-accent">{{ t('commun.application.nom').slice(-2) }}</span>
      </p>
      <p class="accroche">
        {{ t('commun.application.sous_titre') }}
      </p>
    </div>
    <ul class="rubriques">
      <li
        v-for="r in groupe('principal')"
        :key="r.cle"
      >
        <NuxtLink
          :to="r.route"
          class="entree"
          :class="{ actif: actif(r) }"
          :aria-current="actif(r) ? 'page' : undefined"
        >
          <span>{{ t(`navigation.${r.cle}`) }}</span>
          <span
            v-if="badgeDe(r)"
            class="badge"
            :class="{ alerte: badgeDe(r)?.alerte }"
            :title="badgeDe(r)?.alerte ? t('navigation.badge_alerte', { n: badgeDe(r)?.valeur }) : undefined"
          >{{ badgeDe(r)?.valeur }}</span>
        </NuxtLink>
      </li>
    </ul>
    <template v-if="groupe('extension').length > 0">
      <p class="titre-groupe">
        {{ t('navigation.extension_architecture') }}
      </p>
      <ul class="rubriques">
        <li
          v-for="r in groupe('extension')"
          :key="r.cle"
        >
          <NuxtLink
            :to="r.route"
            class="entree"
            :class="{ actif: actif(r) }"
            :aria-current="actif(r) ? 'page' : undefined"
          >
            <span>{{ t(`navigation.${r.cle}`) }}</span>
            <span
              v-if="badgeDe(r)"
              class="badge"
              :class="{ alerte: badgeDe(r)?.alerte }"
              :title="badgeDe(r)?.alerte ? t('navigation.badge_alerte', { n: badgeDe(r)?.valeur }) : undefined"
            >{{ badgeDe(r)?.valeur }}</span>
          </NuxtLink>
        </li>
      </ul>
    </template>
    <template v-if="groupe('extension_capacite').length > 0">
      <p class="titre-groupe">
        {{ t('navigation.extension_capacite') }}
      </p>
      <ul class="rubriques">
        <li
          v-for="r in groupe('extension_capacite')"
          :key="r.cle"
        >
          <NuxtLink
            :to="r.route"
            class="entree"
            :class="{ actif: actif(r) }"
            :aria-current="actif(r) ? 'page' : undefined"
          >
            <span>{{ t(`navigation.${r.cle}`) }}</span>
            <span
              v-if="badgeDe(r)"
              class="badge"
              :class="{ alerte: badgeDe(r)?.alerte }"
              :title="badgeDe(r)?.alerte ? t('navigation.badge_alerte', { n: badgeDe(r)?.valeur }) : undefined"
            >{{ badgeDe(r)?.valeur }}</span>
          </NuxtLink>
        </li>
      </ul>
    </template>
    <p class="titre-groupe">
      {{ t('navigation.configuration') }}
    </p>
    <ul class="rubriques">
      <li
        v-for="r in groupe('configuration')"
        :key="r.cle"
      >
        <NuxtLink
          :to="r.route"
          class="entree"
          :class="{ actif: actif(r) }"
          :aria-current="actif(r) ? 'page' : undefined"
        >
          <span>{{ t(`navigation.${r.cle}`) }}</span>
        </NuxtLink>
      </li>
    </ul>
    <div class="pied">
      <p>{{ t('navigation.pied_llm', { valeur: t('navigation.pied_inconnu') }) }}</p>
      <p>{{ t('navigation.pied_index', { valeur: t('navigation.pied_inconnu') }) }}</p>
    </div>
  </nav>
</template>

<style scoped>
.menu {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 1.5rem 1.1rem 1rem;
  background: var(--surface);
  border-right: 1px solid var(--bordure);
  overflow-y: auto;
}
.marque { margin-bottom: 1.5rem; padding: 0 0.5rem; }
.nom { margin: 0; font-size: 1.5rem; font-weight: 700; }
.nom-accent { color: var(--couleur-accent); }
.accroche { margin: 0; font-size: 0.875rem; color: var(--texte-secondaire); }
.rubriques { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.2rem; }
.entree {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.6rem 0.75rem;
  border-radius: var(--rayon);
  color: var(--texte);
  text-decoration: none;
}
.entree:hover { background: var(--surface-douce); }
.entree.actif { background: var(--surface-douce); color: var(--couleur-accent); font-weight: 600; }
.badge {
  min-width: 1.6rem;
  padding: 0 0.45rem;
  border-radius: 999px;
  text-align: center;
  font-size: 0.8125rem;
  color: var(--texte-secondaire);
  background: var(--fond);
}
.badge.alerte { background: var(--statut-ecart); color: var(--couleur-sur-statut); font-weight: 600; }
.titre-groupe {
  margin: 1.5rem 0 0.5rem;
  padding: 1rem 0.75rem 0;
  border-top: 1px solid var(--bordure);
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--texte-secondaire);
}
.pied { margin-top: auto; padding: 1rem 0.5rem 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.pied p { margin: 0; }
</style>
