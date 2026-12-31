resource "terraform_data" "bridge" {
  input = "oak planks"
}

output "material" {
  value = "oak"
}
