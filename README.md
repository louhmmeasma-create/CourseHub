# CourseHub (version 1, cœur du projet)
## Installation
1. SQL Developer : exécuter `database/01` (SYSTEM), puis `02` à `07` (utilisateur coursehub).
2. `cd backend && npm install && cp .env.example .env` (adapter les valeurs), `npm run seed`, `npm run dev`
3. `cd frontend && npm install && npm run dev`, ouvrir http://localhost:5173
Compte : admin@coursehub.test, mot de passe `Demo1234!` (à changer). Les étudiants et formateurs s’inscrivent, puis l’admin les valide.

## API
POST /api/auth/login · GET, POST /api/courses · POST /api/courses/:id/duplicate · PUT /api/courses/:id/publish
GET, POST /api/registrations · PUT /api/registrations/:id/(approve|reject|cancel)
GET /api/progress/:regId · PUT /api/progress/:regId/lessons/:lessonId
GET /api/certificates/:regId/download · GET /api/notifications · PUT /api/notifications/read-all

## Pas encore fait
Devoirs, événements et calendrier, gestion des utilisateurs/étudiants, profil et inscription, édition/suppression de cours et de leçons,
graphiques et widgets du tableau de bord, catégories, triggers, shadcn/ui, React Router, TanStack Query, design complet de la maquette.
Schéma simplifié : rôle dans USERS, module dans LESSONS. Projet non testé avec Oracle.
