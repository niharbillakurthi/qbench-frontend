export function licenceLocked(licence) {
  return Boolean(licence && (licence.status !== 'ACTIVE' || licence.expired))
}