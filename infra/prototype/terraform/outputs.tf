output "external_ip" {
  description = "Reserved public IPv4 for project-ithaca.my."
  value       = google_compute_address.prototype.address
}

output "instance_name" {
  description = "Compute Engine instance name."
  value       = google_compute_instance.prototype.name
}

output "zone" {
  description = "Zone of the prototype VM."
  value       = google_compute_instance.prototype.zone
}

output "domain" {
  description = "Hostname to point at external_ip in Hostinger."
  value       = var.domain
}

output "ssh_command" {
  description = "SSH into the prototype VM."
  value       = "gcloud compute ssh ${google_compute_instance.prototype.name} --zone ${var.zone} --project ${var.project_id}"
}

output "mailpit_tunnel_command" {
  description = "SSH tunnel to the Mailpit inbox on the VM."
  value       = "gcloud compute ssh ${google_compute_instance.prototype.name} --zone ${var.zone} --project ${var.project_id} -- -L 8025:127.0.0.1:8025"
}
