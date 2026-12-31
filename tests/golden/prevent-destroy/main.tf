resource "terraform_data" "archive" {
  lifecycle {
    prevent_destroy = true
  }
}
