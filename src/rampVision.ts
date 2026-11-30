import cvModule from '@techstark/opencv-js'

type Box = [number, number, number, number]

export type EdgeCandidate = {
  points: [number, number, number, number]
  length_px: number
  image_angle_degrees: number
  label: string
}

let cvPromise: Promise<any> | null = null

function loadOpenCV(): Promise<any> {
  if (!cvPromise) {
    cvPromise = (async () => {
      const cv: any = await cvModule

      if (typeof cv.Mat === 'function') return cv

      return await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('OpenCV initialization timed out'))
        }, 30000)

        cv.onRuntimeInitialized = () => {
          clearTimeout(timeout)
          resolve(cv)
        }
      })
    })().catch(error => {
      cvPromise = null
      throw error
    })
  }

  return cvPromise
}

export async function extractRampLines(
  image: Blob,
  box: Box
): Promise<EdgeCandidate[]> {

  const cv = await loadOpenCV()
  const bitmap = await createImageBitmap(image)

  const x1 = Math.max(0, Math.floor(box[0]))
  const y1 = Math.max(0, Math.floor(box[1]))
  const x2 = Math.min(bitmap.width, Math.floor(box[2]))
  const y2 = Math.min(bitmap.height, Math.floor(box[3]))

  const width = x2 - x1
  const height = y2 - y1

  if (width < 5 || height < 5) {
    bitmap.close()
    return []
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')

  if (!ctx) {
    bitmap.close()
    throw new Error('Canvas unavailable')
  }

  ctx.drawImage(
    bitmap,
    x1, y1, width, height,
    0, 0, width, height
  )

  bitmap.close()

  const src = cv.imread(canvas)
  const gray = new cv.Mat()
  const blurred = new cv.Mat()
  const edges = new cv.Mat()
  const lines = new cv.Mat()

  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY)

    cv.GaussianBlur(
      gray,
      blurred,
      new cv.Size(5, 5),
      0
    )

    cv.Canny(blurred, edges, 50, 150)

    const minLength = Math.max(
      20,
      Math.floor(Math.min(width, height) * 0.20)
    )

    cv.HoughLinesP(
      edges,
      lines,
      1,
      Math.PI / 180,
      40,
      minLength,
      15
    )

    const candidates: EdgeCandidate[] = []

    for (let i = 0; i < lines.rows; i++) {
      const offset = i * 4

      const ax = lines.data32S[offset]
      const ay = lines.data32S[offset + 1]
      const bx = lines.data32S[offset + 2]
      const by = lines.data32S[offset + 3]

      const length = Math.hypot(bx - ax, by - ay)

      if (length < minLength) continue

      const angle =
        Math.atan2(by - ay, bx - ax) * 180 / Math.PI

      candidates.push({
        points: [
          ax + x1,
          ay + y1,
          bx + x1,
          by + y1
        ],
        length_px: Number(length.toFixed(2)),
        image_angle_degrees: Number(
          (((angle % 180) + 180) % 180).toFixed(2)
        ),
        label: ''
      })
    }

    candidates.sort(
      (a, b) => b.length_px - a.length_px
    )

    if (!candidates.length) return []

    const primary = {
      ...candidates[0],
      label: 'primary_edge_candidate'
    }

    const selected = [primary]

    for (const candidate of candidates.slice(1)) {
      let difference = Math.abs(
        candidate.image_angle_degrees -
        primary.image_angle_degrees
      )

      difference = Math.min(
        difference,
        180 - difference
      )

      if (difference >= 25) {
        selected.push({
          ...candidate,
          label: 'secondary_edge_candidate'
        })

        break
      }
    }

    return selected

  } finally {
    src.delete()
    gray.delete()
    blurred.delete()
    edges.delete()
    lines.delete()
  }
}
