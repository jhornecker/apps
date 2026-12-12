# Communs aux deux modes : les dépôts d'images ECR et le rôle que la CI de publication endosse pour y pousser.
# À appliquer AVANT un mode (les fonctions Lambda exigent une image déjà présente) puis à publier une version (README § 6).

terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
  backend "s3" {
    key          = "cadre/communs.tfstate"
    use_lockfile = true
    encrypt      = true
  }
}

variable "region" {
  type    = string
  default = "eu-west-3"
}

variable "depot_github" {
  type    = string
  default = "jhornecker/apps"
}

variable "refs_publication" {
  description = "Références Git autorisées à pousser des images (motifs du « sub » OIDC de GitHub)."
  type        = list(string)
  default     = ["ref:refs/tags/cadre-v*", "ref:refs/heads/develop-cadre", "ref:refs/heads/lot/infrastructure-multi-client"]
}

variable "images_conservees" {
  description = "Nombre de versions gardées par dépôt (les plus anciennes sont effacées)."
  type        = number
  default     = 15
}

provider "aws" {
  region = var.region
  default_tags { tags = { projet = "cadre", gere-par = "terraform" } }
}

data "aws_caller_identity" "moi" {}

locals {
  briques = ["api", "front", "mcp", "rendu", "hub", "spawner"]
  oidc    = "token.actions.githubusercontent.com"
}

resource "aws_ecr_repository" "cadre" {
  for_each             = toset(local.briques)
  name                 = "cadre/cadre-${each.key}"
  image_tag_mutability = "IMMUTABLE"
  image_scanning_configuration { scan_on_push = true }
  encryption_configuration { encryption_type = "AES256" }
}

resource "aws_ecr_lifecycle_policy" "cadre" {
  for_each   = aws_ecr_repository.cadre
  repository = each.value.name
  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Garder les ${var.images_conservees} dernières images"
      selection    = { tagStatus = "any", countType = "imageCountMoreThan", countNumber = var.images_conservees }
      action       = { type = "expire" }
    }]
  })
}

data "aws_iam_openid_connect_provider" "github" {
  url = "https://${local.oidc}"
}

resource "aws_iam_role" "publication" {
  name = "cadre-github-ecr"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Federated = data.aws_iam_openid_connect_provider.github.arn }
      Action    = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = { "${local.oidc}:aud" = "sts.amazonaws.com" }
        StringLike   = { "${local.oidc}:sub" = [for r in var.refs_publication : "repo:${var.depot_github}:${r}"] }
      }
    }]
  })
}

resource "aws_iam_role_policy" "publication" {
  name = "pousser-images"
  role = aws_iam_role.publication.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = "ecr:GetAuthorizationToken", Resource = "*" },
      {
        Effect = "Allow"
        Action = [
          "ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:CompleteLayerUpload", "ecr:DescribeImages",
          "ecr:GetDownloadUrlForLayer", "ecr:InitiateLayerUpload", "ecr:PutImage", "ecr:UploadLayerPart",
        ]
        Resource = [for r in aws_ecr_repository.cadre : r.arn]
      },
    ]
  })
}

output "registre" {
  description = "Préfixe des images (à poser dans la variable GitHub AWS_ECR_REGISTRE)."
  value       = "${data.aws_caller_identity.moi.account_id}.dkr.ecr.${var.region}.amazonaws.com/cadre"
}
output "role_publication" { value = aws_iam_role.publication.arn }
