<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { deplacer, RECHERCHE_MIN } from '~/composables/useRecherche'
import { lienFiche } from '~/utils/ids'

/**
 * Recherche globale de la barre haute, branchée sur Rechercher. Combobox ARIA : flèches pour parcourir, Entrée pour
 * ouvrir, Échap ou sortie du champ pour fermer. Les messages (aide, chargement, erreur) sont hors de la liste.
 */
const { t } = useI18n()
const { texte, resultats, etat, actif, saisir, vider, destination } = useRecherche(useApiObjets().rechercher)
const ouvert = ref(false)
const conteneur = ref<HTMLElement | null>(null)
const base = useId()
const assezLong = computed(() => texte.value.trim().length >= RECHERCHE_MIN)
const aDesResultats = computed(() => assezLong.value && etat.value === 'repos' && resultats.value.length > 0)
/** Le panneau est rendu dès qu'il y a une saisie ; `aria-expanded` suit le rendu réel. */
const visible = computed(() => ouvert.value && texte.value.trim().length > 0)
const message = computed(() => {
  if (!assezLong.value) return t('recherche.aide', { n: RECHERCHE_MIN })
  if (etat.value === 'attente' || etat.value === 'chargement') return t('recherche.chargement')
  if (etat.value === 'erreur') return t('recherche.erreur')
  return resultats.value.length === 0 ? t('recherche.aucun', { texte: texte.value.trim() }) : ''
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
    if (aDesResultats.value) actif.value = deplacer(actif.value, resultats.value.length, e.key === 'ArrowDown' ? 'bas' : 'haut')
    return
  }
  if (e.key === 'Enter') {
    // Un résultat n'est ouvrable que s'il correspond à la saisie courante (pas pendant l'attente ni le chargement).
    const choisi = aDesResultats.value ? resultats.value[actif.value] : undefined
    const direct = destination()
    if (choisi) await aller(lienFiche(choisi.id))
    else if (direct) await aller(direct)
  }
}
const sortie = (e: FocusEvent): void => {
  if (!conteneur.value?.contains(e.relatedTarget as Node | null)) ouvert.value = false
}
</script>

<template>
  <div
    ref="conteneur"
    class="recherche"
    role="search"
    @focusout="sortie"
  >
    <label class="champ">
      <span class="visuel-cache">{{ t('recherche.etiquette') }}</span>
      <input
        type="search"
        role="combobox"
        autocomplete="off"
        aria-autocomplete="list"
        :value="texte"
        :placeholder="t('recherche.placeholder')"
        :aria-expanded="visible && aDesResultats"
        :aria-controls="aDesResultats ? `${base}-liste` : undefined"
        :aria-activedescendant="visible && actif >= 0 ? `${base}-${actif}` : undefined"
        @input="saisir(($event.target as HTMLInputElement).value); ouvert = true"
        @focus="ouvert = true"
        @keydown="clavier"
      >
    </label>
    <div
      v-if="visible"
      class="panneau"
    >
      <p
        v-if="message"
        class="info"
        role="status"
      >
        {{ message }}
      </p>
      <div
        v-if="aDesResultats"
        :id="`${base}-liste`"
        class="liste"
        role="listbox"
        :aria-label="t('recherche.etiquette')"
      >
        <div
          v-for="(r, i) in resultats"
          :id="`${base}-${i}`"
          :key="r.id"
          role="option"
          :aria-selected="i === actif"
          :class="{ actif: i === actif }"
        >
          <NuxtLink
            :to="lienFiche(r.id)"
            class="resultat"
            tabindex="-1"
            @click="ouvert = false; vider()"
          >
            <span class="id">{{ r.code ?? r.id }}</span>
            <span class="titre">{{ r.titre }}</span>
            <Pill
              :type="r.type"
              :code="r.statut"
            />
          </NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.recherche { position: relative; width: min(28rem, 100%); flex: 0 100 28rem; min-width: 8rem; }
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
  box-shadow: var(--ombre-panneau);
}
.info { margin: 0; padding: 0.9rem 1rem; color: var(--texte-secondaire); }
.liste { margin: 0; padding: 0.25rem; }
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
.id {
  font-family: var(--police-mono);
  font-size: 0.875rem;
  padding: 0.05rem 0.4rem;
  border-radius: var(--rayon-petit);
  background: var(--surface-douce);
}
.actif .resultat, .resultat:hover { background: var(--surface-douce); }
.titre { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
