-- À exécuter une fois avec l'utilisateur coursehub
ALTER TABLE users ADD (reset_hash VARCHAR2(64), reset_expires DATE);
