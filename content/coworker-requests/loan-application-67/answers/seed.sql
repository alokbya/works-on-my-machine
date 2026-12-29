CREATE TABLE applications (
  id INTEGER PRIMARY KEY,
  applicant TEXT NOT NULL,
  purpose TEXT NOT NULL,
  account_number TEXT NOT NULL
);
INSERT INTO applications (id, applicant, purpose, account_number) VALUES
  (1, 'Edith Marlowe', 'A tractor', '3051884417'),
  (2, 'Otis Granger', 'Another tractor', '3051880062');
