-- SQLite has no date or decimal type. Dates are ISO text, which sorts correctly and is readable in Rowkeeper.
-- Money is a whole number of cents, because SQLite's own fractions are not exact.
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE accounts (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers (id),
  nickname TEXT NOT NULL,
  closed_on TEXT
);
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers (id),
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  posted_at TEXT NOT NULL
);

INSERT INTO customers (id, name) VALUES
  (1, 'Ruth Adeyemi'),
  (2, 'Walter Lindqvist'),
  (3, 'Priscilla Boone');

INSERT INTO accounts (id, customer_id, nickname, closed_on) VALUES
  (101, 1, 'Old checking', '2014-03-07 00:00:00'),
  (102, 2, 'Checking', NULL),
  (103, 3, 'Checking', NULL);

INSERT INTO transactions (customer_id, description, amount_cents, posted_at) VALUES
  (3, 'Interest',               125, '2015-09-30 23:50:00'),
  (3, 'Payroll deposit',     150000, '2015-10-01 00:00:00'),
  (3, 'Electric company',     -32000, '2015-10-09 08:30:00'),
  (3, 'Grocery store',         -4815, '2015-10-17 17:42:10'),
  (3, 'Bakery',                -1735, '2015-10-28 07:55:31'),
  (3, 'Hardware store',        -4225, '2015-10-31 10:14:05'),
  (3, 'Online bookshop',       -1999, '2015-10-31 23:59:42'),
  (3, 'Rent, scheduled',      -50000, '2015-11-01 00:00:00'),
  (3, 'Coffee',                 -450, '2015-11-02 09:12:00'),
  (2, 'Gas station',           -3100, '2015-10-31 12:00:00');
