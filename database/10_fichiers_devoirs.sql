-- A executer une seule fois, connexion coursehub (F5)
CREATE TABLE submission_files(
  assignment_id NUMBER NOT NULL REFERENCES assignments ON DELETE CASCADE,
  student_id NUMBER NOT NULL REFERENCES users ON DELETE CASCADE,
  filename VARCHAR2(200) NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY(assignment_id, student_id));
