import { detectRamps } from './rampInference'
import { MODEL_VERSION } from './modelVersion'

import { evaluateRampCriteria } from './rampCriteria'

export async function assessRamp(
  image: Blob,
  imageId: number,
  measurements: Record<string, unknown> = {},
  category = 'ramps'
) {
  const detections = ['ramp', 'ramps'].includes(
    category.toLowerCase()
  ) ? await detectRamps(image) : []

  const criteria = evaluateRampCriteria(measurements, detections.length)

  return {
    id: imageId,
    image_id: imageId,
    type: 'real',
    result_type: 'real',
    model_version: MODEL_VERSION,
    status: 'completed',
    processing_status: 'completed',
    detected_objects: detections,
    estimated_measurements: detections.flatMap(
      detection => detection.measurement_lines.map(line => ({
        measurement_name: line.label,
        value: line.length_px,
        unit: 'px',
        method: 'Canny + Hough Line Transform',
        uncertainty: null,
        reference_required: true,
        source: 'model_estimated'
      }))
    ),
    criterion_evaluations: criteria
  }
}
