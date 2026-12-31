resource "terraform_data" "lantern" {
  for_each         = toset(["ash", "cedar"])
  input            = each.key
  triggers_replace = each.key
}
