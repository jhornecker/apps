# Réseau : un VPC sur deux zones, sous-réseaux publics (NAT) et privés (tout le reste), point de terminaison S3 (passerelle,
# gratuit) et points de terminaison d'interface (ECR, journaux, Secrets Manager) gardés par le groupe « points ».
# haute_disponibilite = false (défaut, démo) : une seule passerelle NAT et des points d'interface dans une seule zone.

terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
}

variable "nom" { type = string }
variable "cidr" {
  type    = string
  default = "10.40.0.0/16"
}
variable "haute_disponibilite" {
  type    = bool
  default = false
}
variable "points_interface" {
  description = "Services joints par un point de terminaison d'interface (sans passer par la NAT)."
  type        = list(string)
  default     = ["ecr.api", "ecr.dkr", "logs", "secretsmanager"]
}

data "aws_availability_zones" "zones" { state = "available" }
data "aws_region" "ici" {}

locals {
  zones = slice(data.aws_availability_zones.zones.names, 0, 2)
  nat   = var.haute_disponibilite ? 2 : 1
}

resource "aws_vpc" "vpc" {
  cidr_block           = var.cidr
  enable_dns_support   = true
  enable_dns_hostnames = true
  tags                 = { Name = var.nom }
}

resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.vpc.id
  tags   = { Name = var.nom }
}

resource "aws_subnet" "public" {
  count             = 2
  vpc_id            = aws_vpc.vpc.id
  availability_zone = local.zones[count.index]
  cidr_block        = cidrsubnet(var.cidr, 8, count.index)
  tags              = { Name = "${var.nom}-public-${count.index}", "kubernetes.io/role/elb" = "1" }
}

resource "aws_subnet" "prive" {
  count             = 2
  vpc_id            = aws_vpc.vpc.id
  availability_zone = local.zones[count.index]
  cidr_block        = cidrsubnet(var.cidr, 4, count.index + 1)
  tags              = { Name = "${var.nom}-prive-${count.index}", "kubernetes.io/role/internal-elb" = "1" }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.vpc.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.igw.id
  }
  tags = { Name = "${var.nom}-public" }
}

resource "aws_route_table_association" "public" {
  count          = 2
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

resource "aws_eip" "nat" {
  count  = local.nat
  domain = "vpc"
  tags   = { Name = "${var.nom}-nat-${count.index}" }
}

resource "aws_nat_gateway" "nat" {
  count         = local.nat
  allocation_id = aws_eip.nat[count.index].id
  subnet_id     = aws_subnet.public[count.index].id
  tags          = { Name = "${var.nom}-${count.index}" }
  depends_on    = [aws_internet_gateway.igw]
}

resource "aws_route_table" "prive" {
  count  = 2
  vpc_id = aws_vpc.vpc.id
  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.nat[min(count.index, local.nat - 1)].id
  }
  tags = { Name = "${var.nom}-prive-${count.index}" }
}

resource "aws_route_table_association" "prive" {
  count          = 2
  subnet_id      = aws_subnet.prive[count.index].id
  route_table_id = aws_route_table.prive[count.index].id
}

resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.vpc.id
  service_name      = "com.amazonaws.${data.aws_region.ici.region}.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = aws_route_table.prive[*].id
  tags              = { Name = "${var.nom}-s3" }
}

# Groupe « points » : entrée 443 depuis le VPC seulement. Le rendu (sans Internet) n'a que ces sorties-là.
resource "aws_security_group" "points" {
  name        = "${var.nom}-points"
  description = "Points de terminaison VPC (ECR, journaux, Secrets Manager)"
  vpc_id      = aws_vpc.vpc.id
  tags        = { Name = "${var.nom}-points" }
}

resource "aws_vpc_security_group_ingress_rule" "points" {
  security_group_id = aws_security_group.points.id
  cidr_ipv4         = var.cidr
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}

resource "aws_vpc_endpoint" "interface" {
  for_each            = toset(var.points_interface)
  vpc_id              = aws_vpc.vpc.id
  service_name        = "com.amazonaws.${data.aws_region.ici.region}.${each.key}"
  vpc_endpoint_type   = "Interface"
  private_dns_enabled = true
  subnet_ids          = var.haute_disponibilite ? aws_subnet.prive[*].id : [aws_subnet.prive[0].id]
  security_group_ids  = [aws_security_group.points.id]
  tags                = { Name = "${var.nom}-${each.key}" }
}

data "aws_ec2_managed_prefix_list" "s3" {
  name = "com.amazonaws.${data.aws_region.ici.region}.s3"
}

output "vpc_id" { value = aws_vpc.vpc.id }
output "cidr" { value = var.cidr }
output "sous_reseaux_prives" { value = aws_subnet.prive[*].id }
output "sous_reseaux_publics" { value = aws_subnet.public[*].id }
output "sg_points" { value = aws_security_group.points.id }
output "prefixe_s3" { value = data.aws_ec2_managed_prefix_list.s3.id }
