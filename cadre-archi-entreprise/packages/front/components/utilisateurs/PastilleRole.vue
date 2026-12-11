<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { positionMenu } from '~/utils/position-menu'
import type { LignePersonneApi, RoleUtilisateur } from '~/utils/utilisateurs'

/**
 * Rôle d'une personne : une pastille qui ouvre le menu des rôles quand le serveur permet le changement (`gestes.changerRole.permis`), sinon
 * une pastille simple. Refusé, le menu ne montre que le rôle actuel et la raison servie (dernier architecte, propre rôle). Sans rôle (« À traiter »),
 * le déclencheur est le bouton « Donner un rôle ». Le composant n'écrit rien : il annonce `choisir`.
 */
const props = defineProps<{ ligne: LignePersonneApi; roles: readonly RoleUtilisateur[]; occupe?: boolean; bouton?: boolean }>()
const emit = defineEmits<{ choisir: [role: RoleUtilisateur]; ouvert: [ouvert: boolean] }>()
const { t } = useI18n()
const ouvert = ref(false)
const racine = ref<HTMLElement | null>(null)
const declencheur = ref<HTMLButtonElement | null>(null)
const menuEl = ref<HTMLElement | null>(null)

const prenom = computed(() => props.ligne.nom.split(/\s+/)[0] ?? props.ligne.nom)
const titre = computed(() => {
  if (props.ligne.moi) return t('utilisateurs.role.menu_moi')
  return t(props.ligne.role === null ? 'utilisateurs.role.menu_donner' : 'utilisateurs.role.menu_autre', { prenom: prenom.value })
})
const geste = computed(() => props.ligne.gestes.changerRole)
const options = computed(() => (geste.value.permis ? props.roles : props.roles.filter((r) => r === props.ligne.role)))
const raison = computed(() => {
  if (geste.value.permis) return ''
  if (geste.value.raison === 'dernier_architecte' && !props.ligne.moi) return t('utilisateurs.geste.raison_dernier_architecte_autre')
  return t(`utilisateurs.geste.raison.${geste.value.raison ?? 'dernier_architecte'}`)
})

/** Position fixe du menu, posée par le CSSOM (la CSP interdit l'attribut `style`) : jamais rognée par un conteneur à défilement. */
const positionner = (): void => {
  const m = menuEl.value
  const d = declencheur.value
  if (!ouvert.value || m === null || d === null) return
  const p = positionMenu(d.getBoundingClientRect(), m.getBoundingClientRect(), { width: window.innerWidth, height: window.innerHeight })
  m.style.top = `${p.top}px`
  m.style.left = `${p.left}px`
}
const fermer = (rendreLeFocus = false): void => {
  ouvert.value = false
  if (rendreLeFocus) declencheur.value?.focus()
}
const defilement = (e: Event): void => {
  if (ouvert.value && !(e.target instanceof Node && menuEl.value?.contains(e.target))) fermer()
}
watch(ouvert, async (o) => {
  emit('ouvert', o)
  if (o) {
    await nextTick()
    positionner()
    window.addEventListener('scroll', defilement, true)
    window.addEventListener('resize', defilement)
  } else {
    window.removeEventListener('scroll', defilement, true)
    window.removeEventListener('resize', defilement)
  }
})
const clicDehors = (e: MouseEvent): void => {
  if (ouvert.value && !racine.value?.contains(e.target as Node | null)) fermer()
}
const clavier = (e: KeyboardEvent): void => {
  if (e.key === 'Escape' && ouvert.value) {
    e.stopPropagation()
    fermer(true)
  }
}
onMounted(() => document.addEventListener('click', clicDehors))
onBeforeUnmount(() => {
  document.removeEventListener('click', clicDehors)
  window.removeEventListener('scroll', defilement, true)
  window.removeEventListener('resize', defilement)
})
const choisir = (role: RoleUtilisateur): void => {
  fermer(true)
  if (role !== props.ligne.role) emit('choisir', role)
}
</script>

<template>
  <span
    ref="racine"
    class="role"
    :class="ligne.role === null ? 'r-aucun' : `r-${ligne.role}`"
    @keydown="clavier"
  >
    <button
      v-if="bouton"
      ref="declencheur"
      type="button"
      class="bouton principal petit"
      aria-haspopup="menu"
      :aria-expanded="ouvert"
      :aria-label="t('utilisateurs.a_traiter.donner_a', { nom: ligne.nom })"
      :disabled="occupe"
      @click="ouvert = !ouvert"
    >
      {{ t('utilisateurs.a_traiter.donner') }}
    </button>
    <button
      v-else
      ref="declencheur"
      type="button"
      class="pastille"
      :class="{ ouvert }"
      aria-haspopup="menu"
      :aria-expanded="ouvert"
      :aria-label="t('utilisateurs.role.changer_pastille', { nom: ligne.nom, role: ligne.role === null ? '' : t(`socle.role.${ligne.role}`) })"
      @click="ouvert = !ouvert"
    >
      {{ ligne.role === null ? '' : t(`socle.role.${ligne.role}`) }}
      <svg
        viewBox="0 0 24 24"
        width="12"
        height="12"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      ><path d="m6 9 6 6 6-6" /></svg>
    </button>
    <div
      v-if="ouvert"
      ref="menuEl"
      class="menu"
      role="menu"
      :aria-label="titre"
    >
      <h4>{{ titre }}</h4>
      <button
        v-for="r in options"
        :key="r"
        type="button"
        role="menuitemradio"
        class="option"
        :class="[`r-${r}`, { courant: r === ligne.role }]"
        :aria-checked="r === ligne.role"
        :disabled="occupe"
        @click.stop="choisir(r)"
      >
        <span class="coche">
          <svg
            v-if="r === ligne.role"
            viewBox="0 0 24 24"
            width="15"
            height="15"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          ><path d="M20 6 9 17l-5-5" /></svg>
        </span>
        <span class="pt" />{{ t(`socle.role.${r}`) }}
      </button>
      <p
        v-if="raison !== ''"
        class="motif"
        role="note"
      >
        <svg
          viewBox="0 0 24 24"
          width="15"
          height="15"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        ><rect
          x="4"
          y="11"
          width="16"
          height="10"
          rx="2"
        /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
        <span>{{ raison }}</span>
      </p>
    </div>
  </span>
</template>

<style scoped>
.role { display: inline-block; --pill-couleur: var(--statut-brouillon); }
.r-architecte { --pill-couleur: var(--couleur-accent); }
.r-decideur { --pill-couleur: var(--statut-nuance); }
.r-responsable_production { --pill-couleur: var(--origine-1); }
.r-porteur { --pill-couleur: var(--origine-6); }
.r-lecteur { --pill-couleur: var(--statut-brouillon); }
.r-aucun { --pill-couleur: var(--statut-attente); }
.pastille {
  display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.1rem 0.5rem 0.1rem 0.65rem; font: inherit; font-size: 0.8125rem; font-weight: 600; line-height: 1.5; white-space: nowrap; cursor: pointer;
  border: 1px solid color-mix(in srgb, var(--pill-couleur) 35%, var(--surface)); border-radius: 999px;
  color: color-mix(in srgb, var(--pill-couleur) 50%, var(--texte)); background: color-mix(in srgb, var(--pill-couleur) 16%, var(--surface));
}
.pastille.ouvert { border-color: var(--pill-couleur); box-shadow: 0 0 0 2px color-mix(in srgb, var(--pill-couleur) 25%, transparent); }
.pastille:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.menu { position: fixed; top: 0; left: 0; z-index: 50; min-width: 17.5rem; margin: 0; padding: 0.35rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre-panneau); }
.menu h4 { margin: 0; padding: 0.4rem 0.65rem 0.3rem; font-size: 0.75rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--texte-secondaire); font-weight: 700; }
.option { display: flex; width: 100%; align-items: center; gap: 0.6rem; padding: 0.45rem 0.65rem; border: 0; border-radius: var(--rayon-petit); background: none; font: inherit; color: var(--texte); text-align: left; cursor: pointer; }
.option:hover:not(:disabled), .option:focus-visible { background: var(--surface-douce); outline: none; }
.option.courant { background: var(--surface-douce); font-weight: 600; }
.coche { width: 1rem; color: var(--couleur-accent); display: grid; }
.pt { width: 0.6rem; height: 0.6rem; border-radius: 50%; background: var(--pill-couleur); }
.motif { display: flex; gap: 0.55rem; margin: 0.3rem 0.25rem 0.2rem; padding: 0.55rem 0.65rem; border-radius: var(--rayon-petit); background: var(--fond); border: 1px dashed var(--bordure-forte); color: var(--texte-secondaire); font-size: 0.8125rem; line-height: 1.4; }
.motif svg { flex: none; margin-top: 1px; }
</style>
