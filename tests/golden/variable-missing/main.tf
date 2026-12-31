variable "span" {
  type        = number
  description = "Bridge length in metres"
  default     = 4
}

variable "material" {
  type = string
}

resource "terraform_data" "bridge" {
  input = {
    length   = var.span
    material = var.material
  }
}

output "length" {
  value = terraform_data.bridge.output.length
}
