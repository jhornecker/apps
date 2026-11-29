<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RECHERCHE_MIN } from '~/composables/useRecherche'
import { lienFiche } from '~/utils/ids'

/** Recherche globale de la barre haute, branchée sur Rechercher. Flèches pour parcourir, Entrée pour ouvrir, Échap pour fermer. */
const { t } = useI18n()
const { texte, resultats, etat, saisir, vider, destination } = useRecherche(useApi().lire)
const ouvert = ref(false)
const actif = ref(-1)
const base = useId()

watch(resultats, () => {
  actif.value = -1
})
const aller = async (chemin: string): Promise<void> => {
  ouvert.value = false
  vider()
  await navigateTo(chemin)
}
const clavier = async (e: KeyboardEvent): Promise<void> => {
  if (e.key === 'Escape') {
    ouvert.value = false
    return
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    ouvert.value = true
    const n = resultats.value.length
    if (n > 0) actif.value = (actif.value + (e.key === 'ArrowDown' ? 1 : -1) + n) % n
    return
  }
  if (e.key === 'Enter') {
    const choisi = resultats.value[actif.value]
    const direct = destination()
    if (choisi) await aller(lienFiche(choisi.id))
    else if (direct) await aller(direct)
  }
}
const lien = (id: string): string => lienFiche(id)
</script>

<template>
  <div
    class="recherche"
    role="search"
  >
    <label class="champ">
      <span class="visuel-cache">{{ t('recherche.etiquette') }}</span>
      <input
        type="search"
        role="combobox"
        autocomplete="off"
        :value="texte"
        :placeholder="t('recherche.placeholder')"
        :aria-expanded="ouvert"
        :aria-controls="`${base}-liste`"
        :aria-activedescendant="actif >= 0 ? `${base}-${actif}` : undefined"
        @input="saisir(($event.target as HTMLInputElement).value); ouvert = true"
        @focus="ouvert = true"
        @keydown="clavier"
      >
    </label>
    <div
      v-if="ouvert && texte.trim().length > 0"
      :id="`${base}-liste`"
      class="panneau"
      role="listbox"
      :aria-label="t('recherche.etiquette')"
    >
      <p
        v-if="texte.trim().length < RECHERCHE_MIN"
        class="info"
      >
        {{ t('recherche.aide', { n: RECHERCHE_MIN }) }}
      </p>
      <p
        v-else-if="etat === 'chargement'"
        class="info"
        role="status"
      >
        {{ t('recherche.chargement') }}
      </p>
      <p
        v-else-if="etat === 'erreur'"
        class="info"
        role="alert"
      >
        {{ t('recherche.erreur') }}
      </p>
      <p
        v-else-if="resultats.length === 0"
        class="info"
      >
        {{ t('recherche.aucun', { texte: texte.trim() }) }}
      </p>
      <ul
        v-else
        class="liste"
      >
        <li
          v-for="(r, i) in resultats"
          :id="`${base}-${i}`"
          :key="r.id"
          role="option"
          :aria-selected="i === actif"
          :class="{ actif: i === actif }"
        >
          <NuxtLink
            :to="lien(r.id)"
            class="resultat"
            @click="ouvert = false; vider()"
          >
            <IdLink :id="r.id" />
            <span class="titre">{{ r.titre }}</span>
            <Pill
              :type="r.type"
              :code="r.statut"
            />
          </NuxtLink>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.recherche { position: relative; width: min(28rem, 100%); }
.champ { display: block; }
input {
  font: inherit;
  width: 100%;
  padding: 0.55rem 0.9rem;
  border: 1px solid var(--bordure);
  border-radius: var(--rayon);
  background: var(--fond);
  color: var(--texte);
}
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.panneau {
  position: absolute;
  z-index: 10;
  top: calc(100% + 0.4rem);
  left: 0;
  right: 0;
  max-height: 24rem;
  overflow-y: auto;
  background: var(--surface);
  border: 1px solid var(--bordure);
  border-radius: var(--rayon);
  box-shadow: 0 8px 24px rgb(16 24 40 / 14%);
}
.info { margin: 0; padding: 0.9rem 1rem; color: var(--texte-secondaire); }
.liste { list-style: none; margin: 0; padding: 0.25rem; }
.resultat {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.6rem;
  border-radius: var(--rayon-petit);
  color: var(--texte);
  text-decoration: none;
}
.actif .resultat, .resultat:hover { background: var(--surface-douce); }
.titre { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
