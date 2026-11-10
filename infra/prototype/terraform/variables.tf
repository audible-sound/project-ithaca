variable "project_id" {
  type        = string
  description = "Google Cloud project ID."
}

variable "region" {
  type        = string
  description = "Google Cloud region for the reserved address."
  default     = "us-central1"
}

variable "zone" {
  type        = string
  description = "Google Cloud zone for the VM."
  default     = "us-central1-a"
}

variable "machine_type" {
  type        = string
  description = "Compute Engine machine type. e2-small fits five concurrent users with overlapping workflows."
  default     = "e2-small"
}

variable "domain" {
  type        = string
  description = "Public hostname served by Caddy."
  default     = "project-ithaca.my"
}

variable "acme_email" {
  type        = string
  description = "Email address Let's Encrypt uses for certificate notices."
}

variable "operator_cidr" {
  type        = string
  description = "CIDR allowed to reach SSH (tcp/22)."
}

variable "disk_size_gb" {
  type        = number
  description = "Boot disk size in GB."
  default     = 30
}

variable "instance_name" {
  type        = string
  description = "Compute Engine instance name."
  default     = "ithaca-prototype"
}
