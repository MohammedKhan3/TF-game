terraform {
  backend "http" {}
}
resource "terraform_data" "bridge" {
  input = "oak planks"
}
