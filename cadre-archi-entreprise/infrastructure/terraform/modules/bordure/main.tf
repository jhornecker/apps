# Bordure mondiale : certificat ACM *.domaine (us-east-1, exigé par CloudFront), WAF (règles gérées d'AWS, limite de débit
# par IP, limite plus stricte et liste d'IP facultative pour le hub), distribution CloudFront vers l'ALB interne par une
# origine VPC (l'ALB n'a aucune adresse publique), en-tête secret X-Cadre-Origine ajouté à chaque requête, et
# enregistrement DNS *.domaine. Mêmes réglages de cache que la VM : rien en cache sauf /_nuxt/*.

terraform {
  required_providers {
    aws = {
      source                = "hashicorp/aws"
      version               = "~> 6.0"
      configuration_aliases = [aws.us_east_1]
    }
  }
}

variable "nom" { type = string }
variable "domaine" { type = string }
variable "zone_route53_id" { type = string }
variable "alb_arn" { type = string }
variable "alb_dns" { type = string }
variable "entete_origine" {
  type      = string
  sensitive = true
}
variable "hote_hub" { type = string }
variable "limite_par_ip" {
  description = "Requêtes au plus par IP et par fenêtre de 5 minutes, toutes adresses."
  type        = number
  default     = 2000
}
variable "limite_hub" {
  description = "Requêtes au plus par IP et par fenêtre de 5 minutes vers le hub."
  type        = number
  default     = 300
}
variable "ip_operateurs" {
  description = "Blocs CIDR seuls admis vers le hub (vide : pas de filtre, le hub reste protégé par OIDC)."
  type        = list(string)
  default     = []
}
variable "classe_prix" {
  type    = string
  default = "PriceClass_100"
}

resource "aws_acm_certificate" "cdn" {
  provider                  = aws.us_east_1
  domain_name               = "*.${var.domaine}"
  subject_alternative_names = [var.domaine]
  validation_method         = "DNS"
  lifecycle { create_before_destroy = true }
}

# Mêmes enregistrements de validation que le certificat régional (ACM réutilise le même CNAME) : allow_overwrite.
resource "aws_route53_record" "validation" {
  for_each        = { for o in aws_acm_certificate.cdn.domain_validation_options : o.domain_name => o }
  zone_id         = var.zone_route53_id
  name            = each.value.resource_record_name
  type            = each.value.resource_record_type
  records         = [each.value.resource_record_value]
  ttl             = 300
  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "cdn" {
  provider                = aws.us_east_1
  certificate_arn         = aws_acm_certificate.cdn.arn
  validation_record_fqdns = [for r in aws_route53_record.validation : r.fqdn]
}

resource "aws_wafv2_ip_set" "operateurs" {
  count              = length(var.ip_operateurs) > 0 ? 1 : 0
  provider           = aws.us_east_1
  name               = "${var.nom}-operateurs"
  scope              = "CLOUDFRONT"
  ip_address_version = "IPV4"
  addresses          = var.ip_operateurs
}

locals {
  regles_gerees = [
    { nom = "AWSManagedRulesAmazonIpReputationList", priorite = 10 },
    { nom = "AWSManagedRulesKnownBadInputsRuleSet", priorite = 20 },
    { nom = "AWSManagedRulesCommonRuleSet", priorite = 30 },
  ]
}

resource "aws_wafv2_web_acl" "cdn" {
  provider = aws.us_east_1
  name     = var.nom
  scope    = "CLOUDFRONT"
  default_action {
    allow {}
  }

  dynamic "rule" {
    for_each = length(var.ip_operateurs) > 0 ? [1] : []
    content {
      name     = "hub-ip-operateurs"
      priority = 1
      action {
        block {}
      }
      statement {
        and_statement {
          statement {
            byte_match_statement {
              search_string         = var.hote_hub
              positional_constraint = "EXACTLY"
              field_to_match {
                single_header { name = "host" }
              }
              text_transformation {
                priority = 0
                type     = "LOWERCASE"
              }
            }
          }
          statement {
            not_statement {
              statement {
                ip_set_reference_statement { arn = aws_wafv2_ip_set.operateurs[0].arn }
              }
            }
          }
        }
      }
      visibility_config {
        cloudwatch_metrics_enabled = true
        metric_name                = "hub-ip-operateurs"
        sampled_requests_enabled   = true
      }
    }
  }

  rule {
    name     = "limite-hub"
    priority = 2
    action {
      block {}
    }
    statement {
      rate_based_statement {
        limit              = var.limite_hub
        aggregate_key_type = "IP"
        scope_down_statement {
          byte_match_statement {
            search_string         = var.hote_hub
            positional_constraint = "EXACTLY"
            field_to_match {
              single_header { name = "host" }
            }
            text_transformation {
              priority = 0
              type     = "LOWERCASE"
            }
          }
        }
      }
    }
    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "limite-hub"
      sampled_requests_enabled   = true
    }
  }

  rule {
    name     = "limite-par-ip"
    priority = 3
    action {
      block {}
    }
    statement {
      rate_based_statement {
        limit              = var.limite_par_ip
        aggregate_key_type = "IP"
      }
    }
    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "limite-par-ip"
      sampled_requests_enabled   = true
    }
  }

  dynamic "rule" {
    for_each = local.regles_gerees
    content {
      name     = rule.value.nom
      priority = rule.value.priorite
      override_action {
        none {}
      }
      statement {
        managed_rule_group_statement {
          vendor_name = "AWS"
          name        = rule.value.nom
          # Imports xlsx et documents : le corps dépasse souvent 8 Ko ; compté, pas bloqué.
          dynamic "rule_action_override" {
            for_each = rule.value.nom == "AWSManagedRulesCommonRuleSet" ? ["SizeRestrictions_BODY"] : []
            content {
              name = rule_action_override.value
              action_to_use {
                count {}
              }
            }
          }
        }
      }
      visibility_config {
        cloudwatch_metrics_enabled = true
        metric_name                = rule.value.nom
        sampled_requests_enabled   = true
      }
    }
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = var.nom
    sampled_requests_enabled   = true
  }
}

data "aws_cloudfront_cache_policy" "sans_cache" { name = "Managed-CachingDisabled" }
data "aws_cloudfront_cache_policy" "optimise" { name = "Managed-CachingOptimized" }
data "aws_cloudfront_origin_request_policy" "tout" { name = "Managed-AllViewer" }

resource "aws_cloudfront_vpc_origin" "alb" {
  vpc_origin_endpoint_config {
    name                   = var.nom
    arn                    = var.alb_arn
    http_port              = 80
    https_port             = 443
    origin_protocol_policy = "https-only"
    origin_ssl_protocols {
      items    = ["TLSv1.2"]
      quantity = 1
    }
  }
}

resource "aws_cloudfront_distribution" "cdn" {
  enabled         = true
  is_ipv6_enabled = true
  comment         = var.nom
  aliases         = ["*.${var.domaine}"]
  price_class     = var.classe_prix
  web_acl_id      = aws_wafv2_web_acl.cdn.arn
  http_version    = "http2and3"

  origin {
    origin_id   = "alb"
    domain_name = var.alb_dns
    vpc_origin_config {
      vpc_origin_id            = aws_cloudfront_vpc_origin.alb.id
      origin_read_timeout      = 60
      origin_keepalive_timeout = 5
    }
    custom_header {
      name  = "X-Cadre-Origine"
      value = var.entete_origine
    }
  }

  default_cache_behavior {
    target_origin_id         = "alb"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods           = ["GET", "HEAD"]
    cache_policy_id          = data.aws_cloudfront_cache_policy.sans_cache.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.tout.id
    compress                 = true
  }

  ordered_cache_behavior {
    path_pattern             = "/_nuxt/*"
    target_origin_id         = "alb"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["GET", "HEAD"]
    cached_methods           = ["GET", "HEAD"]
    cache_policy_id          = data.aws_cloudfront_cache_policy.optimise.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.tout.id
    compress                 = true
  }

  restrictions {
    geo_restriction { restriction_type = "none" }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.cdn.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}

resource "aws_route53_record" "joker" {
  for_each = toset(["A", "AAAA"])
  zone_id  = var.zone_route53_id
  name     = "*.${var.domaine}"
  type     = each.key
  alias {
    name                   = aws_cloudfront_distribution.cdn.domain_name
    zone_id                = aws_cloudfront_distribution.cdn.hosted_zone_id
    evaluate_target_health = false
  }
}

output "distribution_id" { value = aws_cloudfront_distribution.cdn.id }
output "distribution_domaine" { value = aws_cloudfront_distribution.cdn.domain_name }
output "waf_arn" { value = aws_wafv2_web_acl.cdn.arn }
