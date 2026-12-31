resource "terraform_data" "bridge" {
  count = 1
  input = "oak planks"
}
