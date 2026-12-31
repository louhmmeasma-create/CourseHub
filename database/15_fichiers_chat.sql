-- A executer une seule fois, connexion coursehub (F5), apres le script 14
CREATE TABLE message_files(
  message_id NUMBER PRIMARY KEY REFERENCES messages ON DELETE CASCADE,
  filename VARCHAR2(200) NOT NULL,
  data BLOB NOT NULL);
