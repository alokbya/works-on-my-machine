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

INSERT INTO customers (id, name, city, branch, phone, customer_since, last_contacted_on) VALUES
  (1,  'Ruth Adeyemi',         'Harlow Falls', 'Main Street',    '555-0114', '1998-04-02', '2015-09-14 09:20:00'),
  (2,  'Walter Lindqvist',     'Harlow Falls', 'Main Street',    '555-0127', '2003-11-19', '2015-10-28 16:40:00'),
  (3,  'Priscilla Boone',      'Cedar Notch',  'Grain Exchange', '555-0161', '2009-02-06', '2015-11-12 11:05:00'),
  (4,  'Harold Nyberg',        'Cedar Notch',  'Grain Exchange', '555-0138', '1987-06-30', NULL),
  (5,  'Denise Okafor',        'Millrace',     'Depot Road',     '555-0172', '2001-08-13', '2014-12-01 10:30:00'),
  (6,  'Thomas Vance',         'Harlow Falls', 'Main Street',    '555-0109', '2011-01-24', NULL),
  (7,  'Ingrid Solheim',       'Millrace',     'Depot Road',     '555-0155', '1994-10-05', '2013-05-22 14:15:00'),
  (8,  'Curtis Whitehorse',    'Cedar Notch',  'Grain Exchange', '555-0143', '2006-03-17', '2015-02-09 08:55:00'),
  (9,  'Marguerite Dupuis',    'Millrace',     'Depot Road',     '555-0190', '2014-07-08', NULL),
  (10, 'Leonard Pruitt',       'Harlow Falls', 'Main Street',    '555-0166', '1979-12-11', '2012-08-30 15:10:00'),
  (11, 'Yolanda Reyes',        'Cedar Notch',  'Grain Exchange', '555-0121', '2008-05-29', '2015-11-03 10:15:00'),
  (12, 'Bernard Kowalczyk',    'Harlow Falls', 'Main Street',    '555-0184', '1990-09-21', NULL);

INSERT INTO accounts (id, customer_id, nickname, opened_on, closed_on) VALUES
  (101, 1,  'Old checking',      '1998-04-02', '2014-03-07'),
  (102, 2,  'Checking',          '2003-11-19', NULL),
  (103, 3,  'Checking',          '2009-02-06', NULL),
  (104, 3,  'Vacation fund',     '2010-05-14', '2013-01-04'),
  (105, 4,  'Farm account',      '1987-06-30', '2012-06-29'),
  (106, 5,  'Checking',          '2001-08-13', '2014-11-26'),
  (107, 5,  'Savings',           '2001-08-13', '2014-11-28'),
  (108, 6,  'Student checking',  '2011-01-24', '2015-06-05'),
  (109, 6,  'Checking',          '2015-06-05', NULL),
  (110, 7,  'Savings',           '1994-10-05', '2013-05-22'),
  (111, 8,  'Checking',          '2006-03-17', '2015-02-06'),
  (112, 9,  'Savings',           '2014-07-08', NULL),
  (113, 10, 'Christmas club',    '1979-12-11', '2012-08-31'),
  (114, 11, 'Bakery, expenses',  '2008-05-29', '2015-08-17'),
  (115, 11, 'Bakery, payroll',   '2008-05-29', NULL),
  (116, 12, 'Checking',          '1990-09-21', '2009-04-15'),
  (117, 12, 'Savings',           '1990-09-21', '2009-04-15'),
  (118, 12, 'Emergency savings', '1996-02-02', '2009-04-16');

INSERT INTO transactions (customer_id, description, amount_cents, posted_at) VALUES
  (3,  'Interest',                125, '2015-09-30 23:50:00'),
  (3,  'Payroll deposit',      150000, '2015-10-01 00:00:00'),
  (3,  'Electric company',     -32000, '2015-10-09 08:30:00'),
  (3,  'Grocery store',         -4815, '2015-10-17 17:42:10'),
  (3,  'Bakery',                -1735, '2015-10-28 07:55:31'),
  (3,  'Hardware store',        -4225, '2015-10-31 10:14:05'),
  (3,  'Online bookshop',       -1999, '2015-10-31 23:59:42'),
  (3,  'Rent, scheduled',      -50000, '2015-11-01 00:00:00'),
  (3,  'Coffee',                 -450, '2015-11-02 09:12:00'),
  (2,  'Pension',              184250, '2015-10-02 00:00:00'),
  (2,  'Pharmacy',              -2340, '2015-10-12 11:05:48'),
  (2,  'Gas station',           -3100, '2015-10-31 12:00:00'),
  (6,  'Payroll deposit',       98000, '2015-10-15 00:00:00'),
  (6,  'Pizza',                 -1875, '2015-10-16 19:31:02'),
  (6,  'Pizza',                 -1875, '2015-10-17 19:28:44'),
  (6,  'Gym membership',        -2999, '2015-10-20 04:00:00'),
  (9,  'Interest',                 82, '2015-10-30 23:50:00'),
  (11, 'Card payments',        412300, '2015-10-05 21:00:00'),
  (11, 'Flour, wholesale',     -88150, '2015-10-07 06:12:37'),
  (11, 'Payroll',             -240000, '2015-10-30 00:00:00'),
  (1,  'Certificate interest, 3rd quarter', 4500, '2015-09-30 23:50:00'),
  (10, 'Certificate interest, 3rd quarter', 5595, '2015-09-30 23:50:00'),
  (8,  'Certificate, first deposit',      900000, '2015-11-06 10:20:00');

INSERT INTO certificates (id, customer_id, amount_cents, yearly_rate) VALUES
  (2001, 1,  1200000, 1.50),
  (2002, 4,   570000, 0.90),
  (2003, 5,   860000, 1.35),
  (2004, 7,  2000000, 1.65),
  (2005, 8,   900000, 0.55),
  (2006, 10, 1500000, 1.35),
  (2007, 10,  250000, 0.85),
  (2008, 12, 1020000, 1.05),
  (2009, 3,   400000, 0.80);
