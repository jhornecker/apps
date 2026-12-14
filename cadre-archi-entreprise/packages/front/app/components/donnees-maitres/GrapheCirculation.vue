<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import EditeurSchemaToile from '~/components/schemas/EditeurSchemaToile.vue'
import type { Selection } from '~/composables/useEditeurSchema'
import { CLE_CENTRE, grapheDe, habillageDe, type DonneeMaitre, type RoleFlux } from '~/utils/donnees-maitres-simule'

/**
 * Graphe de circulation d'une donnée maître (UX-E23-F02) : la toile de l'éditeur C1/C2 en lecture seule, habillée (rôle des flux, marque des maîtres).
 * Un clic sur une application ouvre sa fiche.
 */
const props = defineProps<{ donnee: DonneeMaitre }>()
const { t } = useI18n()
const router = useRouter()
const role = (r: RoleFlux): string => t(`donnees_maitres.role.${r}`)
const etat = computed(() => grapheDe(props.donnee, role))
const habillage = computed(() => habillageDe(props.donnee, t('donnees_maitres.maitre.etiquette'), t('donnees_maitres.fiche.centre')))
const selection = ref<Selection>(null)
const choisir = (s: Selection): void => {
  selection.value = s
  if (s?.genre === 'boite' && s.cle !== CLE_CENTRE) void router.push(`/fiches/${s.cle}`)
}
</script>

<template>
  <div class="graphe">
    <aside class="legende">
      <p class="aide">
        {{ t('donnees_maitres.fiche.graphe_aide') }}
      </p>
      <p class="titre">
        {{ t('donnees_maitres.role.titre') }}
      </p>
      <ul>
        <li
          v-for="r in (['cree', 'modifie', 'lit'] as const)"
          :key="r"
        >
          <i :class="['trait', r]" />{{ role(r) }}
        </li>
      </ul>
      <p class="titre">
        {{ t('donnees_maitres.legende_maitre') }}
      </p>
      <ul>
        <li><i class="point unique" />{{ t('donnees_maitres.maitre.legende_unique') }}</li>
        <li><i class="point plusieurs" />{{ t('donnees_maitres.maitre.legende_plusieurs') }}</li>
      </ul>
    </aside>
    <div class="defile">
      <EditeurSchemaToile
        :etat="etat"
        :cadre="null"
        :selection="selection"
        calque="aucun"
        :donnees="{}"
        :retires="[]"
        :flux-retires="[]"
        :ajoutes="new Set<string>()"
        :zoom="1"
        :titre="t('donnees_maitres.fiche.graphe')"
        systeme=""
        lecture-seule
        :habillage="habillage"
        @choisir="choisir"
      />
    </div>
  </div>
</template>

<style scoped>
.graphe { display: grid; gap: 0.75rem; }
.legende { font-size: 0.875rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1.25rem; }
.legende .aide { margin: 0; flex-basis: 100%; color: var(--texte-secondaire); }
.legende .titre { margin: 0; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--texte-secondaire); }
.legende ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 1rem; }
.trait { display: inline-block; width: 1.4rem; height: 0; border-top: 3px solid; margin-right: 0.45rem; vertical-align: middle; }
.trait.cree { border-color: var(--statut-nuance); }
.trait.modifie { border-color: var(--statut-attente); border-top-style: dashed; }
.trait.lit { border-color: var(--couleur-accent); }
.point { display: inline-block; width: 0.7rem; height: 0.7rem; border-radius: 3px; margin-right: 0.45rem; vertical-align: -1px; }
.point.unique { background: var(--statut-conforme); }
.point.plusieurs { background: var(--statut-attente); }
.defile { overflow: auto; background-image: radial-gradient(var(--bordure) 1px, transparent 1px); background-size: 20px 20px; border-radius: var(--rayon-petit); }
</style>
