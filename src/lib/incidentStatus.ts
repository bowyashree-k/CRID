export function isClosedStatus(status?: string | null) {
  return status === 'closed' || status === 'verified';
}

export function isResolvedStatus(status?: string | null) {
  return status === 'resolved' || isClosedStatus(status);
}

export function isActiveStatus(status?: string | null) {
  return !isClosedStatus(status) && status !== 'resolved';
}
