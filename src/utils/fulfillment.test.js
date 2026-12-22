import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fulfillmentStatuses,
  orderChanges,
  trackingStatus,
  statusFields,
  trackingSteps,
} from './fulfillment.js';

const original = {
  status: 'Approved',
  fulfillmentStatus: 'Unfulfilled',
  shippedAt: '',
  deliveredAt: '',
  paymentVerifiedAt: '',
};
const now = '2026-12-22T04:00:00.000Z';

test('direct delivery timestamps only the delivery', () => {
  assert.deepEqual(orderChanges(original, { fulfillmentStatus: 'Delivered' }, now), {
    status: 'Delivered',
    fulfillmentStatus: 'Delivered',
    deliveredAt: now,
  });
});

test('every dropdown transition agrees with customer tracking', () => {
  for (const from of fulfillmentStatuses) {
    const order = { ...original, ...statusFields(original, 'fulfillmentStatus', from) };
    for (const to of fulfillmentStatuses) {
      const saved = { ...order, ...orderChanges(order, { fulfillmentStatus: to }, now) };
      assert.equal(saved.fulfillmentStatus, to);
      assert.equal(
        saved.status,
        to === 'Unfulfilled' ? (from === 'Unfulfilled' ? 'Approved' : 'Pending Approval') : to,
      );
      assert.equal(trackingStatus(saved), saved.status);
      if (to !== 'Cancelled') assert.ok(trackingSteps.includes(trackingStatus(saved)));
    }
  }
});

test('transaction editor normalizes empty values and preserves previous dates', () => {
  const saved = orderChanges(original, { ...original, shippedAt: '  ', fulfillmentStatus: 'Processing' });
  assert.equal(saved.shippedAt, null);
  assert.equal(saved.paymentVerifiedAt, null);
  assert.equal(saved.deliveredAt, null);
  const prior = { ...original, shippedAt: now, deliveredAt: now, paymentVerifiedAt: now };
  const patch = orderChanges(prior, { ...original, fulfillmentStatus: 'Delivered' });
  for (const k of ['paymentVerifiedAt', 'shippedAt', 'deliveredAt']) assert.equal(patch[k], undefined);
  assert.throws(() => orderChanges(original, { paymentVerifiedAt: 'bad date' }));
});

test('status-only saves synchronize fulfillment and leave unrelated fields untouched', () => {
  const shipped = { ...original, ...orderChanges(original, { status: 'Shipped' }, now) };
  assert.equal(shipped.fulfillmentStatus, 'Shipped');
  assert.equal(shipped.shippedAt, now);
  assert.deepEqual(orderChanges(shipped, { status: 'Delivered' }, now), {
    status: 'Delivered',
    fulfillmentStatus: 'Delivered',
    deliveredAt: now,
  });
  assert.deepEqual(orderChanges(shipped, { courier: 'test' }), { courier: 'test' });
  assert.equal(trackingStatus({ ...shipped, status: 'Refunded' }), 'Refunded');
});
