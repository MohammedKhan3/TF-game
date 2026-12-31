variable "floors" {
  type = number
}

resource "terraform_data" "floor" {
  count = var.floors
  input = "floor ${count.index}"
}

output "floors" {
  value = terraform_data.floor[*].output
}
