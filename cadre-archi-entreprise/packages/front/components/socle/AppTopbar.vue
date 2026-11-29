<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import type { ElementFil } from '~/utils/menu'

/** Barre haute : fil d'Ariane et titre, recherche globale, thème, utilisateur et rôle. */
defineProps<{ titre: string; fil?: readonly ElementFil[] }>()
const { t } = useI18n()
const { etat } = useSession()
const initiales = computed(() =>
  (etat.value.nom ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m.charAt(0).toUpperCase())
    .join(''),
)
const roleLibelle = computed(() => {
  const r = etat.value.roles[0]
  return r !== undefined && ['architecte', 'decideur', 'porteur', 'lecteur'].includes(r) ? t(`socle.role.${r}`) : ''
})
</script>

<template>
  <header class="barre">
    <div class="titres">
      <nav
        v-if="fil && fil.length > 0"
        :aria-label="t('socle.fil')"
        class="fil"
      >
        <template
          v-for="e in fil"
          :key="e.libelle"
        >
          <NuxtLink
            v-if="e.to"
            :to="e.to"
          >{{ e.libelle }}</NuxtLink>
          <span v-else>{{ e.libelle }}</span>
          <span aria-hidden="true"> / </span>
        </template>
      </nav>
      <h1 class="titre">
        {{ titre }}
      </h1>
    </div>
    <RechercheGlobale />
    <BasculeTheme />
    <div class="utilisateur">
      <template v-if="etat.connecte">
        <span class="qui">
          <span class="nom">{{ etat.nom ?? t('socle.session.inconnu') }}</span>
          <span
            v-if="roleLibelle"
            class="role"
          >{{ roleLibelle }}</span>
        </span>
        <span
          class="avatar"
          role="img"
          :aria-label="t('socle.session.compte', { nom: etat.nom ?? '' })"
        >{{ initiales }}</span>
      </template>
      <a
        v-else-if="etat.chargee"
        href="/auth/connexion"
      >{{ t('socle.session.connexion') }}</a>
    </div>
  </header>
</template>

<style scoped>
.barre {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  min-height: var(--barre-hauteur);
  padding: 0.6rem 2rem;
  background: var(--surface);
  border-bottom: 1px solid var(--bordure);
}
.titres { display: flex; align-items: baseline; gap: 0.5rem; flex: 1; min-width: 0; }
.fil { color: var(--texte-secondaire); white-space: nowrap; }
.fil a { color: inherit; text-decoration: none; }
.titre { margin: 0; font-size: 1.25rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.utilisateur { display: flex; align-items: center; gap: 0.6rem; }
.qui { display: grid; text-align: right; line-height: 1.2; }
.role { font-size: 0.8125rem; color: var(--texte-secondaire); }
.avatar {
  display: inline-grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  background: var(--couleur-accent);
  color: var(--couleur-sur-accent);
  font-weight: 600;
  font-size: 0.875rem;
}
</style>
