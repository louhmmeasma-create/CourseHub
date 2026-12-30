-- À exécuter une fois avec l'utilisateur coursehub. Les comptes existants restent approuvés.
ALTER TABLE users ADD status VARCHAR2(10) DEFAULT 'APPROVED' NOT NULL CHECK(status IN('PENDING','APPROVED'));
