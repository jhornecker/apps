<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { couleurCellule, niveauGaps, type CarteApi, type CelluleCarte, type ModeCouleur } from '~/utils/capacites'
import { lienFiche } from '~/utils/ids'

/**
 * Les domaines en colonnes, leurs capacités en cellules colorées selon le mode (maquette 09). Une cellule est un lien vers la
 * fiche de la capacité ; la couleur n'est jamais seule : le texte de la cellule dit la couverture, le classement ou les gaps.
 */
const props = defineProps<{ carte: CarteApi; mode: ModeCouleur }>()
const { t } = useI18n()

const aRisque = computed(() => new Set(props.carte.alertes.criticiteARisque.map((a) => a.id)))

const mention = (c: CelluleCarte): string => {
  if (props.mode === 'time') return c.time === null ? t('capacites.sans_classement') : `${c.nbApplications} · ${t(`code.time.${c.time}`)}`
  if (props.mode === 'gaps') return t('capacites.gaps_ouverts', { n: c.gapsOuverts }, c.gapsOuverts)
  if (c.couverture === 'redondante') return t('capacites.applis', { n: c.nbApplications })
  return aRisque.value.has(c.id) && c.time !== null ? `${c.nbApplications} · ${t(`code.time.${c.time}`)}` : String(c.nbApplications)
}
const description = (c: CelluleCarte): string => {
  const base = t(`capacites.legende.couverture.${c.couverture}`)
  if (props.mode === 'time') return `${c.titre} : ${c.time === null ? t('capacites.sans_classement') : t(`code.time.${c.time}`)}`
  if (props.mode === 'gaps') return `${c.titre} : ${t(`capacites.legende.gaps.${niveauGaps(c.gapsOuverts)}`)}`
  return `${c.titre} : ${base}`
}
</script>

<template>
  <div class="domaines">
    <section
      v-for="d in carte.domaines"
      :key="d.id"
      class="domaine"
      :aria-label="d.titre"
    >
      <h3 class="domaine-titre">
        {{ d.titre }}
      </h3>
      <ul class="cellules">
        <li
          v-for="c in d.capacites"
          :key="c.id"
        >
          <NuxtLink
            :to="lienFiche(c.id)"
            class="cellule"
            :class="`cellule--${couleurCellule(mode, c)}`"
            :title="description(c)"
            :aria-label="description(c)"
          >
            <span class="cellule-titre">{{ c.titre }}</span>
            <span class="cellule-mention">{{ mention(c) }}</span>
          </NuxtLink>
        </li>
        <li
          v-if="d.capacites.length === 0"
          class="domaine-vide"
        >
          {{ t('capacites.domaine_vide') }}
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.domaines { display: grid; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); gap: 1rem; align-items: start; }
.domaine { background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre); padding: 1rem; }
.domaine-titre { margin: 0 0 0.75rem; font-size: 0.8125rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--texte-secondaire); }
.cellules { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
.cellule {
  --cellule-couleur: var(--statut-brouillon);
  display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; padding: 0.7rem 0.8rem; border-radius: var(--rayon-petit);
  text-decoration: none; font-weight: 600; font-size: 0.9375rem;
  color: color-mix(in srgb, var(--cellule-couleur) 50%, var(--texte));
  background: color-mix(in srgb, var(--cellule-couleur) 14%, var(--surface));
}
.cellule:hover { background: color-mix(in srgb, var(--cellule-couleur) 24%, var(--surface)); }
.cellule--conforme { --cellule-couleur: var(--statut-conforme); }
.cellule--attente { --cellule-couleur: var(--statut-attente); }
.cellule--ecart { --cellule-couleur: var(--statut-ecart); }
.cellule--derogation { --cellule-couleur: var(--statut-derogation); }
.cellule--brouillon { --cellule-couleur: var(--statut-brouillon); }
.cellule-mention { font-size: 0.8125rem; font-weight: 500; white-space: nowrap; }
.domaine-vide { color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
