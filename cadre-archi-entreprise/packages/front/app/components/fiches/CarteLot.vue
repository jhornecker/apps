<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import PastilleEditable from '~/components/socle/PastilleEditable.vue'
import DatesLot from './DatesLot.vue'
import type { ChoixEquipeApi, EquipeLueApi } from '~/utils/equipes'
import { couleurStatutLot, dependances, LIVRABLES_VISIBLES, livrablesDe, type LotInitApi } from '~/utils/lots'
import type { ChampsLot } from '~/api/roadmap.types'

/**
 * Carte d'un lot dans la frise : identifiant, statut (modifiable si le serveur l'autorise), nom, taille, cinq livrables au plus
 * (« + N autres » ouvre la liste complète), puis deux colonnes de dépendances : « dépend de » (flèche verte) et « requis par »
 * (flèche rouge). Modifier, supprimer et ajouter une dépendance se font depuis la carte.
 */
const props = defineProps<{ lot: LotInitApi; modifiable: boolean; occupe: boolean; requisPar: readonly string[]; trimestres: readonly string[]; choix: readonly ChoixEquipeApi[]; equipeInitiative: EquipeLueApi | null; demarrageInitiative: string | null; reste?: number | undefined; dureeInitiative?: number | null | undefined }>()
const emit = defineEmits<{
  statut: [vers: string]
  modifier: []
  supprimer: []
  livrables: []
  alertes: []
  dates: [champs: ChampsLot]
  ajouter: [sens: 'depend_de' | 'requis_par']
}>()
const { t, te } = useI18n()

const livrables = computed(() => livrablesDe(props.lot))
const visibles = computed(() => livrables.value.slice(0, LIVRABLES_VISIBLES))
const autres = computed(() => livrables.value.length - visibles.value.length)
const nbAlertes = computed(() => props.lot.alertes.length + (props.lot.alertesDependances ?? []).length)
const options = computed(() => props.lot.statutsAtteignables.map((s) => ({ valeur: s, libelle: t(`lots.statut.${s}`), couleur: couleurStatutLot(s) })))
const criticite = (c: string): string => (te(`lots.criticite.${c}`) ? t(`lots.criticite.${c}`) : c)
const numero = (id: string): string => id.slice(id.lastIndexOf('-') + 1)
</script>

<template>
  <li
    class="carte"
    :class="`carte--${couleurStatutLot(lot.statut)}`"
  >
    <header>
      <code class="id">{{ numero(lot.id) }}</code>
      <PastilleEditable
        :couleur="couleurStatutLot(lot.statut)"
        :libelle="t(`lots.statut.${lot.statut}`)"
        :options="modifiable ? options : []"
        :etiquette="`${t('lots.action.changer_statut')} : ${t(`lots.statut.${lot.statut}`)}`"
        :menu="t('lots.action.menu')"
        :occupe="occupe"
        @choisi="emit('statut', $event)"
      />
      <span
        v-if="modifiable"
        class="gestes"
      >
        <button
          type="button"
          class="geste"
          :aria-label="`${t('lots.action.modifier')} ${lot.id}`"
          :title="t('lots.action.modifier')"
          @click="emit('modifier')"
        >
          {{ t('lots.glyphe.modifier') }}
        </button>
        <button
          v-if="lot.supprimable"
          type="button"
          class="geste"
          :disabled="occupe"
          :aria-label="`${t('lots.action.supprimer')} ${lot.id}`"
          :title="t('lots.action.supprimer')"
          @click="emit('supprimer')"
        >
          {{ t('lots.glyphe.supprimer') }}
        </button>
      </span>
    </header>

    <h4>
      {{ lot.titre }}
      <button
        v-if="nbAlertes > 0"
        type="button"
        class="alerte"
        :aria-label="t('lots.alertes.ouvrir', { n: nbAlertes })"
        :title="t('lots.alertes.ouvrir', { n: nbAlertes })"
        @click="emit('alertes')"
      >
        {{ t('lots.glyphe.alerte') }} {{ nbAlertes }}
      </button>
    </h4>
    <DatesLot
      :lot="lot"
      :modifiable="modifiable"
      :occupe="occupe"
      :trimestres="trimestres"
      :choix="choix"
      :equipe-initiative="equipeInitiative"
      :demarrage-initiative="demarrageInitiative"
      :reste="reste"
      :duree-initiative="dureeInitiative"
      @modifier="emit('dates', $event)"
    />

    <section :aria-label="t('lots.carte.livrables')">
      <h5>{{ t('lots.carte.livrables') }}</h5>
      <ul
        v-if="visibles.length > 0"
        class="livrables"
      >
        <li
          v-for="(l, i) in visibles"
          :key="i"
        >
          {{ l }}
        </li>
      </ul>
      <p
        v-else
        class="aucune"
      >
        {{ t('lots.carte.sans_livrable') }}
      </p>
      <button
        v-if="autres > 0"
        type="button"
        class="autres"
        @click="emit('livrables')"
      >
        {{ t('lots.carte.autres', { n: autres }) }}
      </button>
    </section>

    <div class="deps">
      <section
        class="col col--entrant"
        :aria-label="t('lots.carte.depend_de')"
      >
        <h5>
          <span aria-hidden="true">{{ t('lots.glyphe.entrant') }}</span> {{ t('lots.carte.depend_de') }}
          <BoutonPlus
            v-if="modifiable"
            petit
            :libelle="t('lots.ajout_rapide.libelle_depend_de', { lot: lot.id })"
            @click="emit('ajouter', 'depend_de')"
          />
        </h5>
        <ul v-if="dependances(lot).length > 0">
          <li
            v-for="d in dependances(lot)"
            :key="d.cible"
          >
            <IdLink :id="d.cible" />
            <span class="meta">{{ criticite(d.criticite) }}</span>
          </li>
        </ul>
        <p
          v-else
          class="aucune"
        >
          {{ t('lots.carte.aucune') }}
        </p>
      </section>
      <section
        class="col col--sortant"
        :aria-label="t('lots.carte.requis_par')"
      >
        <h5>
          <span aria-hidden="true">{{ t('lots.glyphe.sortant') }}</span> {{ t('lots.carte.requis_par') }}
          <BoutonPlus
            v-if="modifiable"
            petit
            :libelle="t('lots.ajout_rapide.libelle_requis_par', { lot: lot.id })"
            @click="emit('ajouter', 'requis_par')"
          />
        </h5>
        <ul v-if="requisPar.length > 0">
          <li
            v-for="s in requisPar"
            :key="s"
          >
            <IdLink :id="s" />
          </li>
        </ul>
        <p
          v-else
          class="aucune"
        >
          {{ t('lots.carte.aucune') }}
        </p>
      </section>
    </div>
  </li>
</template>

<style scoped>
.carte {
  --carte-couleur: var(--statut-brouillon);
  display: grid; align-content: start; gap: 0.5rem; padding: 0.75rem 1rem; list-style: none; min-width: 15rem;
  border: 1px solid var(--bordure); border-top: 4px solid var(--carte-couleur); border-radius: var(--rayon); background: var(--surface);
}
.carte--conforme { --carte-couleur: var(--statut-conforme); }
.carte--attente { --carte-couleur: var(--statut-attente); }
.carte--ecart { --carte-couleur: var(--statut-ecart); }
.carte--nuance { --carte-couleur: var(--statut-nuance); }
header { display: flex; gap: 0.5rem; align-items: center; }
.gestes { margin-left: auto; display: flex; gap: 0.25rem; }
.geste { font: inherit; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; padding: 0.1rem 0.4rem; }
h4 { margin: 0; font-size: 1.0625rem; display: flex; gap: 0.5rem; align-items: baseline; flex-wrap: wrap; }
h5 { margin: 0 0 0.25rem; font-size: 0.8125rem; color: var(--texte-secondaire); display: flex; gap: 0.4rem; align-items: center; }
.alerte { font: inherit; font-size: 0.8125rem; border: 1px solid var(--statut-ecart); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); cursor: pointer; padding: 0 0.4rem; }
.aucune, .meta { margin: 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.2rem; }
@media (max-width: 56.25rem) { ul { grid-template-columns: minmax(0, 1fr); } }
.livrables li { padding-left: 0.75rem; position: relative; }
.livrables li::before { content: ''; position: absolute; left: 0; top: 0.55em; width: 0.3rem; height: 0.3rem; border-radius: 50%; background: var(--carte-couleur); }
.autres { font: inherit; margin-top: 0.25rem; border: 1px dashed var(--bordure); border-radius: var(--rayon-petit); background: transparent; color: var(--couleur-accent); cursor: pointer; }
.deps { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; padding-top: 0.5rem; border-top: 1px solid var(--bordure); }
.col--entrant h5 { color: color-mix(in srgb, var(--statut-conforme) 70%, var(--texte)); }
.col--sortant h5 { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.meta { margin-left: 0.3rem; }
</style>
