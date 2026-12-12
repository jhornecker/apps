# Valeurs FICTIVES. Copier en terraform.tfvars (ignoré par git) pour un lancement en local :
#   cp exemple.tfvars terraform.tfvars
# En CI, ces valeurs viennent des variables GitHub (README § 5) ; entete_origine vient du secret TF_VAR_ENTETE_ORIGINE.
region             = "eu-west-3"
domaine            = "cadre.exemple.fr"
zone_route53_id    = "Z0123456789ABCDEFGHIJ"
version_images     = "2026.12.18"
domaines_operateur = ["operateur.exemple"]
ip_operateurs      = []        # ex. ["203.0.113.10/32"] pour n'ouvrir le hub qu'à votre IP
# entete_origine   = "..."     # jamais dans un fichier versionné : export TF_VAR_entete_origine=$(openssl rand -hex 32)
administrateurs    = []        # ex. ["arn:aws:iam::123456789012:user/moi"] pour kubectl en local
noeuds_spot        = false
