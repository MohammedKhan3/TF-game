resource "terraform_data" "bridge" {
  input = "oak planks"
}

output "x" {
  value = terraform_data.bridge.length
}
