<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import FriseEtapes, { type EtapeFrise } from '~/components/socle/FriseEtapes.vue'
import type { EtapeParcoursApi } from '~/utils/validation'
import type { RevueApi, RevuesApi } from '~/api/revues.types'
import { estTranchee, listeDe, codesLots } from '~/utils/revues-engagement'
import { prochaineRevue } from '~/utils/a-completer'

/**
 * Parcours de validation (maquette 10) : idée, porte A (losange), avant-projet, porte B (losange), construction, livrée. Losange plein
 * si la porte est franchie, vide sinon ; point plein pour une étape faite, anneau pour l'étape en cours. Tout vient du serveur : l'état de chaque porte est celui de sa revue
 * (`lireRevues`), la porte B dit son périmètre, la construction compte les revues intermédiaires (UX-E21-R6).
 */
/** `marquerIci` : l'étape en cours porte la bulle « Vous êtes ici » (frise de la synthèse, UX-E20) ; `sansConfiance` masque la phrase de confiance du chiffrage. */
const props = defineProps<{ parcours: readonly EtapeParcoursApi[]; revues: RevuesApi; maturite: string; marquerIci?: boolean; sansConfiance?: boolean; /** Frise de l'en-tête de l'initiative : une ligne, l'étape en cours porte sa complétude entre parenthèses, la date de la prochaine porte (ou « Inscrire ») dessous. */ compact?: boolean }>()
const emit = defineEmits<{ action: [code: string] }>()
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
/** Revue intermédiaire : un petit losange posé sur le trait, plein avec coche si tranchée, contour ambre si à rendre. Aucune n'est affichée d'office. */
const itemRevue = (r: RevueApi): EtapeFrise => {
  const tranchee = estTranchee(r)
  return {
    code: `revue_${r.id}`, libelle: t('revue.nom_court.intermediaire'), forme: 'revue', marque: '?', atteint: tranchee,
    etat: tranchee ? 'fait' : 'a_venir',
    precision: tranchee && r.trancheeLe !== null ? t(`revue.parcours.${r.etat}`, { date: date(r.trancheeLe) }) : r.seance ? t('revue.parcours.seance_du', { date: date(r.seance.date) }) : t('revue.parcours.en_cours'),
  }
}
/** En-tête compact : « Avant-projet (67 %) », puis sous le nom « Porte B · 21/01/2027 · dans 53 j », ou un bouton « Inscrire » tant que la porte n'a pas de séance. */
const detailCompact = (e: EtapeParcoursApi, r: RevueApi): Partial<EtapeFrise> => {
  const porte = t(`revue.nom_court.${r.type}`)
  const nom = porte.charAt(0).toUpperCase() + porte.slice(1)
  const pct = e.code === 'avant_projet' && r.type === 'b' ? ` (${r.score.pourcent} %)` : ''
  const libelle = `${t(`validation.parcours.${e.code}`)}${pct}`
  if (r.seance === null) return { libelle, precision: '', action: { libelle: t('fiche.entete.inscrire'), code: 'inscrire' } }
  const jours = r.seance.jours
  return { libelle, precision: t('fiche.entete.porte_prevue', { porte: nom, date: date(r.seance.date), jours: jours === null ? '' : t('fiche.entete.dans', { n: jours }) }) }
}
/** Phases numérotées (idée, avant-projet, construction, livrée) ; les portes sont des jalons en losange entre elles. */
const items = computed<EtapeFrise[]>(() => {
  let numero = 0
  const prochaine = props.compact === true ? prochaineRevue(props.revues) : undefined
  const base = props.parcours.map((e): EtapeFrise => {
    const porte = estPorte(e.code)
    if (!porte) numero += 1
    const ign = ignoree(e)
    return {
      code: e.code, libelle: t(`validation.parcours.${e.code}`), precision: sousTitre(e), detail: detailDe(e),
      etat: ign ? 'a_venir' : e.etat, forme: porte ? 'porte' : 'rond',
      marque: porte ? (e.code === 'porte_a' ? 'A' : 'B') : String(numero),
      atteint: porte ? franchie(e.code) : e.etat === 'fait',
      ...(prochaine !== undefined && e.etat === 'courant' ? detailCompact(e, prochaine) : {}),
      ...(props.marquerIci === true && e.etat === 'courant' ? { ici: t('validation.parcours.vous_etes_ici') } : {}),
      ...(ign ? { ignoree: true } : { etatLu: t(`validation.parcours.${e.etat}`) }),
    }
  })
  const k = base.findIndex((x) => x.code === 'construction')
  if (k < 0 || intermediaires.value.length === 0) return base
  // Chaque revue se pose à sa date sur le trait : tranchée (le jour de la décision), sinon à la date de sa séance ; une revue sans date ferme la marche.
  const quand = (r: RevueApi): string => (estTranchee(r) ? r.trancheeLe : r.seance?.date) ?? '9999-12-31'
  const parDate = (a: RevueApi, b: RevueApi): number => quand(a).localeCompare(quand(b))
  const avant = intermediaires.value.filter(estTranchee).sort(parDate).map(itemRevue)
  const apres = intermediaires.value.filter((r) => !estTranchee(r)).sort(parDate).map(itemRevue)
  return [...base.slice(0, k), ...avant, ...base.slice(k, k + 1), ...apres, ...base.slice(k + 1)]
})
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
    <FriseEtapes
      :libelle="t('validation.parcours.etapes')"
      :etapes="items"
      :ligne="compact"
      :precision-courante="compact"
      @action="emit('action', $event)"
    />
  </div>
</template>

<style scoped>
.confiance { margin: 0 0 0.75rem; text-align: right; color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
