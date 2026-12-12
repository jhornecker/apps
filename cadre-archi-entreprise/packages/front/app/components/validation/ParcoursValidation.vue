<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EtapeParcoursApi, PorteApi } from '~/utils/validation'

/**
 * Parcours de validation (maquette 10) : idée, porte A (losange), avant-projet, porte B (losange), construction, livrée. Losange plein
 * si la porte est franchie, vide sinon ; point plein pour une étape faite, anneau pour l'étape en cours. Tout vient du serveur.
 */
const props = defineProps<{ parcours: readonly EtapeParcoursApi[]; portes: readonly PorteApi[]; maturite: string }>()
const { t, d } = useI18n()

const porteDe = (code: string): PorteApi | undefined => props.portes.find((p) => `porte_${p.code}` === code)
const estPorte = (code: string): boolean => code === 'porte_a' || code === 'porte_b'

const date = (iso: string): string => d(new Date(`${iso}T00:00:00`), 'court')

const sousTitre = (e: EtapeParcoursApi): string => {
  const p = porteDe(e.code)
  if (p !== undefined) {
    if (p.etat === 'franchie' && p.franchieLe !== null) return t('validation.parcours.franchie', { date: date(p.franchieLe) })
    if (p.etat === 'ajournee' && p.franchieLe !== null) return t('validation.parcours.ajournee', { date: date(p.franchieLe) })
    if (p.etat === 'refusee' && p.franchieLe !== null) return t('validation.parcours.refusee', { date: date(p.franchieLe) })
    if (p.prevue !== null) return t('validation.parcours.prevue', { date: date(p.prevue) })
    return t('validation.parcours.a_preparer')
  }
  if (e.code === 'avant_projet' && e.etat === 'courant') {
    const b = props.portes.find((x) => x.code === 'b')
    return b === undefined ? '' : t('validation.parcours.avant_projet_en_cours', { pourcent: b.score.pourcent })
  }
  return ''
}
const detailPorte = (e: EtapeParcoursApi): string => {
  const p = porteDe(e.code)
  if (p === undefined) return ''
  if (p.decision !== null) {
    let issue = ''
    if (p.issue !== null) {
      const libelle = t(`validation.porte.issue.${p.issue}`)
      issue = ` · ${libelle}`
    }
    return `${p.decision}${issue}`
  }
  return p.prevue === null ? '' : t(`validation.porte.instance.${p.instance}`)
}
const libelleMaturite = computed(() => t('validation.confiance.phrase', { valeur: t(`validation.confiance.${props.maturite}`) }))
</script>

<template>
  <div class="parcours">
    <p class="confiance">
      {{ libelleMaturite }}
    </p>
    <ol
      class="etapes"
      :aria-label="t('validation.parcours.etapes')"
    >
      <li
        v-for="e in parcours"
        :key="e.code"
        class="etape"
        :class="[`etape--${e.etat}`, { 'etape--porte': estPorte(e.code) }]"
        :aria-current="e.etat === 'courant' ? 'step' : undefined"
      >
        <span
          class="marque"
          :class="{ losange: estPorte(e.code), plein: estPorte(e.code) ? porteDe(e.code)?.etat === 'franchie' : e.etat === 'fait' }"
          aria-hidden="true"
        />
        <strong>{{ t(`validation.parcours.${e.code}`) }}</strong>
        <span class="sous">{{ sousTitre(e) }}</span>
        <span
          v-if="detailPorte(e)"
          class="detail"
        >{{ detailPorte(e) }}</span>
        <span class="sr">{{ t(`validation.parcours.${e.etat}`) }}</span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.confiance { margin: 0 0 0.75rem; text-align: right; color: var(--texte-secondaire); font-size: 0.875rem; }
.etapes { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.5rem; }
.etape { position: relative; display: grid; justify-items: center; gap: 0.2rem; text-align: center; padding-top: 0.25rem; }
.etape::before { content: ''; position: absolute; top: 0.85rem; left: -50%; width: 100%; height: 3px; background: var(--bordure); z-index: 0; }
.etape:first-child::before { display: none; }
.etape--fait::before, .etape--courant::before { background: var(--couleur-accent); }
.marque { position: relative; z-index: 1; width: 0.95rem; height: 0.95rem; border-radius: 50%; border: 2px solid var(--bordure); background: var(--surface); }
.etape--fait .marque, .etape--courant .marque { border-color: var(--couleur-accent); }
.marque.plein { background: var(--couleur-accent); }
.etape--courant .marque { box-shadow: 0 0 0 4px color-mix(in srgb, var(--couleur-accent) 20%, transparent); }
.marque.losange { border-radius: 2px; transform: rotate(45deg); border-color: var(--statut-attente); }
.marque.losange.plein { background: var(--statut-conforme); border-color: var(--statut-conforme); }
.sous, .detail { font-size: 0.8125rem; color: var(--texte-secondaire); }
.detail { padding: 0 0.4rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 720px) { .etapes { grid-template-columns: repeat(2, minmax(0, 1fr)); } .etape::before { display: none; } }
</style>
