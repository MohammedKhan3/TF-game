resource "terraform_data" "foundation" {
  input = "stone"
}

resource "terraform_data" "tower" {
  input      = "tower"
  depends_on = [terraform_data.foundation]
}

resource "terraform_data" "beacon" {
  input = terraform_data.tower.id
}
