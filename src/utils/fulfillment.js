export const fulfillmentStatuses = [
  'Unfulfilled',
  'Processing',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
];
export const trackingSteps = ['Pending Approval', 'Approved', 'Processing', 'Packed', 'Shipped', 'Delivered'];

export function statusFields(order, field, value) {
  if (field === 'fulfillmentStatus') {
    const initial = ['Placed', 'Pending Approval', 'Approved'].includes(order.status)
      ? order.status
      : 'Pending Approval';
    return { fulfillmentStatus: value, status: value === 'Unfulfilled' ? initial : value };
  }
  if (value === 'Refunded') return { status: value };
  return { status: value, fulfillmentStatus: fulfillmentStatuses.includes(value) ? value : 'Unfulfilled' };
}

// Preserve recorded milestones. Never send a blank timestamp or infer a shipping date from delivery.
export function orderChanges(order, input, now = new Date().toISOString()) {
  const changes = { ...input };
  if (changes.fulfillmentStatus !== undefined && changes.fulfillmentStatus !== order.fulfillmentStatus) {
    Object.assign(changes, statusFields(order, 'fulfillmentStatus', changes.fulfillmentStatus));
    if (
      changes.fulfillmentStatus === 'Unfulfilled' &&
      ['Approved', 'Pending Approval', 'Placed'].includes(input.status)
    ) {
      changes.status = input.status;
    }
    if (input.status === 'Refunded') changes.status = 'Refunded';
  } else if (changes.status !== undefined && changes.status !== order.status) {
    Object.assign(changes, statusFields(order, 'status', changes.status));
  }
  for (const key of ['paymentVerifiedAt', 'shippedAt', 'deliveredAt']) {
    if (changes[key] === undefined) continue;
    if (!changes[key]?.trim()) {
      if (order[key]) delete changes[key];
      else changes[key] = null;
    } else if (changes[key] === order[key]) delete changes[key];
    else if (!Number.isFinite(Date.parse(changes[key]))) throw new Error('Invalid transaction date.');
  }
  if (changes.fulfillmentStatus !== order.fulfillmentStatus) {
    if (changes.fulfillmentStatus === 'Shipped' && !order.shippedAt) changes.shippedAt ||= now;
    if (changes.fulfillmentStatus === 'Delivered' && !order.deliveredAt) changes.deliveredAt ||= now;
  }
  return changes;
}

export function trackingStatus(order) {
  if (['Cancelled', 'Refunded'].includes(order.status)) return order.status;
  if (order.fulfillmentStatus && order.fulfillmentStatus !== 'Unfulfilled') return order.fulfillmentStatus;
  return order.status === 'Placed' ? 'Pending Approval' : order.status;
}
