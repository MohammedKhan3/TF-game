locals {
  names = ["ash", "birch", "cedar"]
}

resource "terraform_data" "lantern" {
  count            = length(local.names)
  input            = local.names[count.index]
  triggers_replace = local.names[count.index]
}
