CREATE TABLE accounts (
  id INTEGER PRIMARY KEY,
  paper_statements INTEGER NOT NULL
);
CREATE TABLE fees (
  account_id INTEGER NOT NULL REFERENCES accounts (id),
  month TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  UNIQUE (account_id, month)
);
INSERT INTO accounts (id, paper_statements) VALUES (1, 1), (2, 0), (3, 1);
