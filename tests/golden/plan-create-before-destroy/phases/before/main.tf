resource "terraform_data" "bridge" {
  triggers_replace = "span-4"

  lifecycle {
    create_before_destroy = true
  }
}
