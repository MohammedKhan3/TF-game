resource "terraform_data" "seed" {
  input = "ash"
}

resource "terraform_data" "lantern" {
  for_each = toset([terraform_data.seed.output])
}
