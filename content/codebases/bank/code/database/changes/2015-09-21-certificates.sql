-- TP-1015: certificates of deposit move out of the filing cabinet. The rate is in percent for one year.
CREATE TABLE certificates (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers (id),
  amount_cents INTEGER NOT NULL,
  yearly_rate REAL NOT NULL
);
