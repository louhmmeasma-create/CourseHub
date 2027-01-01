-- A executer une seule fois, connexion coursehub (F5)
CREATE TABLE assignment_files(
  assignment_id NUMBER PRIMARY KEY REFERENCES assignments ON DELETE CASCADE,
  filename VARCHAR2(200) NOT NULL,
  data BLOB NOT NULL);
