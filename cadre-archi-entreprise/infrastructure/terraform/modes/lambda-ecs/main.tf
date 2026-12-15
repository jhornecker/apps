# Mode « lambda-ecs » : hub et spawner en AWS Lambda (mêmes images Docker, Lambda Web Adapter), stacks des clients en
# ECS Fargate créées par le spawner (pilote ecs), données sur EFS, entrée CloudFront + WAF → ALB interne.
# Terraform ne crée AUCUNE ressource de client : le spawner les crée et les supprime (étiquette cadre-client).

terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
  backend "s3" {
    key          = "cadre/lambda-ecs.tfstate"
    use_lockfile = true
    encrypt      = true
  }
}

provider "aws" {
  region = var.region
  default_tags { tags = { projet = "cadre", gere-par = "terraform", mode = "lambda-ecs" } }
}

provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
  default_tags { tags = { projet = "cadre", gere-par = "terraform", mode = "lambda-ecs" } }
}

data "aws_caller_identity" "moi" {}
data "aws_partition" "p" {}

locals {
  compte      = data.aws_caller_identity.moi.account_id
  registre    = "${local.compte}.dkr.ecr.${var.region}.amazonaws.com/cadre"
  hote_hub    = "hub.${var.domaine}"
  arch_lambda = var.architecture == "ARM64" ? "arm64" : "x86_64"
}

module "reseau" {
  source              = "../../modules/reseau"
  nom                 = var.nom
  haute_disponibilite = var.haute_disponibilite
}

module "stockage" {
  source       = "../../modules/stockage"
  nom          = var.nom
  vpc_id       = module.reseau.vpc_id
  cidr_vpc     = module.reseau.cidr
  sous_reseaux = module.reseau.sous_reseaux_prives
}

module "entree" {
  source          = "../../modules/entree"
  nom             = var.nom
  domaine         = var.domaine
  zone_route53_id = var.zone_route53_id
  vpc_id          = module.reseau.vpc_id
  cidr_vpc        = module.reseau.cidr
  sous_reseaux    = module.reseau.sous_reseaux_prives
}

module "bordure" {
  source          = "../../modules/bordure"
  providers       = { aws = aws, aws.us_east_1 = aws.us_east_1 }
  nom             = var.nom
  domaine         = var.domaine
  zone_route53_id = var.zone_route53_id
  alb_arn         = module.entree.alb_arn
  alb_dns         = module.entree.alb_dns
  entete_origine  = var.entete_origine
  hote_hub        = local.hote_hub
  ip_operateurs   = var.ip_operateurs
  limite_hub      = var.limite_waf_hub
  limite_par_ip   = var.limite_waf_par_ip
}

# --- ECS ----------------------------------------------------------------------------------------------------------

resource "aws_ecs_cluster" "cadre" {
  name = var.nom
  setting {
    name  = "containerInsights"
    value = "disabled"
  }
}

resource "aws_ecs_cluster_capacity_providers" "cadre" {
  cluster_name       = aws_ecs_cluster.cadre.name
  capacity_providers = ["FARGATE", "FARGATE_SPOT"]
  default_capacity_provider_strategy {
    capacity_provider = "FARGATE"
    weight            = 1
  }
}

resource "aws_cloudwatch_log_group" "clients" {
  name              = "/${var.nom}/clients"
  retention_in_days = 30
}

# --- Secrets de la plateforme : créés vides, remplis par vous (README § 7), jamais par Terraform --------------------

resource "aws_secretsmanager_secret" "hub" {
  name                    = "${var.nom}/plateforme/hub"
  description             = "Variables secrètes du hub (JSON) : session, OIDC des opérateurs, Graph."
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret" "spawner" {
  name                    = "${var.nom}/plateforme/spawner"
  description             = "Variables secrètes du spawner (JSON) : SOPS_AGE_KEY, SOPS_AGE_RECIPIENTS."
  recovery_window_in_days = 7
}

# --- Groupes de sécurité des fonctions -------------------------------------------------------------------------------

resource "aws_security_group" "hub" {
  name        = "${var.nom}-hub"
  description = "Hub (Lambda) : entree ALB, sorties HTTPS et EFS"
  vpc_id      = module.reseau.vpc_id
}

resource "aws_vpc_security_group_egress_rule" "hub_https" {
  security_group_id = aws_security_group.hub.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}

resource "aws_vpc_security_group_egress_rule" "hub_efs" {
  security_group_id            = aws_security_group.hub.id
  referenced_security_group_id = module.stockage.sg_efs
  ip_protocol                  = "tcp"
  from_port                    = 2049
  to_port                      = 2049
}

resource "aws_security_group" "spawner" {
  name        = "${var.nom}-spawner"
  description = "Spawner (Lambda) : aucune entree, sorties HTTPS (API AWS) et EFS"
  vpc_id      = module.reseau.vpc_id
}

resource "aws_vpc_security_group_egress_rule" "spawner_https" {
  security_group_id = aws_security_group.spawner.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}

resource "aws_vpc_security_group_egress_rule" "spawner_efs" {
  security_group_id            = aws_security_group.spawner.id
  referenced_security_group_id = module.stockage.sg_efs
  ip_protocol                  = "tcp"
  from_port                    = 2049
  to_port                      = 2049
}

# --- Spawner ---------------------------------------------------------------------------------------------------------

resource "aws_lambda_function" "spawner" {
  function_name                  = "${var.nom}-spawner"
  role                           = aws_iam_role.spawner.arn
  package_type                   = "Image"
  image_uri                      = "${local.registre}/cadre-spawner:${var.version_images}"
  architectures                  = [local.arch_lambda]
  memory_size                    = 1024
  timeout                        = 900
  reserved_concurrent_executions = var.concurrence_spawner
  image_config { command = ["ecouter-lambda"] }
  ephemeral_storage { size = 2048 }
  vpc_config {
    subnet_ids         = module.reseau.sous_reseaux_prives
    security_group_ids = [aws_security_group.spawner.id]
  }
  file_system_config {
    arn              = module.stockage.point_acces_registre_arn
    local_mount_path = "/mnt/cadre"
  }
  environment {
    variables = merge({
      CADRE_SPAWNER_PILOTE      = "ecs"
      CADRE_SPAWNER_RACINE      = "/mnt/cadre"
      CADRE_SECRETS_ARN         = aws_secretsmanager_secret.spawner.arn
      CADRE_HUB_URL             = "https://${local.hote_hub}"
      CADRE_DOMAINES_OPERATEUR  = join(",", var.domaines_operateur)
      CADRE_CHARGEMENT          = var.chargement
      CADRE_PROXY_ENTETE_SECRET = var.entete_origine
      CADRE_ECS_CLUSTER         = aws_ecs_cluster.cadre.name
      CADRE_ECS_REGISTRE        = local.registre
      CADRE_ECS_JOURNAUX        = aws_cloudwatch_log_group.clients.name
      CADRE_ECS_ROLE_EXECUTION  = aws_iam_role.execution.arn
      CADRE_ECS_LIMITE_ROLES    = aws_iam_policy.limite_clients.arn
      CADRE_ECS_EFS             = module.stockage.efs_id
      CADRE_ECS_VPC             = module.reseau.vpc_id
      CADRE_ECS_SOUS_RESEAUX    = join(",", module.reseau.sous_reseaux_prives)
      CADRE_ECS_SG_ALB          = module.entree.sg_alb
      CADRE_ECS_SG_EFS          = module.stockage.sg_efs
      CADRE_ECS_SG_POINTS       = module.reseau.sg_points
      CADRE_ECS_PREFIXE_S3      = module.reseau.prefixe_s3
      CADRE_ECS_ECOUTEUR        = module.entree.ecouteur_arn
      CADRE_ECS_ARCHITECTURE    = var.architecture
      },
      # Clé publique age (non secrète), la même que pour le hub ; la clé privée SOPS_AGE_KEY reste dans le secret du spawner.
      var.age_destinataires != "" ? { SOPS_AGE_RECIPIENTS = var.age_destinataires } : {},
    )
  }
  depends_on = [module.stockage, aws_cloudwatch_log_group.spawner, aws_iam_role_policy.spawner, aws_iam_role_policy_attachment.spawner_vpc]
}

resource "aws_cloudwatch_log_group" "spawner" {
  name              = "/aws/lambda/${var.nom}-spawner"
  retention_in_days = 30
}

# Filet de sécurité : une passe toutes les 5 minutes, même si un réveil du hub s'est perdu.
resource "aws_cloudwatch_event_rule" "veille" {
  name                = "${var.nom}-spawner-veille"
  schedule_expression = "rate(5 minutes)"
}

resource "aws_cloudwatch_event_target" "veille" {
  rule = aws_cloudwatch_event_rule.veille.name
  arn  = aws_lambda_function.spawner.arn
}

resource "aws_lambda_permission" "veille" {
  statement_id  = "planificateur"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.spawner.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.veille.arn
}

# --- Hub -------------------------------------------------------------------------------------------------------------

resource "aws_cloudwatch_log_group" "hub" {
  name              = "/aws/lambda/${var.nom}-hub"
  retention_in_days = 30
}

resource "aws_lambda_function" "hub" {
  function_name = "${var.nom}-hub"
  role          = aws_iam_role.hub.arn
  package_type  = "Image"
  image_uri     = "${local.registre}/cadre-hub:${var.version_images}"
  architectures = [local.arch_lambda]
  memory_size   = 1024
  timeout       = 60
  vpc_config {
    subnet_ids         = module.reseau.sous_reseaux_prives
    security_group_ids = [aws_security_group.hub.id]
  }
  file_system_config {
    arn              = module.stockage.point_acces_registre_arn
    local_mount_path = "/mnt/cadre"
  }
  environment {
    variables = merge({
      NODE_ENV                 = "production"
      CADRE_SPAWNER_PILOTE     = "ecs"
      CADRE_SPAWNER_RACINE     = "/mnt/cadre"
      CADRE_SECRETS_ARN        = aws_secretsmanager_secret.hub.arn
      CADRE_HUB_HOTE           = "127.0.0.1"
      CADRE_HUB_PORT           = "8080"
      CADRE_HUB_URL_PUBLIQUE   = "https://${local.hote_hub}"
      CADRE_HUB_AUTH           = "oidc"
      CADRE_HUB_ANNUAIRE       = "entra-external-id"
      CADRE_HUB_VERSION_CIBLE  = var.version_images
      CADRE_DOMAINE_BASE       = var.domaine
      CADRE_DOMAINES_OPERATEUR = join(",", var.domaines_operateur)
      CADRE_HUB_SPAWNER_LAMBDA = aws_lambda_function.spawner.function_name
      },
      # Clé publique age (non secrète) : destinataire du chiffrement des secrets des nouveaux clients par le hub.
      var.age_destinataires != "" ? { SOPS_AGE_RECIPIENTS = var.age_destinataires } : {},
    )
  }
  depends_on = [module.stockage, aws_cloudwatch_log_group.hub, aws_iam_role_policy.hub, aws_iam_role_policy_attachment.hub_vpc]
}

resource "aws_lb_target_group" "hub" {
  name        = "${var.nom}-hub"
  target_type = "lambda"
  # Sans cela, l'ALB ne garde qu'un seul Set-Cookie par réponse : le hub en pose deux au retour de connexion
  # (effacement de l'état OIDC et session), et la session était perdue.
  lambda_multi_value_headers_enabled = true
  health_check {
    enabled  = true
    path     = "/sante"
    interval = 300
    timeout  = 30
  }
}

resource "aws_lambda_permission" "hub_alb" {
  statement_id  = "alb"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.hub.function_name
  principal     = "elasticloadbalancing.amazonaws.com"
  source_arn    = aws_lb_target_group.hub.arn
}

resource "aws_lb_target_group_attachment" "hub" {
  target_group_arn = aws_lb_target_group.hub.arn
  target_id        = aws_lambda_function.hub.arn
  depends_on       = [aws_lambda_permission.hub_alb]
}

resource "aws_lb_listener_rule" "hub" {
  listener_arn = module.entree.ecouteur_arn
  priority     = 1
  condition {
    host_header { values = [local.hote_hub] }
  }
  condition {
    http_header {
      http_header_name = "X-Cadre-Origine"
      values           = [var.entete_origine]
    }
  }
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.hub.arn
  }
}
