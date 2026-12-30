-- Compte administrateur uniquement. Mot de passe défini par : npm run seed
INSERT INTO users(name,email,password_hash,role) VALUES('Admin','admin@coursehub.test','!','ADMIN');
COMMIT;
