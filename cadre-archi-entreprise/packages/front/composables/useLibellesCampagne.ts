import { computed, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ResumeExerciceApi } from '~/utils/budget'
import type { SynthesePeriodeApi } from '~/utils/exercice-campagnes'
import { moisDeCampagne, type EtapeCampagne } from '~/utils/grille-campagne'

/**
 * Libellés de la campagne courante (UX-E04-F17, F18, F19), composés dans la langue : période courte (« T1 »), nom (« Campagne T1 2027 »), portée (ses portefeuilles,
 * ou « tous les portefeuilles »), mois (« · janv. → mars »), titre de l'étape. Aucune règle : tout vient de la synthèse servie.
 */
export const useLibellesCampagne = (
  synthese: Ref<SynthesePeriodeApi | undefined>, resume: Ref<ResumeExerciceApi | undefined>, etape: Ref<EtapeCampagne>, libelle: (code: string) => string,
) => {
  const { t, d } = useI18n()
  const annee = computed(() => resume.value?.annee ?? 0)
  const annuelle = computed(() => synthese.value?.nature === 'annuelle')
  const court = computed(() => (synthese.value === undefined ? '' : t(`budget.periode_campagne.${synthese.value.periode}`)))
  const nom = computed(() => (synthese.value === undefined ? '' : annuelle.value ? t('budget.arbitrer.nom_annuelle', { annee: annee.value }) : t('budget.arbitrer.nom', { periode: court.value, annee: annee.value })))
  const portee = computed(() => (synthese.value === undefined || annuelle.value ? t('budget.arbitrer.tous_portefeuilles') : synthese.value.portefeuilles.map((p) => libelle(p.portefeuille)).join(', ')))
  const mois = computed(() => {
    const m = synthese.value === undefined || resume.value === undefined ? null : moisDeCampagne(synthese.value.trimestres, resume.value.annee, resume.value.debutMois)
    return m === null ? '' : t('budget.arbitrer.fil_mois', { debut: d(m.debut, 'moisBref'), fin: d(m.fin, 'moisBref') })
  })
  const titre = computed(() => {
    if (nom.value === '') return t('budget.campagne.titre')
    if (etape.value === 'planifier') return t('budget.planifier.titre', { nom: nom.value })
    if (etape.value === 'cloturer') return t('budget.cloture.titre', { nom: nom.value })
    return t(annuelle.value ? 'budget.arbitrer.titre_annuelle' : 'budget.arbitrer.titre_periode', { nom: nom.value })
  })
  return { annee, annuelle, court, nom, portee, mois, titre }
}
