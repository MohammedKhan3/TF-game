variable "spans" {
  default = [2, 3]
}

locals {
  total = sum(var.spans)
  name  = "bridge-${local.total}"
}

resource "terraform_data" "bridge" {
  input = local.name
}
