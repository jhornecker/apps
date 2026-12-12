# Amorçage : à lancer UNE fois, en local, avec vos identifiants AWS d'administrateur (README § 3).
# Crée : le bucket S3 de l'état Terraform (versionné, chiffré, privé), le fournisseur OIDC de GitHub Actions
# et deux rôles que la CI endosse sans aucune clé AWS stockée sur GitHub :
#   cadre-github-plan  : lecture seule + état, pour « plan » (toute branche et toute PR du dépôt)
#   cadre-github-apply : droits d'administration, pour « apply » et « destroy », SEULEMENT depuis l'environnement GitHub protégé
# Son propre état reste local (amorcage/terraform.tfstate) : le garder, il ne contient aucun secret.

terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
}

variable "region" {
  description = "Région AWS principale (ex. eu-west-3, Paris)."
  type        = string
  default     = "eu-west-3"
}

variable "depot_github" {
  description = "Dépôt GitHub autorisé à endosser les rôles, sous la forme propriétaire/nom."
  type        = string
  default     = "jhornecker/apps"
}

variable "environnement_github" {
  description = "Environnement GitHub (avec approbation) seul autorisé à endosser le rôle d'apply."
  type        = string
  default     = "aws-production"
}

variable "bucket_etat" {
  description = "Nom (unique au monde) du bucket de l'état Terraform. Vide : cadre-tfstate-<numéro de compte>."
  type        = string
  default     = ""
}

provider "aws" {
  region = var.region
  default_tags { tags = { projet = "cadre", gere-par = "terraform-amorcage" } }
}

data "aws_caller_identity" "moi" {}
data "aws_partition" "p" {}

locals {
  bucket = var.bucket_etat != "" ? var.bucket_etat : "cadre-tfstate-${data.aws_caller_identity.moi.account_id}"
  oidc   = "token.actions.githubusercontent.com"
}

resource "aws_s3_bucket" "etat" {
  bucket = local.bucket
  lifecycle { prevent_destroy = true }
}

resource "aws_s3_bucket_versioning" "etat" {
  bucket = aws_s3_bucket.etat.id
  versioning_configuration { status = "Enabled" }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "etat" {
  bucket = aws_s3_bucket.etat.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
  }
}

resource "aws_s3_bucket_public_access_block" "etat" {
  bucket                  = aws_s3_bucket.etat.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_policy" "etat" {
  bucket = aws_s3_bucket.etat.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "HttpsSeulement"
      Effect    = "Deny"
      Principal = "*"
      Action    = "s3:*"
      Resource  = [aws_s3_bucket.etat.arn, "${aws_s3_bucket.etat.arn}/*"]
      Condition = { Bool = { "aws:SecureTransport" = "false" } }
    }]
  })
}

resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://${local.oidc}"
  client_id_list = ["sts.amazonaws.com"]
}

# plan : n'importe quelle branche ou PR du dépôt (lecture seule).
resource "aws_iam_role" "plan" {
  name                 = "cadre-github-plan"
  max_session_duration = 3600
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Federated = aws_iam_openid_connect_provider.github.arn }
      Action    = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = { "${local.oidc}:aud" = "sts.amazonaws.com" }
        StringLike   = { "${local.oidc}:sub" = "repo:${var.depot_github}:*" }
      }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "plan_lecture" {
  role       = aws_iam_role.plan.name
  policy_arn = "arn:${data.aws_partition.p.partition}:iam::aws:policy/ReadOnlyAccess"
}

# Le plan pose le verrou (fichier .tflock) dans le bucket d'état : écriture limitée à ce bucket.
resource "aws_iam_role_policy" "plan_etat" {
  name = "etat-terraform"
  role = aws_iam_role.plan.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
      Resource = "${aws_s3_bucket.etat.arn}/*.tflock"
    }]
  })
}

# apply / destroy : seulement depuis l'environnement GitHub protégé (approbation manuelle).
resource "aws_iam_role" "apply" {
  name                 = "cadre-github-apply"
  max_session_duration = 3600
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Federated = aws_iam_openid_connect_provider.github.arn }
      Action    = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "${local.oidc}:aud" = "sts.amazonaws.com"
          "${local.oidc}:sub" = "repo:${var.depot_github}:environment:${var.environnement_github}"
        }
      }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "apply_admin" {
  role       = aws_iam_role.apply.name
  policy_arn = "arn:${data.aws_partition.p.partition}:iam::aws:policy/AdministratorAccess"
}

output "bucket_etat" { value = aws_s3_bucket.etat.id }
output "region" { value = var.region }
output "role_plan" { value = aws_iam_role.plan.arn }
output "role_apply" { value = aws_iam_role.apply.arn }
output "fournisseur_oidc" { value = aws_iam_openid_connect_provider.github.arn }
