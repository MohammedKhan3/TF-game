module "tower" {
  source = "./modules/tower"
  floors = 2
}

output "tower_floors" {
  value = module.tower.floors
}
