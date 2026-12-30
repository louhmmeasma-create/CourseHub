import express, { Request, Response, NextFunction, RequestHandler } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db, bus } from './facade.js';

type Guard = (...roles: string[]) => RequestHandler;
const h = (f: (q: Request, r: Response) => Promise<unknown>) => (q: Request, r: Response, n: NextFunction) => f(q, r).catch(n);
const owns = async (res: Response, courseId: number) => {
  const { id, role } = res.locals.user;
  const [c] = await db.query<any>('SELECT instructor_id "i" FROM courses WHERE id=:courseId', { courseId });
  if (!c || (role !== 'ADMIN' && c.i !== id)) throw new Error('Accès refusé');
};

export function extra(auth: Guard) {
  const r = express.Router(), staff = auth('ADMIN', 'INSTRUCTOR');

  r.get('/events', auth(), h(async (_q, res) => res.json(await db.query(
    `SELECT id "id", title "title", TO_CHAR(event_date,'YYYY-MM-DD') "date", place "place" FROM events ORDER BY event_date`))));
  const Event = z.object({ title: z.string().trim().min(2).max(120), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), place: z.string().max(120).default('') });
  r.post('/events', staff, h(async (q, res) => {
    await db.query(`INSERT INTO events(title,event_date,place) VALUES(:title,TO_DATE(:day,'YYYY-MM-DD'),:place)`, (({ date, ...e }) => ({ ...e, day: date }))(Event.parse(q.body)));
    res.json({ ok: true });
  }));
  r.put('/events/:id', staff, h(async (q, res) => {
    const { date, ...e } = Event.parse(q.body);
    await db.query(`UPDATE events SET title=:title, event_date=TO_DATE(:day,'YYYY-MM-DD'), place=:place WHERE id=:id`, { ...e, day: date, id: Number(q.params.id) });
    res.json({ ok: true });
  }));
  r.delete('/events/:id', staff, h(async (q, res) => { await db.query('DELETE FROM events WHERE id=:id', { id: Number(q.params.id) }); res.json({ ok: true }); }));

  r.get('/assignments', auth(), h(async (_q, res) => {
    const { id: me, role } = res.locals.user;
    const base = `SELECT a.id "id", a.title "title", a.instructions "instructions", a.kind "kind", TO_CHAR(a.due_date,'YYYY-MM-DD') "due", c.title "course"`;
    if (role === 'STUDENT') return res.json(await db.query(`${base}, s.answer "answer", s.grade "grade", s.feedback "feedback" FROM assignments a
      JOIN courses c ON c.id=a.course_id JOIN registrations g ON g.course_id=c.id AND g.student_id=:me AND g.status IN('CONFIRMED','COMPLETED')
      LEFT JOIN submissions s ON s.assignment_id=a.id AND s.student_id=:me ORDER BY a.due_date`, { me }));
    const mine = role === 'ADMIN' ? {} : { me };
    res.json(await db.query(`${base} FROM assignments a JOIN courses c ON c.id=a.course_id ${role === 'ADMIN' ? '' : 'WHERE c.instructor_id=:me'} ORDER BY a.due_date`, mine));
  }));
  r.post('/assignments', staff, h(async (q, res) => {
    const b = z.object({ courseId: z.coerce.number(), title: z.string().trim().min(2).max(120), instructions: z.string().max(1000).default(''),
      kind: z.enum(['TASK', 'TEST']), due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(q.body);
    await owns(res, b.courseId);
    await db.query(`INSERT INTO assignments(course_id,title,instructions,kind,due_date) VALUES(:courseId,:title,:instructions,:kind,TO_DATE(:due,'YYYY-MM-DD'))`, b);
    const students = await db.query<any>(`SELECT student_id "s" FROM registrations WHERE course_id=:courseId AND status='CONFIRMED'`, { courseId: b.courseId });
    for (const x of students) await bus.publish({ userId: x.s, message: `Nouveau devoir : ${b.title}` });
    res.json({ ok: true });
  }));
  r.put('/assignments/:id/submit', auth('STUDENT'), h(async (q, res) => {
    const p = { id: Number(q.params.id), me: res.locals.user.id };
    const answer = z.string().trim().min(1).max(2000).parse(q.body.answer);
    const [ok] = await db.query<any>(`SELECT 1 "x" FROM assignments a JOIN registrations g ON g.course_id=a.course_id
      WHERE a.id=:id AND g.student_id=:me AND g.status='CONFIRMED' AND a.due_date>=TRUNC(SYSDATE)`, p);
    if (!ok) throw new Error('Rendu impossible (date limite ou inscription)');
    await db.query(`MERGE INTO submissions s USING dual ON (s.assignment_id=:id AND s.student_id=:me)
      WHEN MATCHED THEN UPDATE SET answer=:answer WHERE grade IS NULL
      WHEN NOT MATCHED THEN INSERT(assignment_id,student_id,answer) VALUES(:id,:me,:answer)`, { ...p, answer });
    res.json({ ok: true });
  }));
  r.get('/assignments/:id/submissions', staff, h(async (q, res) => {
    const id = Number(q.params.id);
    const [a] = await db.query<any>('SELECT course_id "c" FROM assignments WHERE id=:id', { id });
    await owns(res, a?.c);
    res.json(await db.query(`SELECT s.student_id "studentId", u.name "student", s.answer "answer", s.grade "grade", s.feedback "feedback"
      FROM submissions s JOIN users u ON u.id=s.student_id WHERE s.assignment_id=:id ORDER BY u.name`, { id }));
  }));
  r.put('/assignments/:id/grade/:studentId', staff, h(async (q, res) => {
    const id = Number(q.params.id), studentId = Number(q.params.studentId);
    const b = z.object({ grade: z.coerce.number().min(0).max(20), feedback: z.string().max(500).default('') }).parse(q.body);
    const [a] = await db.query<any>('SELECT course_id "c", title "t" FROM assignments WHERE id=:id', { id });
    await owns(res, a?.c);
    await db.query('UPDATE submissions SET grade=:grade, feedback=:feedback WHERE assignment_id=:id AND student_id=:studentId', { ...b, id, studentId });
    await bus.publish({ userId: studentId, message: `Devoir noté : ${a.t}` });
    res.json({ ok: true });
  }));

  r.put('/courses/:id', staff, h(async (q, res) => {
    const id = Number(q.params.id); await owns(res, id);
    const b = z.object({ title: z.string().trim().min(3).max(120), capacity: z.coerce.number().int().positive() }).parse(q.body);
    await db.query('UPDATE courses SET title=:title, capacity=:capacity WHERE id=:id', { ...b, id }); res.json({ ok: true });
  }));
  r.delete('/courses/:id', staff, h(async (q, res) => {
    const id = Number(q.params.id); await owns(res, id);
    const [n] = await db.query<any>('SELECT COUNT(*) "n" FROM registrations WHERE course_id=:id', { id });
    if (n.n) throw new Error('Impossible : ce cours a des inscriptions');
    await db.query('DELETE FROM courses WHERE id=:id', { id }); res.json({ ok: true });
  }));

  r.get('/courses/:id/lessons', staff, h(async (q, res) => {
    const id = Number(q.params.id); await owns(res, id);
    res.json(await db.query('SELECT id "id", module_name "module", title "title" FROM lessons WHERE course_id=:id ORDER BY id', { id }));
  }));
  r.post('/courses/:id/lessons', staff, h(async (q, res) => {
    const id = Number(q.params.id); await owns(res, id);
    const b = z.object({ module: z.string().trim().min(2).max(100), title: z.string().trim().min(2).max(120) }).parse(q.body);
    await db.query('INSERT INTO lessons(course_id,module_name,title) VALUES(:id,:moduleName,:title)', { id, moduleName: b.module, title: b.title });
    res.json({ ok: true });
  }));
  r.delete('/courses/:id/lessons/:lessonId', staff, h(async (q, res) => {
    const id = Number(q.params.id), lessonId = Number(q.params.lessonId); await owns(res, id);
    const [n] = await db.query<any>(`SELECT COUNT(*) "n" FROM registrations WHERE course_id=:id AND status IN('CONFIRMED','COMPLETED')`, { id });
    if (n.n) throw new Error('Impossible : des étudiants suivent déjà ce cours');
    await db.tx(async c => {
      await c.execute('DELETE FROM lesson_progress WHERE lesson_id IN (SELECT id FROM lessons WHERE id=:lessonId AND course_id=:id)', { lessonId, id });
      await c.execute('DELETE FROM lessons WHERE id=:lessonId AND course_id=:id', { lessonId, id });
    });
    res.json({ ok: true });
  }));

  r.get('/accounts', auth('ADMIN'), h(async (_q, res) => res.json(await db.query(
    `SELECT id "id", name "name", email "email", role "role" FROM users WHERE status='APPROVED' ORDER BY role, name`))));
  r.delete('/accounts/:id', auth('ADMIN'), h(async (q, res) => {
    const id = Number(q.params.id);
    const [u] = await db.query<any>('SELECT role "role" FROM users WHERE id=:id', { id });
    if (!u || u.role === 'ADMIN') throw new Error('Impossible de supprimer ce compte');
    const [n] = await db.query<any>('SELECT COUNT(*) "n" FROM courses WHERE instructor_id=:id', { id });
    if (n.n) throw new Error('Supprimez d’abord les cours de ce formateur');
    await db.tx(async c => {
      for (const sql of [
        'DELETE FROM lesson_progress WHERE registration_id IN (SELECT id FROM registrations WHERE student_id=:id)',
        'DELETE FROM registrations WHERE student_id=:id', 'DELETE FROM submissions WHERE student_id=:id',
        'DELETE FROM notifications WHERE user_id=:id', 'DELETE FROM users WHERE id=:id']) await c.execute(sql, { id });
    });
    res.json({ ok: true });
  }));

  r.get('/students', auth('ADMIN'), h(async (_q, res) => res.json(await db.query(
    `SELECT u.id "id", u.name "name", u.email "email", (SELECT COUNT(*) FROM registrations g WHERE g.student_id=u.id) "courses"
     FROM users u WHERE u.role='STUDENT' AND u.status='APPROVED' ORDER BY u.name`))));

  r.put('/me', auth(), h(async (q, res) => {
    const b = z.object({ name: z.string().trim().min(2).max(80) }).parse(q.body);
    await db.query('UPDATE users SET name=:name WHERE id=:me', { ...b, me: res.locals.user.id }); res.json({ ok: true });
  }));
  r.put('/me/password', auth(), h(async (q, res) => {
    const b = z.object({ current: z.string(), next: z.string().min(8).max(72) }).parse(q.body), me = res.locals.user.id;
    const [u] = await db.query<any>('SELECT password_hash "hash" FROM users WHERE id=:me', { me });
    if (!(await bcrypt.compare(b.current, u.hash))) throw new Error('Mot de passe actuel incorrect');
    await db.query('UPDATE users SET password_hash=:hash WHERE id=:me', { hash: await bcrypt.hash(b.next, 10), me });
    res.json({ ok: true });
  }));
  return r;
}
