<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EtapeParcoursApi } from '~/utils/validation'
import type { RevueApi, RevuesApi } from '~/api/revues.types'
import { estTranchee, listeDe, codesLots } from '~/utils/revues-engagement'

/**
 * Parcours de validation (maquette 10) : idée, porte A (losange), avant-projet, porte B (losange), construction, livrée. Losange plein
 * si la porte est franchie, vide sinon ; point plein pour une étape faite, anneau pour l'étape en cours. Tout vient du serveur : l'état de chaque porte est celui de sa revue
 * (`lireRevues`), la porte B dit son périmètre, la construction compte les revues intermédiaires (UX-E21-R6).
 */
/** `marquerIci` : l'étape en cours porte la bulle « Vous êtes ici » (frise de la synthèse, UX-E20) ; `sansConfiance` masque la phrase de confiance du chiffrage. */
const props = defineProps<{ parcours: readonly EtapeParcoursApi[]; revues: RevuesApi; maturite: string; marquerIci?: boolean; sansConfiance?: boolean }>()
const { t, d, locale } = useI18n()

const revueDe = (code: string): RevueApi | undefined => props.revues.revues.find((r) => `porte_${r.type}` === code)
const intermediaires = computed(() => props.revues.revues.filter((r) => r.type === 'intermediaire'))
/**
 * Porte jamais passée alors que l'initiative est déjà plus loin (en réalisation, livrée) : elle reste sur la frise, grisée et sans statut
 * (décision du porteur, 13 décembre 2026). Une porte tranchée garde son état.
 */
const ignoree = (e: EtapeParcoursApi): boolean => {
  if (e.code !== 'porte_a' && e.code !== 'porte_b') return false
  const r = revueDe(e.code)
  if (r !== undefined && estTranchee(r)) return false
  const rang = props.parcours.findIndex((x) => x.code === e.code)
  const courant = props.parcours.findIndex((x) => x.etat === 'courant')
  return courant > rang
}
const estPorte = (code: string): boolean => code === 'porte_a' || code === 'porte_b'
const franchie = (code: string): boolean => revueDe(code)?.etat === 'franchie'

const date = (iso: string): string => d(new Date(`${iso}T00:00:00`), 'court')

const sousTitre = (e: EtapeParcoursApi): string => {
  const r = revueDe(e.code)
  if (estPorte(e.code)) {
    if (r !== undefined && estTranchee(r) && r.trancheeLe !== null) return t(`revue.parcours.${r.etat}`, { date: date(r.trancheeLe) })
    if (r?.seance) return t('validation.parcours.prevue', { date: date(r.seance.date) })
    return t('validation.parcours.a_preparer')
  }
  if (e.code === 'avant_projet' && e.etat === 'courant') {
    const b = props.revues.revues.find((x) => x.type === 'b' && !estTranchee(x))
    return b === undefined ? '' : t('validation.parcours.avant_projet_en_cours', { pourcent: b.score.pourcent })
  }
  if (e.code === 'construction' && intermediaires.value.length > 0) return t('revue.parcours.compteur', { n: intermediaires.value.length }, intermediaires.value.length)
  return ''
}
const detailPorte = (e: EtapeParcoursApi): string => {
  const r = revueDe(e.code)
  if (r === undefined) return ''
  if (e.code === 'porte_b' && r.perimetre.portee === 'lots') return t('revue.parcours.perimetre', { lots: listeDe(codesLots(r.perimetre.lots), locale.value) })
  if (r.decision !== null && estTranchee(r) && r.issue !== null) return `${r.decision.id} · ${t(`revue.issue.${r.issue}`)}`
  return r.seance === null ? '' : t(`validation.porte.instance.${r.instance}`)
}
/** Sous la construction : la revue intermédiaire en cours, sinon la dernière tranchée. */
const detailConstruction = (e: EtapeParcoursApi): string => {
  if (e.code !== 'construction') return ''
  const cours = intermediaires.value.find((r) => !estTranchee(r))
  if (cours !== undefined) return t('revue.parcours.en_cours')
  const derniere = props.revues.situation.derniereRevue
  return derniere !== null && derniere.type === 'intermediaire' ? t('revue.parcours.derniere', { issue: t(`revue.issue.${derniere.issue}`), date: date(derniere.trancheeLe) }) : ''
}
const detailDe = (e: EtapeParcoursApi): string => detailPorte(e) || detailConstruction(e)
const libelleMaturite = computed(() => t('validation.confiance.phrase', { valeur: t(`validation.confiance.${props.maturite}`) }))
</script>

<template>
  <div class="parcours">
    <p
      v-if="sansConfiance !== true"
      class="confiance"
    >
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
        :class="[`etape--${e.etat}`, { 'etape--porte': estPorte(e.code), 'etape--ignoree': ignoree(e) }]"
        :aria-current="e.etat === 'courant' ? 'step' : undefined"
      >
        <span
          v-if="marquerIci === true && e.etat === 'courant'"
          class="ici"
          data-testid="vous-etes-ici"
        >{{ t('validation.parcours.vous_etes_ici') }}</span>
        <span
          class="marque"
          :class="{ losange: estPorte(e.code), plein: estPorte(e.code) ? franchie(e.code) : e.etat === 'fait' }"
          aria-hidden="true"
        />
        <strong>{{ t(`validation.parcours.${e.code}`) }}</strong>
        <span
          v-if="!ignoree(e)"
          class="sous"
        >{{ sousTitre(e) }}</span>
        <span
          v-if="detailDe(e) && !ignoree(e)"
          class="detail"
        >{{ detailDe(e) }}</span>
        <span
          v-if="!ignoree(e)"
          class="sr"
        >{{ t(`validation.parcours.${e.etat}`) }}</span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.confiance { margin: 0 0 0.75rem; text-align: right; color: var(--texte-secondaire); font-size: 0.875rem; }
.etapes { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.5rem; }
.etape { position: relative; margin-top: 0.4rem; display: grid; justify-items: center; gap: 0.2rem; text-align: center; padding-top: 0.25rem; }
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
.ici { position: absolute; top: -1.35rem; padding: 0.05rem 0.5rem; border-radius: 0.3rem; background: var(--couleur-accent); color: var(--couleur-sur-accent); font-size: 0.75rem; font-weight: 600; white-space: nowrap; }
.etape--courant strong { color: var(--couleur-accent); }
.etape--ignoree { opacity: 0.45; }
.etape--ignoree .marque.losange { border-color: var(--bordure); }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 720px) { .etapes { grid-template-columns: repeat(2, minmax(0, 1fr)); } .etape::before { display: none; } }
</style>
