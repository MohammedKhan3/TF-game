variable "rune" {
  type      = string
  sensitive = true
  default   = "ember"
}

resource "terraform_data" "seal" {
  input = var.rune
}

output "rune" {
  value     = var.rune
  sensitive = true
}
