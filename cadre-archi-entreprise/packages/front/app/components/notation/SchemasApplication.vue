<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import IconeExport from '~/components/socle/IconeExport.vue'
import { useFormat } from '~/composables/useFormat'
import { etatAdequation, schemasApplication } from '~/utils/fiches/adequation-simulee'

/**
 * Schémas C1 et C2 portés par l'application (UX-E19) : deux sous-onglets, un schéma à la fois sur toute la largeur, « Ouvrir en grand » en plein écran, export en slide.
 * SIMULÉ en maquette : les schémas sont dessinés ici à partir de l'application ; le serveur les portera (aujourd'hui ils vivent dans l'évaluation datée) et l'export n'est pas joué.
 */
const props = defineProps<{ id: string; titre: string }>()
const { t } = useI18n()
const schemas = computed(() => schemasApplication(props.id, props.titre))
const niveau = ref<'c1' | 'c2'>('c1')
const courant = computed(() => schemas.value.find((s) => s.niveau === niveau.value) ?? schemas.value[0])
const options = computed(() => (['c1', 'c2'] as const).map((n) => ({ cle: n, libelle: t(`adequation.schemas.${n}`) })))
const { date } = useFormat()
/** État du schéma (simulé) : brouillon ou validé ; une contradiction ouverte empêche la validation. Actions immédiates, comme les commandes du serveur. */
const schema = computed(() => etatAdequation(props.id).schema)
const ouvertes = computed(() => schema.value.contradictions.filter((c) => !c.tranchee))
const trancher = (cle: string): void => {
  const c = schema.value.contradictions.find((x) => x.cle === cle)
  if (c) c.tranchee = true
}
const valider = (): void => { schema.value.valide = new Date().toISOString().slice(0, 10) }
const grand = ref(false)
const info = ref('')
</script>

<template>
  <Carte :titre="t('adequation.schemas.titre')">
    <template #action>
      <span class="actions">
        <InterrupteurChoix
          v-model="niveau"
          :options="options"
          :etiquette="t('adequation.schemas.etiquette')"
        />
        <button
          type="button"
          class="bouton petit"
          @click="grand = true"
        >
          {{ t('adequation.symbole.agrandir') }} {{ t('adequation.schemas.grand') }}
        </button>
        <button
          type="button"
          class="bouton-export"
          @click="info = t('adequation.schemas.export_maquette')"
        >
          <IconeExport />
          {{ t('adequation.schemas.slide') }}
        </button>
      </span>
    </template>
    <p class="discret">
      {{ t('adequation.schemas.aide') }}
    </p>
    <div
      v-if="courant"
      class="dessin"
      role="img"
      :aria-label="`${t('adequation.schemas.titre')} ${courant.niveau.toUpperCase()}`"
    >
      <template
        v-for="(b, i) in courant.boites"
        :key="b.cle"
      >
        <span
          v-if="i > 0"
          class="fleche"
          aria-hidden="true"
        >{{ t('adequation.symbole.fleche') }}</span>
        <div
          class="boite"
          :class="{ central: b.central }"
        >
          <b>{{ b.titre }}</b>
          <small v-if="b.sous">{{ b.sous }}</small>
        </div>
      </template>
    </div>
    <div class="etat">
      <Pill
        :libelle="schema.valide ? t('adequation.schemas.etat_valide', { le: date(schema.valide) }) : t('adequation.schemas.etat_brouillon')"
        :couleur="schema.valide ? 'conforme' : 'brouillon'"
      />
      <button
        type="button"
        class="bouton principal petit"
        :disabled="ouvertes.length > 0 || schema.valide !== null"
        :title="ouvertes.length > 0 ? t('adequation.schemas.valider_bloque') : undefined"
        @click="valider"
      >
        {{ t('adequation.schemas.valider') }}
      </button>
    </div>
    <ul
      v-if="schema.contradictions.length > 0"
      class="contradictions"
      :aria-label="t('adequation.schemas.contradictions')"
    >
      <li
        v-for="c in schema.contradictions"
        :key="c.cle"
      >
        <span>{{ c.texte }}</span>
        <Pill
          v-if="c.tranchee"
          :libelle="t('adequation.schemas.tranchee')"
          couleur="conforme"
        />
        <button
          v-else
          type="button"
          class="bouton petit"
          @click="trancher(c.cle)"
        >
          {{ t('adequation.schemas.trancher') }}
        </button>
      </li>
    </ul>
    <p
      v-if="info"
      role="status"
      class="discret"
    >
      {{ info }}
    </p>
    <p class="discret">
      {{ t('adequation.schemas.export_aide') }}
    </p>
    <Dialogue
      v-if="grand && courant"
      :titre="`${t('adequation.schemas.titre')} · ${t(`adequation.schemas.${courant.niveau}`)}`"
      variante="simple"
      largeur="large"
      @ferme="grand = false"
    >
      <div class="dessin grand">
        <template
          v-for="(b, i) in courant.boites"
          :key="b.cle"
        >
          <span
            v-if="i > 0"
            class="fleche"
            aria-hidden="true"
          >{{ t('adequation.symbole.fleche') }}</span>
          <div
            class="boite"
            :class="{ central: b.central }"
          >
            <b>{{ b.titre }}</b>
            <small v-if="b.sous">{{ b.sous }}</small>
          </div>
        </template>
      </div>
      <template #pied>
        <button
          type="button"
          class="bouton"
          @click="grand = false"
        >
          {{ t('adequation.schemas.fermer') }}
        </button>
      </template>
    </Dialogue>
  </Carte>
</template>

<style scoped>
.actions { display: inline-flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.discret { margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.82rem; }
.dessin { display: flex; align-items: center; justify-content: space-evenly; gap: 1rem; padding: 2.2rem 1rem; margin-bottom: 0.7rem; border: 1px dashed var(--bordure-forte); border-radius: var(--rayon); background: repeating-linear-gradient(135deg, transparent 0 8px, color-mix(in srgb, var(--bordure) 60%, transparent) 8px 9px); }
.dessin.grand { padding: 4rem 1.5rem; }
.boite { display: grid; gap: 0.2rem; padding: 0.7rem 1.2rem; border: 2px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); text-align: center; }
.boite.central { padding: 1.1rem 1.8rem; background: var(--surface-douce); }
.boite small { color: var(--texte-secondaire); }
.etat { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.6rem; }
.contradictions { list-style: none; margin: 0 0 0.7rem; padding: 0; display: grid; gap: 0.4rem; font-size: 0.85rem; }
.contradictions li { display: flex; align-items: center; justify-content: space-between; gap: 0.8rem; padding: 0.45rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 6%, var(--surface)); }
.fleche { color: var(--texte-secondaire); font-size: 1.3rem; }
.bouton-export { display: inline-flex; align-items: center; gap: 0.4rem; cursor: pointer; font: inherit; font-size: 0.85rem; font-weight: 600; padding: 0.35rem 0.75rem; border: 1.5px solid var(--couleur-export, #0e7c86); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-export, #0e7c86); }
.bouton-export:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>
