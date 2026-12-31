variable "span" {
  type = number

  validation {
    condition     = var.span >= 6
    error_message = "The chasm is 6 metres wide; a shorter bridge would not reach."
  }
}

resource "terraform_data" "bridge" {
  input = var.span
}
