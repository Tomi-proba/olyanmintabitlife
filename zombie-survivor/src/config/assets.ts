// Real art: Kenney "Topdown Shooter" pack (CC0) - see
// public/assets/KENNEY_LICENSE.txt. Loaded in BootScene.preload();
// centralized here so entities/scenes reference names, not raw strings
// repeated at each call site.
export const CHARACTERS_ATLAS_KEY = 'characters'
export const PLAYER_FRAME = 'survivor1_gun.png'

export const TILE_FLOOR_IMAGE_KEY = 'tile_floor'
export const TILE_WALL_IMAGE_KEY = 'tile_wall'
// The combined 2-tile canvas BootScene.create() builds from the two
// images above - same key/layout convention the tilemap JSON already
// expected from the placeholder-generated version.
export const TILESET_KEY = 'tiles'

// Verified empirically (aim straight right/down/up and check which way
// the gun points): this pack's characters already face "right" at
// rotation 0, the same convention the rest of the game's angle math
// (movement, aiming, bullet trajectories) uses - so no offset is needed.
// Kept as a named constant, not a bare 0, so a future sprite swap that
// DOES need one has an obvious place to put it.
export const SPRITE_UP_FACING_OFFSET_RAD = 0
