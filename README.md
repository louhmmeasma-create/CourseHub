# CourseHub (version 1, cœur du projet)
## Installation
1. SQL Developer : exécuter `database/01` (SYSTEM), puis `02` à `07` et `09` à `16`, dans l’ordre (utilisateur coursehub). `08` sert seulement à supprimer les données de démonstration.
2. `cd backend && npm install && cp .env.example .env` (adapter les valeurs), `npm run seed`, `npm run dev`
3. `cd frontend && npm install && npm run dev`, ouvrir http://localhost:5173
Compte : admin@coursehub.test, mot de passe `Demo1234!` (à changer). Les étudiants et formateurs s’inscrivent, puis l’admin les valide.

## API
POST /api/auth/login · GET, POST /api/courses · POST /api/courses/:id/duplicate · PUT /api/courses/:id/publish
GET, POST /api/registrations · PUT /api/registrations/:id/(approve|reject|cancel)
GET /api/progress/:regId · PUT /api/progress/:regId/lessons/:lessonId
GET /api/certificates/:regId/download · GET /api/notifications · PUT /api/notifications/read-all

## Fonctionnalités
Trois rôles (admin, formateur, étudiant), cours et leçons avec supports PDF, inscriptions, progression, devoirs, certificats, événements, notifications, messagerie, interface FR / EN / AR et mode sombre.
