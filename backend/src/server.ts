import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db, bus, RegistrationFacade } from './facade.js';
import { password as passwordRoutes } from './password.js';
import { extra } from './extra.js';
import { files } from './files.js';
import { chat } from './chat.js';
import { CourseBuilder, CoursePrototype, CourseData } from './patterns/creational.js';
import { Group, Lesson, BaseOffer, Mentoring, PrioritySupport, Certificate, PdfRenderer, HtmlRenderer } from './patterns/structural.js';
import { stateOf, LessonBased, ModuleWeighted, LessonIterator } from './patterns/behavioural.js';

const secret = process.env.JWT_SECRET;
if (!secret) throw new Error('JWT_SECRET manquant');
const app = express();
app.use(cors({ origin: 'http://localhost:5173' }), express.json());

type Handler = (req: Request, res: Response) => Promise<unknown>;
const h = (f: Handler) => (q: Request, r: Response, n: NextFunction) => f(q, r).catch(n);
const auth = (...roles: string[]) => (req: Request, res: Response, next: NextFunction) => {
  try {
    const u = jwt.verify(req.headers.authorization?.split(' ')[1] ?? '', secret) as any;
    if (roles.length && !roles.includes(u.role)) return res.status(403).json({ error: 'Accès refusé' });
    res.locals.user = u; next();
  } catch { res.status(401).json({ error: 'Non connecté' }); }
};
const staff = auth('ADMIN', 'INSTRUCTOR');
const owns = async (res: Response, courseId: number) => {
  const { id, role } = res.locals.user;
  const [c] = await db.query('SELECT instructor_id "i" FROM courses WHERE id=:courseId', { courseId });
  if (!c || (role !== 'ADMIN' && c.i !== id)) throw new Error('Accès refusé à ce cours');
};
const save = (p: CoursePrototype) => {
  const { features, ...d } = p.data;
  return db.query('INSERT INTO courses(title,type,instructor_id,capacity,duration_h,features) VALUES(:title,:type,:instructorId,:capacity,:durationH,:features)',
    { ...d, features: features.join(', ') });
};

app.post('/api/auth/login', h(async (req, res) => {
  const { email, password } = z.object({ email: z.string().email(), password: z.string() }).parse(req.body);
  const [u] = await db.query('SELECT id "id", name "name", role "role", status "status", password_hash "hash" FROM users WHERE email=:email', { email });
  if (!u || !(await bcrypt.compare(password, u.hash))) return res.status(401).json({ error: 'Identifiants invalides' });
  if (u.status !== 'APPROVED') return res.status(403).json({ error: 'Votre compte attend la validation de l’administrateur' });
  const user = { id: u.id, name: u.name, role: u.role };
  res.json({ user, token: jwt.sign(user, secret, { expiresIn: '8h' }) });
}));

app.post('/api/auth/register', h(async (req, res) => {
  const b = z.object({ name: z.string().trim().min(2).max(80), email: z.string().trim().email().max(120), password: z.string().min(8).max(72),
    role: z.enum(['STUDENT', 'INSTRUCTOR']).default('STUDENT') }).parse(req.body);
  const hash = await bcrypt.hash(b.password, 10);
  // seuls étudiant ou formateur sont acceptés : un compte ADMIN ne peut pas être créé par inscription
  try {
    await db.query("INSERT INTO users(name,email,password_hash,role,status) VALUES(:name,:email,:hash,:role,'PENDING')", { name: b.name, email: b.email, hash, role: b.role });
  } catch (e: any) {
    if (e.errorNum === 1) return res.status(409).json({ error: 'Cet e-mail est déjà utilisé' });
    throw e;
  }
  for (const a of await db.query<any>(`SELECT id "id" FROM users WHERE role='ADMIN'`))
    await bus.publish({ userId: a.id, message: `Nouveau compte à valider : ${b.name}` });
  res.status(201).json({ pending: true });
}));

app.get('/api/users/pending', auth('ADMIN'), h(async (_q, res) => res.json(await db.query(
  `SELECT id "id", name "name", email "email", role "role" FROM users WHERE status='PENDING' ORDER BY id`))));
app.put('/api/users/:id/approve', auth('ADMIN'), h(async (req, res) => {
  const id = Number(req.params.id);
  const [u] = await db.query<any>(`SELECT id "id" FROM users WHERE id=:id AND status='PENDING'`, { id });
  if (u) {
    await db.query(`UPDATE users SET status='APPROVED' WHERE id=:id`, { id });
    await bus.publish({ userId: id, message: 'Votre compte a été approuvé' });
  }
  res.json({ ok: true });
}));
app.delete('/api/users/:id', auth('ADMIN'), h(async (req, res) => {
  await db.query(`DELETE FROM users WHERE id=:id AND status='PENDING'`, { id: Number(req.params.id) }); res.json({ ok: true });
}));

app.use('/api/auth', passwordRoutes);
app.use('/api', extra(auth));
app.use('/api', files(auth));
app.use('/api', chat(auth));

app.get('/api/courses', auth(), h(async (_q, res) => {
  const { id, role } = res.locals.user;
  const filter = role === 'INSTRUCTOR'
    ? 'WHERE v.instructor_id=:me'
    : role === 'STUDENT'
      ? "WHERE (v.status='PUBLISHED' OR r.id IS NOT NULL)"
      : '';
  const binds = role === 'INSTRUCTOR' ? { studentId: id, me: id } : { studentId: id };
  res.json(await db.query(
    `SELECT v.id "id", title "title", type "type", v.status "status", instructor "instructor", v.instructor_id "instructorId", v.capacity "capacity", seats "seats", features "features",
     r.id "regId", r.status "regStatus" FROM v_courses v LEFT JOIN registrations r ON r.course_id=v.id AND r.student_id=:studentId ${filter} ORDER BY v.id`,
    binds
  ));
}));

app.post('/api/courses', auth('INSTRUCTOR'), h(async (req, res) => {
  const b = z.object({ title: z.string().min(3).max(120), type: z.enum(['ONLINE', 'INPERSON', 'HYBRID']), capacity: z.number().int().positive(),
    durationH: z.number().positive(), instructorId: z.number().optional(), mentoring: z.boolean().optional(), priority: z.boolean().optional() }).parse(req.body);
  const { id, role } = res.locals.user;
  const p = new CourseBuilder().title(b.title).type(b.type).capacity(b.capacity).duration(b.durationH)
    .instructor(role === 'ADMIN' ? b.instructorId ?? id : id).build();
  let offer = new BaseOffer(p.data.features);
  if (b.mentoring) offer = new Mentoring(offer) as any;
  if (b.priority) offer = new PrioritySupport(offer) as any;
  p.data.features = offer.features();
  await save(p); res.status(201).json({ ok: true });
}));

app.post('/api/courses/:id/duplicate', auth('INSTRUCTOR'), h(async (req, res) => {
  const courseId = Number(req.params.id); await owns(res, courseId);
  const [c] = await db.query<any>('SELECT title "title", type "type", instructor_id "instructorId", capacity "capacity", duration_h "durationH", features "features" FROM courses WHERE id=:courseId', { courseId });
  await save(new CoursePrototype({ ...c, features: c.features?.split(', ') ?? [] } as CourseData).clone({ title: `${c.title} (copie)`.slice(0, 120) }));
  res.status(201).json({ ok: true });
}));

app.put('/api/courses/:id/publish', auth('INSTRUCTOR'), h(async (req, res) => {
  const id = Number(req.params.id); await owns(res, id);
  await db.query('BEGIN publish_course(:id); END;', { id }); res.json({ ok: true });
}));

app.post('/api/registrations', auth('STUDENT'), h(async (req, res) => {
  const courseId = z.number().parse(req.body.courseId);
  await new RegistrationFacade().register(res.locals.user.id, courseId);
  const [c] = await db.query<any>('SELECT instructor_id "i", title "title" FROM courses WHERE id=:courseId', { courseId });
  if (c) await bus.publish({ userId: c.i, message: `Nouvelle demande d’inscription : ${c.title}` });
  res.status(201).json({ ok: true });
}));
app.get('/api/registrations', auth('INSTRUCTOR'), h(async (_q, res) => res.json(await db.query(
  'SELECT r.id "id", u.name "student", c.title "course", r.status "status" FROM registrations r JOIN users u ON u.id=r.student_id JOIN courses c ON c.id=r.course_id WHERE c.instructor_id=:me ORDER BY r.id DESC', { me: res.locals.user.id }))));

app.put('/api/registrations/:id/:action', auth(), h(async (req, res) => {
  const action = z.enum(['approve', 'reject', 'cancel']).parse(req.params.action);
  const id = Number(req.params.id), me = res.locals.user;
  const studentId = await db.tx(async c => {
    const r = (await c.execute<any>('SELECT r.status "status", r.student_id "studentId", c.instructor_id "instructorId" FROM registrations r JOIN courses c ON c.id=r.course_id WHERE r.id=:id FOR UPDATE OF r.status', { id })).rows?.[0];
    const allowed = r && (action === 'cancel'
      ? me.role === 'ADMIN' || r.studentId === me.id
      : me.role === 'INSTRUCTOR' && r.instructorId === me.id);
    if (!allowed) throw new Error('Accès refusé');
    await c.execute('UPDATE registrations SET status=:status WHERE id=:id', { status: stateOf(r.status)[action](), id });
    return r.studentId as number;
  });
  await bus.publish({ userId: studentId, message: { approve: 'Inscription approuvée', reject: 'Inscription refusée', cancel: 'Inscription annulée' }[action] });
  res.json({ ok: true });
}));

async function tree(regId: number, me: { id: number; role: string }) {
  const [r] = await db.query<any>(
    `SELECT r.student_id "studentId", r.course_id "courseId", r.status "status", c.title "course", c.instructor_id "instructorId",
            u.name "student", inst.name "instructor"
     FROM registrations r
     JOIN courses c ON c.id=r.course_id
     JOIN users u ON u.id=r.student_id
     JOIN users inst ON inst.id=c.instructor_id
     WHERE r.id=:regId`,
    { regId }
  );
  const allowed = r && (me.role === 'ADMIN' || (me.role === 'INSTRUCTOR' && r.instructorId === me.id) || r.studentId === me.id);
  if (!allowed) throw new Error('Accès refusé');
  const rows = await db.query<any>(
    `SELECT l.id "id", l.title "title", l.module_name "module", p.lesson_id "done"
     FROM registrations r JOIN lessons l ON l.course_id=r.course_id LEFT JOIN lesson_progress p ON p.lesson_id=l.id AND p.registration_id=r.id
     WHERE r.id=:regId ORDER BY l.id`,
    { regId }
  );
  const root = new Group(r.course), modules = new Map<string, Group>();
  for (const x of rows) {
    if (!modules.has(x.module)) { const g = new Group(x.module); modules.set(x.module, g); root.add(g); }
    modules.get(x.module)!.add(new Lesson(x.title, !!x.done));
  }
  return { r, rows, root };
}

app.get('/api/progress/:regId', auth(), h(async (req, res) => {
  const { rows, root } = await tree(Number(req.params.regId), res.locals.user);
  const strategy = req.query.mode === 'weighted' ? new ModuleWeighted() : new LessonBased();
  res.json({ percent: strategy.compute(root), lessons: rows, outline: [...new LessonIterator(root)].map(l => l.title) });
}));

app.put('/api/progress/:regId/lessons/:lessonId', auth('STUDENT'), h(async (req, res) => {
  const regId = Number(req.params.regId), lessonId = Number(req.params.lessonId);
  const { r } = await tree(regId, res.locals.user);
  if (r.status !== 'CONFIRMED') throw new Error('Inscription non confirmée');
  await db.query(`INSERT INTO lesson_progress SELECT r.id, l.id FROM registrations r JOIN lessons l ON l.course_id=r.course_id
    WHERE r.id=:regId AND l.id=:lessonId AND NOT EXISTS(SELECT 1 FROM lesson_progress p WHERE p.registration_id=r.id AND p.lesson_id=l.id)`, { regId, lessonId });
  const { root } = await tree(regId, res.locals.user);
  if (new LessonBased().compute(root) === 100) {
    await db.query('UPDATE registrations SET status=:status WHERE id=:regId', { status: stateOf('CONFIRMED').complete(), regId });

    const [rules] = await db.query<any>(
      `SELECT min_lesson_pct "minLessonPct", min_avg_grade "minAvgGrade", require_instructor_validation "requireValidation"
       FROM certificate_rules WHERE id=1`
    );
    const [grades] = await db.query<any>(
      `SELECT COUNT(a.id) "totalAssignments", COUNT(s.grade) "gradedCount", AVG(s.grade) "avgGrade"
       FROM assignments a LEFT JOIN submissions s ON s.assignment_id=a.id AND s.student_id=:studentId
       WHERE a.course_id=:courseId`,
      { courseId: r.courseId, studentId: r.studentId }
    );
    await bus.publish({ userId: r.instructorId, message: `${r.student} a terminé toutes les leçons (${r.course}) : préparez le quiz` });
    const meetsGrades = !grades?.totalAssignments || (grades.gradedCount > 0 && Number(grades.avgGrade) >= Number(rules?.minAvgGrade ?? 10));

    if (rules && Number(rules.requireValidation) === 0 && meetsGrades) {
      const certNumber = `AZL-${String(regId).padStart(6, '0')}`;
      await db.query(
        `MERGE INTO certificates c USING dual ON (c.registration_id=:regId)
         WHEN NOT MATCHED THEN INSERT(registration_id,cert_number,issued_by,status) VALUES(:regId,:certNumber,:instructorId,'ISSUED')`,
        { regId, certNumber, instructorId: r.instructorId }
      );
      await bus.publish({ userId: r.studentId, message: `Certificat disponible : ${r.course}` });
    } else {
      await bus.publish({ userId: r.studentId, message: `Formation terminée : certificat en attente de validation (${r.course})` });
      await bus.publish({ userId: r.instructorId, message: `Certificat à valider : ${r.student} (${r.course})` });
    }
  }
  res.json({ ok: true });
}));

app.get('/api/certificates/:regId/download', auth(), h(async (req, res) => {
  const regId = Number(req.params.regId);
  const { r } = await tree(regId, res.locals.user);
  const [cert] = await db.query<any>(
    `SELECT cert_number "certNumber", TO_CHAR(issued_at,'DD/MM/YYYY') "issuedDate", status "status"
     FROM certificates WHERE registration_id=:regId`,
    { regId }
  );
  if (!cert || cert.status !== 'ISSUED') throw new Error('Certificat non validé ou révoqué');
  const renderer = req.query.format === 'html' ? new HtmlRenderer() : new PdfRenderer();
  res.type(renderer.mime).send(
    await new Certificate(renderer).export(cert.certNumber, r.student, r.course, r.instructor, cert.issuedDate)
  );
}));

app.get('/api/notifications', auth(), h(async (_q, res) => res.json(await db.query(
  'SELECT id "id", message "message", is_read "read" FROM notifications WHERE user_id=:userId ORDER BY id DESC', { userId: res.locals.user.id }))));
app.put('/api/notifications/:id/read', auth(), h(async (req, res) => {
  await db.query('UPDATE notifications SET is_read=1 WHERE id=:id AND user_id=:userId', { id: Number(req.params.id), userId: res.locals.user.id }); res.json({ ok: true });
}));
app.put('/api/notifications/read-all', auth(), h(async (_q, res) => {
  await db.query('UPDATE notifications SET is_read=1 WHERE user_id=:userId', { userId: res.locals.user.id }); res.json({ ok: true });
}));

app.use((e: any, _q: Request, res: Response, _n: NextFunction) => {
  console.error(e);
  const msg = e.errorNum === 1 ? 'Déjà inscrit' : e instanceof z.ZodError ? 'Données invalides' : e.errorNum ? 'Erreur base de données' : e.message;
  res.status(400).json({ error: msg });
});
app.listen(4000, () => console.log('API sur http://localhost:4000'));
