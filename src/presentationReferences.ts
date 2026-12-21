// Display-only identifiers. The original numeric IDs remain unchanged for storage and routing.
export function assessmentReference(id:number) {
  return 'MHY-A-' + id.toString(36).toUpperCase()
}
export function reportReference(id:number) {
  return 'MHY-R-' + id.toString(36).toUpperCase()
}
