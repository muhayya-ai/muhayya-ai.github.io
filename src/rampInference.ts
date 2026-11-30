import {
  extractRampLines,
  type EdgeCandidate
} from './rampVision'

import * as ort from 'onnxruntime-web/wasm'

const SIZE = 640
const CONFIDENCE = 0.25
const IOU_THRESHOLD = 0.7

export const MODEL_VERSION = 'MUHAYYA-YOLO11n-Ramp-v1'

const BASE = new URL(import.meta.env.BASE_URL, location.origin)

ort.env.wasm.numThreads = 1
ort.env.wasm.proxy = false
ort.env.wasm.wasmPaths = new URL('ort/', BASE).href

type Box = [number, number, number, number]

type Candidate = {
  bounding_box: Box
  confidence: number
}

export type RampDetection = Candidate & {
  feature_id: string
  feature_class: string
  label: string
  box: Box
  measurement_lines: EdgeCandidate[]
}

let sessionPromise: Promise<ort.InferenceSession> | null = null

export function loadRampModel() {
  if (!sessionPromise) {
    sessionPromise = ort.InferenceSession.create(
      new URL('models/muhayya_ramp.onnx', BASE).href,
      {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all'
      }
    ).catch(error => {
      sessionPromise = null
      throw error
    })
  }

  return sessionPromise
}

function iou(a: Box, b: Box): number {
  const x1 = Math.max(a[0], b[0])
  const y1 = Math.max(a[1], b[1])
  const x2 = Math.min(a[2], b[2])
  const y2 = Math.min(a[3], b[3])

  const intersection =
    Math.max(0, x2 - x1) * Math.max(0, y2 - y1)

  const areaA = (a[2] - a[0]) * (a[3] - a[1])
  const areaB = (b[2] - b[0]) * (b[3] - b[1])

  const union = areaA + areaB - intersection

  return union > 0 ? intersection / union : 0
}

export async function detectRamps(
  image: Blob
): Promise<RampDetection[]> {

  const session = await loadRampModel()
  const bitmap = await createImageBitmap(image)

  const width = bitmap.width
  const height = bitmap.height

  const scale = Math.min(SIZE / width, SIZE / height)

  const resizedWidth = Math.round(width * scale)
  const resizedHeight = Math.round(height * scale)

  const padX = Math.floor((SIZE - resizedWidth) / 2)
  const padY = Math.floor((SIZE - resizedHeight) / 2)

  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE

  const ctx = canvas.getContext('2d')

  if (!ctx) {
    bitmap.close()
    throw new Error('Canvas is unavailable')
  }

  ctx.fillStyle = 'rgb(114,114,114)'
  ctx.fillRect(0, 0, SIZE, SIZE)

  ctx.drawImage(
    bitmap,
    padX,
    padY,
    resizedWidth,
    resizedHeight
  )

  bitmap.close()

  const pixels = ctx.getImageData(0, 0, SIZE, SIZE).data

  const plane = SIZE * SIZE
  const input = new Float32Array(3 * plane)

  for (let i = 0; i < plane; i++) {
    input[i] = pixels[i * 4] / 255
    input[i + plane] = pixels[i * 4 + 1] / 255
    input[i + 2 * plane] = pixels[i * 4 + 2] / 255
  }

  const tensor = new ort.Tensor(
    'float32',
    input,
    [1, 3, SIZE, SIZE]
  )

  const outputs = await session.run({
    [session.inputNames[0]]: tensor
  })

  const output = outputs[session.outputNames[0]]

  if (
    output.dims.length !== 3 ||
    output.dims[0] !== 1 ||
    output.dims[1] !== 5 ||
    output.dims[2] !== 8400
  ) {
    throw new Error('Unexpected MUHAYYA model output')
  }

  const data = output.data as Float32Array
  const count = 8400
  const candidates: Candidate[] = []

  const clamp = (value: number, max: number) =>
    Math.max(0, Math.min(max, value))

  for (let i = 0; i < count; i++) {
    const confidence = data[4 * count + i]

    if (
      !Number.isFinite(confidence) ||
      confidence < CONFIDENCE ||
      confidence > 1
    ) continue

    const cx = data[i]
    const cy = data[count + i]
    const w = data[2 * count + i]
    const h = data[3 * count + i]

    if (![cx, cy, w, h].every(Number.isFinite)) continue
    if (w <= 0 || h <= 0) continue

    const box: Box = [
      clamp((cx - w / 2 - padX) / scale, width),
      clamp((cy - h / 2 - padY) / scale, height),
      clamp((cx + w / 2 - padX) / scale, width),
      clamp((cy + h / 2 - padY) / scale, height)
    ]

    if (box[2] <= box[0] || box[3] <= box[1]) continue

    candidates.push({
      bounding_box: box,
      confidence
    })
  }

  candidates.sort((a, b) => b.confidence - a.confidence)

  const selected: Candidate[] = []

  for (const candidate of candidates) {
    if (
      selected.every(
        item => iou(item.bounding_box, candidate.bounding_box)
          <= IOU_THRESHOLD
      )
    ) {
      selected.push(candidate)
    }

    if (selected.length >= 300) break
  }

  return Promise.all(selected.map(async (item, index) => ({
    feature_id: `ramp-${index + 1}`,
    feature_class: 'ramp',
    label: 'Ramp',
    confidence: item.confidence,
    bounding_box: item.bounding_box,
    box: item.bounding_box,
    measurement_lines: await extractRampLines(
      image,
      item.bounding_box
    )
  })))
}
