/**
 * Adds an arrowhead to the path: upright blocks side by side from x, pointing right.
 * Extra makes every block that much bigger on each side.
 */
export function addHead(ctx: CanvasRenderingContext2D, x: number, block: number, heights: readonly number[], extra = 0): void {
  heights.forEach((height, index) =>
    ctx.rect(x + index * block - extra, -height / 2 - extra, block + extra * 2, height + extra * 2),
  )
}
