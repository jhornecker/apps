# Entrée régionale : un ALB INTERNE (sous-réseaux privés) derrière CloudFront (origine VPC), certificat ACM régional
# *.domaine, écouteur HTTPS dont l'action par défaut est un 404. Les règles par client (hôte, chemins, en-tête secret)
# sont posées par le spawner (ECS) ou pointent vers ingress-nginx (Kubernetes). Joignable seulement par CloudFront
# (liste de préfixes « origin-facing » de CloudFront).

terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
}

variable "nom" { type = string }
variable "domaine" { type = string }
variable "zone_route53_id" { type = string }
variable "vpc_id" { type = string }
variable "cidr_vpc" { type = string }
variable "sous_reseaux" { type = list(string) }

resource "aws_acm_certificate" "regional" {
  domain_name               = "*.${var.domaine}"
  subject_alternative_names = [var.domaine]
  validation_method         = "DNS"
  lifecycle { create_before_destroy = true }
}

resource "aws_route53_record" "validation" {
  for_each        = { for o in aws_acm_certificate.regional.domain_validation_options : o.domain_name => o }
  zone_id         = var.zone_route53_id
  name            = each.value.resource_record_name
  type            = each.value.resource_record_type
  records         = [each.value.resource_record_value]
  ttl             = 300
  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "regional" {
  certificate_arn         = aws_acm_certificate.regional.arn
  validation_record_fqdns = [for r in aws_route53_record.validation : r.fqdn]
}

data "aws_ec2_managed_prefix_list" "cloudfront" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

resource "aws_security_group" "alb" {
  name        = "${var.nom}-alb"
  description = "ALB interne : entree CloudFront seulement"
  vpc_id      = var.vpc_id
}

resource "aws_vpc_security_group_ingress_rule" "alb_cloudfront" {
  security_group_id = aws_security_group.alb.id
  prefix_list_id    = data.aws_ec2_managed_prefix_list.cloudfront.id
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}

# Vers les cibles (tâches, fonctions, nœuds) : dans le VPC seulement. Les groupes des briques n'acceptent que ce groupe.
resource "aws_vpc_security_group_egress_rule" "alb_vpc" {
  security_group_id = aws_security_group.alb.id
  cidr_ipv4         = var.cidr_vpc
  ip_protocol       = "tcp"
  from_port         = 0
  to_port           = 65535
}

resource "aws_lb" "interne" {
  name                       = var.nom
  internal                   = true
  load_balancer_type         = "application"
  security_groups            = [aws_security_group.alb.id]
  subnets                    = var.sous_reseaux
  drop_invalid_header_fields = true
  idle_timeout               = 120
}

resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.interne.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = aws_acm_certificate_validation.regional.certificate_arn
  default_action {
    type = "fixed-response"
    fixed_response {
      content_type = "text/plain"
      message_body = "Introuvable"
      status_code  = "404"
    }
  }
}

output "alb_arn" { value = aws_lb.interne.arn }
output "alb_dns" { value = aws_lb.interne.dns_name }
output "ecouteur_arn" { value = aws_lb_listener.https.arn }
output "sg_alb" { value = aws_security_group.alb.id }
