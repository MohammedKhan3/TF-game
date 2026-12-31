resource "terraform_data" "span" {
  input = "oak planks"
}

moved {
  from = terraform_data.bridge
  to   = terraform_data.span
}
