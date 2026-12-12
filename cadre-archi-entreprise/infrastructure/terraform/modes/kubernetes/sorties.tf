output "url_hub" { value = "https://${local.hote_hub}" }
output "registre_images" { value = local.registre }
output "cluster_eks" { value = aws_eks_cluster.cadre.name }
output "efs" { value = module.stockage.efs_id }
output "kubeconfig" { value = "aws eks update-kubeconfig --region ${var.region} --name ${aws_eks_cluster.cadre.name}" }
output "distribution_cloudfront" { value = module.bordure.distribution_id }
output "bucket_sessions" { value = module.stockage.bucket_sessions }
