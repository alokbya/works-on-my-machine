-- TP-1022: the letters team writes down when somebody last talked to a customer. Empty means never.
ALTER TABLE customers ADD COLUMN last_contacted_on TEXT;
