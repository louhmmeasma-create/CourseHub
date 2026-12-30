-- DÉFINITIF. Seulement pour une base existante : supprime les cours "Design Patterns",
-- les comptes de démo prof@ et etudiant@ et tous les cours de ce prof. Le compte admin reste.
-- Exécuter avec l'utilisateur coursehub (F5).
DELETE FROM lesson_progress WHERE registration_id IN (SELECT id FROM registrations WHERE course_id IN (SELECT id FROM courses WHERE title LIKE 'Design Patterns%' OR instructor_id IN (SELECT id FROM users WHERE email IN('prof@coursehub.test','etudiant@coursehub.test'))) OR student_id IN (SELECT id FROM users WHERE email IN('prof@coursehub.test','etudiant@coursehub.test')));
DELETE FROM registrations WHERE course_id IN (SELECT id FROM courses WHERE title LIKE 'Design Patterns%' OR instructor_id IN (SELECT id FROM users WHERE email IN('prof@coursehub.test','etudiant@coursehub.test'))) OR student_id IN (SELECT id FROM users WHERE email IN('prof@coursehub.test','etudiant@coursehub.test'));
DELETE FROM submissions WHERE student_id IN (SELECT id FROM users WHERE email IN('prof@coursehub.test','etudiant@coursehub.test'));
DELETE FROM courses WHERE id IN (SELECT id FROM courses WHERE title LIKE 'Design Patterns%' OR instructor_id IN (SELECT id FROM users WHERE email IN('prof@coursehub.test','etudiant@coursehub.test')));
DELETE FROM notifications WHERE user_id IN (SELECT id FROM users WHERE email IN('prof@coursehub.test','etudiant@coursehub.test'));
DELETE FROM users WHERE email IN('prof@coursehub.test','etudiant@coursehub.test');
COMMIT;
