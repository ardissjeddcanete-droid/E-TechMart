-- Add admin-managed payment, fulfillment, return, and refund tracking to orders.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'Pending Verification',
  ADD COLUMN IF NOT EXISTS payment_reference TEXT,
  ADD COLUMN IF NOT EXISTS payment_proof_url TEXT,
  ADD COLUMN IF NOT EXISTS payment_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_notes TEXT,
  ADD COLUMN IF NOT EXISTS fulfillment_status TEXT NOT NULL DEFAULT 'Unfulfilled',
  ADD COLUMN IF NOT EXISTS courier TEXT,
  ADD COLUMN IF NOT EXISTS tracking_number TEXT,
  ADD COLUMN IF NOT EXISTS shipped_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS return_status TEXT NOT NULL DEFAULT 'None',
  ADD COLUMN IF NOT EXISTS return_reason TEXT,
  ADD COLUMN IF NOT EXISTS return_resolution TEXT,
  ADD COLUMN IF NOT EXISTS refund_amount NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS refund_status TEXT NOT NULL DEFAULT 'Not Requested',
  ADD COLUMN IF NOT EXISTS refund_reference TEXT,
  ADD COLUMN IF NOT EXISTS admin_notes TEXT;

UPDATE public.orders
SET
  payment_status = CASE
    WHEN lower(payment_method) LIKE '%cash on delivery%' THEN 'Pending Collection'
    WHEN status IN ('Delivered','Completed') THEN 'Paid'
    ELSE 'Pending Verification'
  END,
  fulfillment_status = CASE
    WHEN status IN ('Shipped','Delivered') THEN status
    WHEN status IN ('Processing','Packed') THEN status
    WHEN status IN ('Cancelled','Refunded') THEN status
    ELSE 'Unfulfilled'
  END
WHERE payment_status = 'Pending Verification' AND fulfillment_status = 'Unfulfilled';
