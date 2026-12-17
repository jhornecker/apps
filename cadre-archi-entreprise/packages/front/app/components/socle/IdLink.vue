<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiEnjeux } from '~/api/enjeux'
import { chargerCodesEnjeux, codeEnjeuAffiche, titreEnjeuNonRattache } from '~/composables/useCodesEnjeux'
import { useTitreAvecLibelles } from '~/composables/useTitresObjets'
import { estId, lienFiche } from '~/utils/ids'

/**
 * Tout ID cité est un lien vers sa fiche. Un texte qui n'est pas un ID reste du texte (jamais un lien mort).
 * `titre` : le libellé de l'objet, quand l'écran le connaît (on n'affiche pas un ID seul s'il a un libellé) ; il passe sur
 * deux lignes au plus, et l'infobulle le donne en entier.
 */
const props = defineProps<{ id: string; titre?: string | undefined; enLigne?: boolean; /** En-tête de fiche : l'identifiant seul (code d'enjeu ou ID), sans « à rattacher » ni titre, pour que le titre de la fiche reste à sa place. */ seul?: boolean }>()
const { t } = useI18n()
/** Le client d'API se prend ici, dans le `setup` ; sans transport (aperçu isolé, test), l'enjeu garde son identifiant. */
const apiDe = (): ReturnType<typeof useApiEnjeux> | undefined => {
  try { return useApiEnjeux() } catch { return undefined }
}
const apiEnjeux = props.id.startsWith('ENJ-') ? apiDe() : undefined
const valide = computed(() => estId(props.id))
/** Un enjeu se montre par son code hiérarchique (S1, O1.1) quand le serveur l'a donné ; l'identifiant technique reste dans l'infobulle et le lien. */
const estEnjeu = computed(() => props.id.startsWith('ENJ-'))
const nonRattache = computed(() => props.seul !== true && estEnjeu.value && codeEnjeuAffiche(props.id) === undefined && titreEnjeuNonRattache(props.id) !== undefined)
const affiche = computed(() => (nonRattache.value ? t('enjeux.a_rattacher_court') : estEnjeu.value ? (codeEnjeuAffiche(props.id) ?? props.id) : props.id))
/** Un enjeu non rattaché se montre par son titre suivi de « à rattacher », jamais par ENJ-xx. */
const titreBrut = computed(() => props.titre ?? (nonRattache.value ? titreEnjeuNonRattache(props.id) : undefined) ?? '')
const titreComplet = useTitreAvecLibelles(() => props.id, () => titreBrut.value)
const libelle = computed(() => (titreBrut.value === '' ? undefined : titreComplet.value))
const bulle = computed(() => (affiche.value !== props.id ? `${props.titre === undefined ? '' : `${props.titre} · `}${t('enjeux.identifiant_technique', { id: props.id })}` : undefined))
onMounted(() => { if (estEnjeu.value) if (apiEnjeux !== undefined) void chargerCodesEnjeux(() => apiEnjeux.lireArbreEnjeux()) })
</script>

<template>
  <span
    v-if="libelle"
    class="ref"
    :class="{ 'en-ligne': enLigne }"
    :title="bulle ?? `${id} · ${libelle}`"
  >
    <NuxtLink
      v-if="valide"
      :to="lienFiche(id)"
      class="id-link"
      :class="{ 'code-enjeu': affiche !== id }"
    >{{ affiche }}</NuxtLink>
    <span
      v-else
      class="id-texte"
    >{{ id }}</span>
    <span class="id-libelle">{{ libelle }}</span>
  </span>
  <NuxtLink
    v-else-if="valide"
    :to="lienFiche(id)"
    class="id-link"
    :class="{ 'code-enjeu': affiche !== id }"
    :title="bulle"
  >{{ affiche }}</NuxtLink>
  <span
    v-else
    class="id-texte"
  >{{ id }}</span>
</template>

<style scoped>
/* Le « O » de « O1.1 » se lisait comme un zéro en police proportionnelle : les codes d'enjeu passent en police à chasse fixe. */
.code-enjeu { font-family: var(--police-mono); }
.ref.en-ligne { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0.1rem 0.5rem; max-width: none; }
.ref.en-ligne .id-libelle { display: inline; font-size: inherit; line-clamp: unset; }
.ref { display: inline-grid; gap: 0.2rem; justify-items: start; max-width: 11rem; }
.id-libelle {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  white-space: normal;
  font-size: 0.8125rem;
  line-height: 1.25;
  font-weight: 400;
  color: var(--texte);
}
.id-link,
.id-texte {
  font-family: var(--police-mono);
  font-size: 0.875em;
  display: inline-flex;
  align-items: center;
  min-height: 1.5rem;
  padding: 0.05rem 0.4rem;
  border-radius: var(--rayon-petit);
  background: var(--surface-douce);
  color: var(--texte);
  text-decoration: none;
  white-space: nowrap;
}
.id-link:hover {
  color: var(--couleur-accent);
  text-decoration: underline;
}
</style>
