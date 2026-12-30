-- A executer une seule fois, connexion coursehub (F5)
CREATE TABLE lesson_files(
  lesson_id NUMBER PRIMARY KEY REFERENCES lessons ON DELETE CASCADE,
  filename VARCHAR2(200) NOT NULL,
  data BLOB NOT NULL);
