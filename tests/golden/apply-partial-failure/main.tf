resource "terraform_data" "foundation" {
  input = "sand"
}

resource "terraform_data" "tower" {
  input = "tower"

  lifecycle {
    precondition {
      condition     = terraform_data.foundation.output == "stone"
      error_message = "The tower needs a stone foundation."
    }
  }
}
