variable "rune" {
  sensitive = true
  default   = "ember"
}

output "rune" {
  value = var.rune
}
