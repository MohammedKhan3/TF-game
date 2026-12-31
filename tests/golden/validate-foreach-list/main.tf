resource "terraform_data" "lantern" {
  for_each = ["ash", "birch"]
  input    = each.key
}
