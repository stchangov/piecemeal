import { bar } from '../data/bar.ts'
import type { MapDef } from '../data/types.ts'
import type { Card } from '../game/battle.ts'
import { VIEW_HEIGHT } from './view.ts'

const { card: size, colors } = bar

function cardCorner(map: MapDef, index: number): { x: number; y: number } {
  return {
    x: bar.left + index * (size.width + bar.gap),
    y: map.bottomY + (VIEW_HEIGHT - map.bottomY - size.height) / 2,
  }
}

/** Which card is at a point on the view, if any. */
export function cardAt(map: MapDef, count: number, x: number, y: number): number | undefined {
  for (let index = 0; index < count; index++) {
    const corner = cardCorner(map, index)
    const inside = x >= corner.x && x < corner.x + size.width && y >= corner.y && y < corner.y + size.height
    if (inside) return index
  }
  return undefined
}

/** Draws the cards. A waiting card is dim and its strip fills up until it is ready. */
export function drawCards(ctx: CanvasRenderingContext2D, map: MapDef, cards: Card[], selected?: Card): void {
  ctx.textBaseline = 'top'
  cards.forEach((card, index) => {
    const { x, y } = cardCorner(map, index)
    const ready = card.wait === 0
    ctx.fillStyle = ready ? colors.card : colors.waiting
    ctx.fillRect(x, y, size.width, size.height)
    ctx.fillStyle = ready ? colors.text : colors.dimText
    ctx.font = bar.font
    ctx.fillText(card.unit.name, x + 8, y + 8)
    ctx.font = bar.smallFont
    ctx.fillText(ready ? `${card.unit.squadSize} men` : `${Math.ceil(card.wait)} s`, x + 8, y + 27)
    ctx.fillStyle = colors.meter
    ctx.fillRect(x, y + size.height - bar.meter, size.width * (1 - card.wait / card.unit.cooldown), bar.meter)
    if (card === selected) {
      ctx.strokeStyle = colors.selected
      ctx.lineWidth = 2
      ctx.strokeRect(x - 1, y - 1, size.width + 2, size.height + 2)
    }
  })
}
