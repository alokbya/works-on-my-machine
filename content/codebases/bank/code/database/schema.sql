-- The tables of the customer database.
-- Dates are text, such as '2015-10-31 23:59:42', and money is a whole number of cents.
CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  branch TEXT NOT NULL,
  phone TEXT NOT NULL,
  customer_since TEXT NOT NULL,
  last_contacted_on TEXT
);
CREATE TABLE accounts (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers (id),
  nickname TEXT NOT NULL,
  opened_on TEXT NOT NULL,
  closed_on TEXT
);
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers (id),
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  posted_at TEXT NOT NULL
);
CREATE TABLE certificates (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers (id),
  amount_cents INTEGER NOT NULL,
  yearly_rate REAL NOT NULL
);
