-- À exécuter une seule fois, connexion coursehub (F5)
CREATE TABLE certificate_rules(
  id NUMBER PRIMARY KEY CHECK(id=1),
  min_lesson_pct NUMBER DEFAULT 100 NOT NULL CHECK(min_lesson_pct BETWEEN 0 AND 100),
  min_avg_grade NUMBER DEFAULT 10 NOT NULL CHECK(min_avg_grade BETWEEN 0 AND 20),
  require_instructor_validation NUMBER(1) DEFAULT 1 NOT NULL CHECK(require_instructor_validation IN(0,1))
);
INSERT INTO certificate_rules(id, min_lesson_pct, min_avg_grade, require_instructor_validation) VALUES(1, 100, 10, 1);

CREATE TABLE certificates(
  id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  registration_id NUMBER NOT NULL UNIQUE REFERENCES registrations ON DELETE CASCADE,
  cert_number VARCHAR2(30) NOT NULL UNIQUE,
  issued_by NUMBER REFERENCES users,
  issued_at DATE DEFAULT SYSDATE NOT NULL,
  status VARCHAR2(12) DEFAULT 'ISSUED' NOT NULL CHECK(status IN('ISSUED','REVOKED'))
);
COMMIT;
