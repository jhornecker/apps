variable "region" {
  type    = string
  default = "eu-west-3"
}
variable "domaine" {
  description = "Domaine de base : clients sur <code>.<domaine>, hub sur hub.<domaine>."
  type        = string
}
variable "zone_route53_id" {
  description = "Identifiant de la zone hébergée Route 53 du domaine (Z…)."
  type        = string
}
variable "version_images" {
  description = "Tag des images du hub et du spawner dans ECR."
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
  type    = list(string)
  default = []
}
variable "chargement" {
  type    = string
  default = "inactif"
}
variable "ip_operateurs" {
  type    = list(string)
  default = []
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
  type    = bool
  default = false
}
variable "version_kubernetes" {
  type    = string
  default = "1.33"
}
variable "type_noeuds" {
  description = "Type des nœuds (t3.large : 2 vCPU, 8 Go ; environ 3 clients par nœud)."
  type        = string
  default     = "t3.large"
}
variable "noeuds" {
  description = "Nombre de nœuds souhaité, minimum et maximum."
  type        = object({ voulu = number, min = number, max = number })
  default     = { voulu = 2, min = 1, max = 4 }
}
variable "noeuds_spot" {
  description = "Nœuds Spot (environ -60 %, peuvent être repris par AWS avec 2 minutes de préavis)."
  type        = bool
  default     = false
}
variable "administrateurs" {
  description = "ARN IAM (utilisateurs ou rôles) admis en administrateurs du cluster, en plus du créateur."
  type        = list(string)
  default     = []
}
variable "nom" {
  type    = string
  default = "cadre"
}
