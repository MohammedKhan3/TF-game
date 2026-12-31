resource "terraform_data" "beacon" {
  input = "north"
}

output "beacon_name" {
  description = "Which beacon is lit"
  value       = terraform_data.beacon.output
}

output "heights" {
  value = [3, 5, 8]
}

output "tags" {
  value = { colour = "amber", lit = true }
}
