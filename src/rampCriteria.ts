type Status =
  | 'meets'
  | 'does_not_meet'
  | 'requires_verification'

/** Shared rule engine; measurements use the existing internal units (cm for lengths). */
export function evaluateRampCriteria(
  measurements: Record<string, unknown>,
  detectionCount: number
) {
  const read = (key: string): number | null => {
    const source = measurements[key + '_source']
    if (source && source !== 'user-provided') return null

    const value = measurements[key]

    if (
      value === null ||
      value === undefined ||
      typeof value === 'boolean' ||
      String(value).trim() === ''
    ) return null

    const n = Number(value)

    return Number.isFinite(n) && n >= 0 ? n : null
  }

  const width = read('ramp_width')
  const rise = read('ramp_rise')
  const run = read('ramp_run')
  const manualSlope = read('ramp_slope')
  const illumination = read('ramp_illumination')

  const calculatedSlope =
    rise !== null && run !== null && run > 0
      ? rise / run * 100
      : null

  const conflict =
    manualSlope !== null &&
    calculatedSlope !== null &&
    Math.abs(manualSlope - calculatedSlope) > 0.1

  const slope = conflict
    ? null
    : calculatedSlope ?? manualSlope

  const criterion = (
    identifier: string,
    value: number | null,
    unit: string,
    requirement: string,
    valid: boolean,
    source: string,
    recommendation: string,
    forceVerification = false
  ) => {
    const status: Status =
      value === null || forceVerification
        ? 'requires_verification'
        : valid
          ? 'meets'
          : 'does_not_meet'

    return {
      identifier,
      status,
      measured_value: value,
      measurement_unit: unit,
      measurement_source: value === null ? '' : source,
      applicable_requirement: requirement,
      standard_source:
        identifier === 'RAMP-SLOPE'
          ? 'Simplified Universal Accessibility Guide, p. 12'
          : 'Simplified Universal Accessibility Guide, p. 11',
      explanation:
        status === 'meets'
          ? 'The provided measurement meets the requirement.'
          : status === 'does_not_meet'
            ? 'The provided measurement does not meet the requirement.'
            : 'On-site verification is required.',
      recommendation: status === 'meets' ? '' : recommendation,
      verification_required: status === 'requires_verification'
    }
  }

  const single = detectionCount === 1

  const widthMm = single && width !== null
    ? width * 10 : null

  const effectiveSlope = single ? slope : null
  const effectiveLux = single ? illumination : null

  const criteria = [
    criterion(
      'RAMP-WIDTH',
      widthMm,
      'mm',
      '950–1100 mm between handrails',
      widthMm !== null && widthMm >= 950 && widthMm <= 1100,
      'user-provided',
      'Verify the clear width between handrails.'
    ),
    criterion(
      'RAMP-SLOPE',
      effectiveSlope,
      '%',
      '4–6.25%',
      effectiveSlope !== null &&
        effectiveSlope >= 4 && effectiveSlope <= 6.25,
      calculatedSlope !== null
        ? 'calculated-from-user-input'
        : 'user-provided',
      conflict
        ? 'Resolve conflicting slope measurements.'
        : 'Verify the ramp slope on-site.',
      conflict || (effectiveSlope !== null && effectiveSlope < 4)
    ),
    criterion(
      'RAMP-ILLUMINATION',
      effectiveLux,
      'lux',
      'Minimum 100 lux',
      effectiveLux !== null && effectiveLux >= 100,
      'user-provided',
      'Measure and verify illumination on-site.'
    )
  ]

  return criteria
}

/** Same preliminary readiness and coverage computation as the assessment API. */
export function summarizeRampCriteria(criteria: ReadonlyArray<{status: string}>) {
  const evaluated = criteria.filter(c => c.status === 'meets' || c.status === 'does_not_meet')
  const meets = evaluated.filter(c => c.status === 'meets').length
  return {
    meets,
    failed: evaluated.length - meets,
    pending: criteria.length - evaluated.length,
    evaluated: evaluated.length,
    readiness: evaluated.length ? Math.round(meets / evaluated.length * 10000) / 100 : null,
    coverage: criteria.length ? Math.round(evaluated.length / criteria.length * 10000) / 100 : 0
  }
}
