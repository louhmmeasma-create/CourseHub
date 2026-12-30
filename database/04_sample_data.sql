INSERT INTO users(name,email,password_hash,role) VALUES('Admin','admin@coursehub.test','!','ADMIN');
INSERT INTO users(name,email,password_hash,role) VALUES('Sara Alami','prof@coursehub.test','!','INSTRUCTOR');
INSERT INTO users(name,email,password_hash,role) VALUES('Yassine','etudiant@coursehub.test','!','STUDENT');
INSERT INTO courses(title,type,status,instructor_id,capacity,duration_h) SELECT 'Design Patterns','ONLINE','PUBLISHED',id,30,20 FROM users WHERE role='INSTRUCTOR';
INSERT INTO lessons(course_id,module_name,title) SELECT id,'Création','Singleton' FROM courses;
INSERT INTO lessons(course_id,module_name,title) SELECT id,'Création','Factory' FROM courses;
INSERT INTO lessons(course_id,module_name,title) SELECT id,'Comportement','Observer' FROM courses;
COMMIT;
