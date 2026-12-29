// Draw in map coordinates so the route follows the same camera and paper as the pins.
export function createSurveyRoute(sheet, sites, { Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, colorSpace }, fromId = "xinghan", toId = "qingling") {
  const from = sites.find(site => site.id === fromId)
  const to = sites.find(site => site.id === toId)
  const canvas = document.createElement('canvas')
  canvas.width = 1672
  canvas.height = 941
  const ctx = canvas.getContext('2d')
  const ink = new CanvasTexture(canvas)
  ink.colorSpace = colorSpace
  const material = new MeshBasicMaterial({ map: ink, transparent: true, toneMapped: false, depthWrite: false })
  const layer = new Mesh(new PlaneGeometry(1, 1), material)
  layer.position.z = .00025
  layer.visible = false
  sheet.add(layer)

  const x0 = from.x * canvas.width, y0 = from.y * canvas.height
  const x1 = to.x * canvas.width, y1 = to.y * canvas.height
  const curve = q => ({
    x: (1 - q) ** 2 * x0 + 2 * q * (1 - q) * (x0 + 28) + q ** 2 * x1,
    y: (1 - q) ** 2 * y0 + 2 * q * (1 - q) * (y1 - 12) + q ** 2 * y1
  })
  const points = Array.from({ length: 65 }, (_, i) => curve(i / 64))
  const distances = [0]
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1], point = points[i]
    distances.push(distances[i - 1] + Math.hypot(point.x - previous.x, point.y - previous.y))
  }

  return function animate(duration, render, onDrawStart) {
    const start = performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const revealDuration = duration * .87
    let frame
    let started = false
    function draw(fraction) {
      const length = distances[distances.length - 1] * fraction
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      for (let i = 1; i < points.length; i++) {
        const point = points[i], previous = points[i - 1]
        const segment = Math.min(1, (length - distances[i - 1]) / (distances[i] - distances[i - 1]))
        ctx.lineTo(previous.x + (point.x - previous.x) * segment,
          previous.y + (point.y - previous.y) * segment)
        if (segment < 1) break
      }
      ctx.setLineDash([12, 9])
      ctx.lineCap = 'round'
      ctx.strokeStyle = '#f9e8c6'
      ctx.lineWidth = 8
      ctx.stroke()
      ctx.strokeStyle = '#965b23'
      ctx.lineWidth = 4
      ctx.stroke()
      ink.needsUpdate = true
      layer.visible = true
      render()
    }
    function tick(now) {
      const fraction = reduced ? 1 : Math.min(1, Math.max(0, now - start) / revealDuration)
      if (!started) {
        started = true
        if (fraction < 1) onDrawStart?.()
      }
      draw(fraction)
      if (fraction < 1) frame = requestAnimationFrame(tick)
    }
    function finish() {
      cancelAnimationFrame(frame)
      draw(1)
    }
    if (duration === 0) draw(1)
    else frame = requestAnimationFrame(tick)
    return finish
  }
}
