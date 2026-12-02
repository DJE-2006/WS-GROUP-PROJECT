USE cleartrack;

INSERT INTO offices (id, name, description) VALUES
  (1, 'Library',    'Borrowed books and library fines'),
  (2, 'Registrar',  'Academic records and enrollment documents'),
  (3, 'Accounting', 'Tuition balances and other fees');

INSERT INTO requirements (office_id, title, description) VALUES
  (1, 'Return all borrowed books', 'All books checked out under your name must be returned.'),
  (1, 'Settle library fines',      'Pay any overdue or damage fines at the circulation desk.'),
  (2, 'Submit Form 138 / transcript', 'Provide a copy of your report card or transcript of records.'),
  (2, 'Update personal information',  'Confirm your address and contact details are current.'),
  (3, 'Settle tuition balance',    'Your account balance for the term must be zero.'),
  (3, 'Pay miscellaneous fees',    'Laboratory, ID, and other assessed fees.');

INSERT INTO users (full_name, email, password_hash, role, student_no, office_id) VALUES
  -- Demo passwords: admin=Admin123!  staff=Staff123!  student=Student123!
  ('System Administrator', 'admin@cleartrack.test',
   '$2y$12$YZTY.VWjzy1eCBw7qxiiX.Q3/FjSrCie0XQR5rIGuIOnEgkZK/Y/y', 'admin', NULL, NULL),
  ('Library Staff', 'library@cleartrack.test',
   '$2y$12$8z.qoN5qrj.NaLSsbxv0NuGCk0c0aUZsS4/Vz4MeTjKcumQ8uzPfy', 'staff', NULL, 1),
  ('Registrar Staff', 'registrar@cleartrack.test',
   '$2y$12$8z.qoN5qrj.NaLSsbxv0NuGCk0c0aUZsS4/Vz4MeTjKcumQ8uzPfy', 'staff', NULL, 2),
  ('Accounting Staff', 'accounting@cleartrack.test',
   '$2y$12$8z.qoN5qrj.NaLSsbxv0NuGCk0c0aUZsS4/Vz4MeTjKcumQ8uzPfy', 'staff', NULL, 3),
  ('Juan Dela Cruz', 'student@cleartrack.test',
   '$2y$12$pJ6jR3le30esSQKzLTBbeuE1LMOv0ugb4oclEk0zmuMYaslSCeOUe', 'student', '2024-00001', NULL);
