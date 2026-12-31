resource "terraform_data" "gate" {
  input = "iron"
}

resource "terraform_data" "lamp" {
  count = 2
  input = "lamp ${count.index}"
}

resource "terraform_data" "bell" {
  for_each = toset(["north", "south"])
  input    = each.key
}

module "tower" {
  source = "./modules/tower"
  floors = 1
}
