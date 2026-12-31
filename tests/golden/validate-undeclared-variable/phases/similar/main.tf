variable "color" {
  default = "amber"
}

resource "terraform_data" "lamp" {
  input = var.colour
}
