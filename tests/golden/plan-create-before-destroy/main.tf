resource "terraform_data" "bridge" {
  triggers_replace = "span-6"

  lifecycle {
    create_before_destroy = true
  }
}
