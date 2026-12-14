import type Phaser from 'phaser'

export type TileCoord = { x: number; y: number }

export type WalkGrid = {
  width: number
  height: number
  tileSize: number
  walkable: boolean[]
}

// Builds a walkability grid once from a collision layer - zombies then
// path against this shared grid instead of each tracking the tilemap
// themselves.
export function buildGridFromLayer(layer: Phaser.Tilemaps.TilemapLayer, tileSize: number): WalkGrid {
  const width = layer.layer.width
  const height = layer.layer.height
  const walkable = new Array<boolean>(width * height).fill(true)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tile = layer.getTileAt(x, y)
      if (tile && tile.index !== -1) {
        walkable[y * width + x] = false
      }
    }
  }

  return { width, height, tileSize, walkable }
}

function isWalkable(grid: WalkGrid, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return false
  return grid.walkable[y * grid.width + x]
}

export function worldToTile(grid: WalkGrid, worldX: number, worldY: number): TileCoord {
  return { x: Math.floor(worldX / grid.tileSize), y: Math.floor(worldY / grid.tileSize) }
}

export function tileToWorldCenter(grid: WalkGrid, tile: TileCoord): { x: number; y: number } {
  return { x: tile.x * grid.tileSize + grid.tileSize / 2, y: tile.y * grid.tileSize + grid.tileSize / 2 }
}

function coordKey(c: TileCoord): string {
  return `${c.x},${c.y}`
}

function heuristic(a: TileCoord, b: TileCoord): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
}

function neighbors(grid: WalkGrid, c: TileCoord): TileCoord[] {
  const candidates = [
    { x: c.x + 1, y: c.y },
    { x: c.x - 1, y: c.y },
    { x: c.x, y: c.y + 1 },
    { x: c.x, y: c.y - 1 },
  ]
  return candidates.filter((n) => isWalkable(grid, n.x, n.y))
}

// Small outward search for the nearest walkable tile, used when the goal
// itself sits on a wall tile (shouldn't normally happen, but a player
// origin right at a map edge could land exactly on one).
function findNearestWalkable(grid: WalkGrid, goal: TileCoord, maxRadius = 6): TileCoord | null {
  for (let radius = 0; radius <= maxRadius; radius++) {
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        const x = goal.x + dx
        const y = goal.y + dy
        if (isWalkable(grid, x, y)) return { x, y }
      }
    }
  }
  return null
}

// Walks the cameFrom chain back from the goal to (but not including) the
// start tile - the mover is already standing on start, so it's not a
// waypoint - then reverses into start->goal order.
function reconstructPath(cameFrom: Map<string, TileCoord>, goal: TileCoord, start: TileCoord): TileCoord[] {
  const path: TileCoord[] = [goal]
  let currentKey = coordKey(goal)
  while (cameFrom.has(currentKey)) {
    const node = cameFrom.get(currentKey)!
    if (node.x === start.x && node.y === start.y) break
    path.push(node)
    currentKey = coordKey(node)
  }
  return path.reverse()
}

// Simple 4-directional A* over a grid of a few hundred to ~1000 cells -
// fine to run a handful of times a second per zombie; callers (Zombie.ts)
// re-path on a timer rather than every frame to keep this cheap.
export function findPath(grid: WalkGrid, start: TileCoord, goal: TileCoord): TileCoord[] {
  if (!isWalkable(grid, start.x, start.y)) return []

  let target = goal
  if (!isWalkable(grid, target.x, target.y)) {
    const nearest = findNearestWalkable(grid, target)
    if (!nearest) return []
    target = nearest
  }

  const startKey = coordKey(start)
  const targetKey = coordKey(target)
  if (startKey === targetKey) return []

  const open = new Map<string, TileCoord>([[startKey, start]])
  const cameFrom = new Map<string, TileCoord>()
  const gScore = new Map<string, number>([[startKey, 0]])
  const fScore = new Map<string, number>([[startKey, heuristic(start, target)]])
  const visited = new Set<string>()

  const maxIterations = grid.width * grid.height
  let iterations = 0

  while (open.size > 0 && iterations < maxIterations) {
    iterations++

    let currentKey = ''
    let lowestF = Infinity
    for (const k of open.keys()) {
      const f = fScore.get(k) ?? Infinity
      if (f < lowestF) {
        lowestF = f
        currentKey = k
      }
    }

    const current = open.get(currentKey)!
    if (currentKey === targetKey) {
      return reconstructPath(cameFrom, current, start)
    }

    open.delete(currentKey)
    visited.add(currentKey)

    for (const neighbor of neighbors(grid, current)) {
      const neighborKey = coordKey(neighbor)
      if (visited.has(neighborKey)) continue

      const tentativeG = (gScore.get(currentKey) ?? Infinity) + 1
      if (tentativeG < (gScore.get(neighborKey) ?? Infinity)) {
        cameFrom.set(neighborKey, current)
        gScore.set(neighborKey, tentativeG)
        fScore.set(neighborKey, tentativeG + heuristic(neighbor, target))
        if (!open.has(neighborKey)) open.set(neighborKey, neighbor)
      }
    }
  }

  return []
}
