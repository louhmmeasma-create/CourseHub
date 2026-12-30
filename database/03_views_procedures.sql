CREATE OR REPLACE VIEW v_courses AS
SELECT c.id, c.title, c.type, c.status, c.capacity, c.duration_h, c.features, c.instructor_id, u.name instructor,
 c.capacity - (SELECT COUNT(*) FROM registrations r WHERE r.course_id=c.id AND r.status IN('PENDING','CONFIRMED','COMPLETED')) seats
FROM courses c JOIN users u ON u.id=c.instructor_id;

CREATE OR REPLACE PROCEDURE publish_course(p_id NUMBER) AS
BEGIN
  UPDATE courses SET status='PUBLISHED' WHERE id=p_id AND status='DRAFT';
  IF SQL%ROWCOUNT=0 THEN RAISE_APPLICATION_ERROR(-20001,'Cours introuvable ou non brouillon'); END IF;
END;
/
