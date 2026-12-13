variable "region" {
  description = "Région AWS (ex. eu-west-3)."
  type        = string
  default     = "eu-west-3"
}
variable "domaine" {
  description = "Domaine de base : les clients sont servis sur <code>.<domaine>, le hub sur hub.<domaine>."
  type        = string
}
variable "zone_route53_id" {
  description = "Identifiant de la zone hébergée Route 53 du domaine (Z…)."
  type        = string
}
variable "version_images" {
  description = "Tag des images du hub et du spawner dans ECR (une version publiée par la CI)."
  type        = string
}
variable "entete_origine" {
  description = "Secret de l'en-tête X-Cadre-Origine (32 à 128 caractères : lettres, chiffres, - et _)."
  type        = string
  sensitive   = true
  validation {
    condition     = can(regex("^[A-Za-z0-9_-]{32,128}$", var.entete_origine))
    error_message = "32 à 128 caractères parmi lettres, chiffres, « - » et « _ »."
  }
}
variable "domaines_operateur" {
  description = "Domaines de messagerie de l'opérateur, admis chez tous les clients (CADRE_DOMAINES_OPERATEUR)."
  type        = list(string)
  default     = []
}
variable "chargement" {
  description = "Verrou du chargement d'un jeu de données dans l'API des clients (CADRE_CHARGEMENT) : « actif » ou « inactif » (défaut, production)."
  type        = string
  default     = "inactif"
  validation {
    condition     = contains(["actif", "inactif"], var.chargement)
    error_message = "« actif » ou « inactif »."
  }
}
variable "ip_operateurs" {
  description = "Blocs CIDR seuls admis vers le hub par le WAF (vide : pas de filtre)."
  type        = list(string)
  default     = []
}
variable "limite_waf_hub" {
  type    = number
  default = 300
}
variable "limite_waf_par_ip" {
  type    = number
  default = 2000
}
variable "haute_disponibilite" {
  description = "false (démo) : une passerelle NAT et des points de terminaison dans une seule zone."
  type        = bool
  default     = false
}
variable "architecture" {
  description = "Architecture des images : ARM64 (Graviton, moins cher) ou X86_64. Doit correspondre aux images publiées."
  type        = string
  default     = "X86_64"
  validation {
    condition     = contains(["ARM64", "X86_64"], var.architecture)
    error_message = "ARM64 ou X86_64."
  }
}
variable "nom" {
  type    = string
  default = "cadre"
}
variable "concurrence_spawner" {
  description = "Exécutions simultanées réservées au spawner : 1 (défaut) le fait passer une seule fois à la fois ; -1 ne réserve rien (comptes neufs limités à 10 exécutions, où AWS refuse toute réservation : demander d'abord une hausse du quota Lambda « Concurrent executions »)."
  type        = number
  default     = 1
}
variable "age_destinataires" {
  description = "Clé publique age (age1…, non secrète) qui chiffre les secrets des clients : la même que la clé du spawner (README § 3.4). Posée dans les Lambdas du hub et du spawner."
  type        = string
  default     = ""
  validation {
    condition     = var.age_destinataires == "" || can(regex("^age1[a-z0-9]{50,70}$", var.age_destinataires))
    error_message = "Une clé publique age commence par « age1 » (minuscules et chiffres)."
  }
}
