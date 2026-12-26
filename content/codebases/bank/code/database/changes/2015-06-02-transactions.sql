-- TP-0913: the branches want to see monthly statements.
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers (id),
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  posted_at TEXT NOT NULL
);
