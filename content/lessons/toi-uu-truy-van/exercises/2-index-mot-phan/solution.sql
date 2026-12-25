CREATE INDEX booking_pending_deadline ON booking (confirm_deadline)
WHERE status = 'PENDING';
