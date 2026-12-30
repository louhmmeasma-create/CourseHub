-- A executer UNE seule fois, connexion coursehub (F5)
CREATE TABLE messages(id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 sender_id NUMBER NOT NULL REFERENCES users ON DELETE CASCADE,
 receiver_id NUMBER NOT NULL REFERENCES users ON DELETE CASCADE,
 body VARCHAR2(1000 CHAR) NOT NULL, is_read NUMBER(1) DEFAULT 0 NOT NULL, created_at DATE DEFAULT SYSDATE NOT NULL);

CREATE TABLE certificate_requests(registration_id NUMBER PRIMARY KEY REFERENCES registrations ON DELETE CASCADE,
 requested_at DATE DEFAULT SYSDATE NOT NULL);

-- Exemple de test : un quiz dans chaque cours qui n'en a pas encore
INSERT INTO assignments(course_id,title,instructions,kind,due_date)
SELECT c.id, 'Quiz final (exemple)',
 '1) Citez deux notions importantes vues dans ce cours.' || CHR(10) ||
 '2) Expliquez l''une de ces notions avec un exemple.' || CHR(10) ||
 '3) Comment allez-vous l''utiliser dans un projet ?',
 'TEST', SYSDATE+30
FROM courses c WHERE NOT EXISTS(SELECT 1 FROM assignments a WHERE a.course_id=c.id AND a.kind='TEST');
COMMIT;
