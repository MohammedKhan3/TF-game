resource "terraform_data" "lantern" {
  for_each         = toset(["ash", "birch"])
  input            = each.key
  triggers_replace = each.key
}
