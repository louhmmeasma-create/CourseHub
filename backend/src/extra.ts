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

async function getCertRules() {
  const [rules] = await db.query<any>(
    `SELECT min_lesson_pct "minLessonPct", min_avg_grade "minAvgGrade", require_instructor_validation "requireValidation"
     FROM certificate_rules WHERE id=1`
  );
  return {
    minLessonPct: Number(rules?.minLessonPct ?? 100),
    minAvgGrade: Number(rules?.minAvgGrade ?? 10),
    requireValidation: Number(rules?.requireValidation ?? 1) === 1,
  };
}

export function extra(auth: Guard) {
  const r = express.Router(), staff = auth('ADMIN', 'INSTRUCTOR');

  r.get('/events', auth(), h(async (_q, res) => res.json(await db.query(
    `SELECT id "id", title "title", TO_CHAR(event_date,'YYYY-MM-DD') "date", place "place" FROM events ORDER BY event_date`))));
  const Event = z.object({ title: z.string().trim().min(2).max(120), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), place: z.string().max(120).default('') });
  r.post('/events', auth('INSTRUCTOR'), h(async (q, res) => {
    await db.query(`INSERT INTO events(title,event_date,place) VALUES(:title,TO_DATE(:day,'YYYY-MM-DD'),:place)`, (({ date, ...e }) => ({ ...e, day: date }))(Event.parse(q.body)));
    res.json({ ok: true });
  }));
  r.put('/events/:id', auth('INSTRUCTOR'), h(async (q, res) => {
    const { date, ...e } = Event.parse(q.body);
    await db.query(`UPDATE events SET title=:title, event_date=TO_DATE(:day,'YYYY-MM-DD'), place=:place WHERE id=:id`, { ...e, day: date, id: Number(q.params.id) });
    res.json({ ok: true });
  }));
  r.delete('/events/:id', auth('INSTRUCTOR'), h(async (q, res) => { await db.query('DELETE FROM events WHERE id=:id', { id: Number(q.params.id) }); res.json({ ok: true }); }));

  r.get('/assignments', auth(), h(async (_q, res) => {
    const { id: me, role } = res.locals.user;
    const base = `SELECT a.id "id", a.title "title", a.instructions "instructions", a.kind "kind", TO_CHAR(a.due_date,'YYYY-MM-DD') "due", c.title "course"`;
    if (role === 'STUDENT') return res.json(await db.query(`${base}, s.answer "answer", s.grade "grade", s.feedback "feedback" FROM assignments a
      JOIN courses c ON c.id=a.course_id JOIN registrations g ON g.course_id=c.id AND g.student_id=:me AND g.status IN('CONFIRMED','COMPLETED')
      LEFT JOIN submissions s ON s.assignment_id=a.id AND s.student_id=:me ORDER BY a.due_date`, { me }));
    const mine = role === 'ADMIN' ? {} : { me };
    res.json(await db.query(`${base} FROM assignments a JOIN courses c ON c.id=a.course_id ${role === 'ADMIN' ? '' : 'WHERE c.instructor_id=:me'} ORDER BY a.due_date`, mine));
  }));
  r.post('/assignments', auth('INSTRUCTOR'), h(async (q, res) => {
    const b = z.object({ courseId: z.coerce.number(), title: z.string().trim().min(2).max(120), instructions: z.string().max(1000).default(''),
      kind: z.enum(['TASK', 'TEST']), due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(q.body);
    await owns(res, b.courseId);
    await db.query(`INSERT INTO assignments(course_id,title,instructions,kind,due_date) VALUES(:courseId,:title,:instructions,:kind,TO_DATE(:due,'YYYY-MM-DD'))`, b);
    const students = await db.query<any>(`SELECT student_id "s" FROM registrations WHERE course_id=:courseId AND status IN('CONFIRMED','COMPLETED')`, { courseId: b.courseId });
    for (const x of students) await bus.publish({ userId: x.s, message: `Nouveau devoir : ${b.title}` });
    res.json({ ok: true });
  }));
  r.put('/assignments/:id/submit', auth('STUDENT'), h(async (q, res) => {
    const p = { id: Number(q.params.id), me: res.locals.user.id };
    const answer = z.string().trim().min(1).max(2000).parse(q.body.answer);
    const [ok] = await db.query<any>(`SELECT 1 "x" FROM assignments a JOIN registrations g ON g.course_id=a.course_id
      WHERE a.id=:id AND g.student_id=:me AND g.status IN('CONFIRMED','COMPLETED') AND a.due_date>=TRUNC(SYSDATE)`, p);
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
  r.put('/assignments/:id/grade/:studentId', auth('INSTRUCTOR'), h(async (q, res) => {
    const id = Number(q.params.id), studentId = Number(q.params.studentId);
    const b = z.object({ grade: z.coerce.number().min(0).max(20), feedback: z.string().max(500).default('') }).parse(q.body);
    const [a] = await db.query<any>('SELECT course_id "c", title "t" FROM assignments WHERE id=:id', { id });
    await owns(res, a?.c);
    await db.query('UPDATE submissions SET grade=:grade, feedback=:feedback WHERE assignment_id=:id AND student_id=:studentId', { ...b, id, studentId });
    await bus.publish({ userId: studentId, message: `Devoir noté : ${a.t}` });
    res.json({ ok: true });
  }));

  r.put('/courses/:id', auth('INSTRUCTOR'), h(async (q, res) => {
    const id = Number(q.params.id); await owns(res, id);
    const b = z.object({ title: z.string().trim().min(3).max(120), capacity: z.coerce.number().int().positive() }).parse(q.body);
    await db.query('UPDATE courses SET title=:title, capacity=:capacity WHERE id=:id', { ...b, id }); res.json({ ok: true });
  }));
  r.delete('/courses/:id', auth('INSTRUCTOR'), h(async (q, res) => {
    const id = Number(q.params.id); await owns(res, id);
    const [n] = await db.query<any>('SELECT COUNT(*) "n" FROM registrations WHERE course_id=:id', { id });
    if (n.n) throw new Error('Impossible : ce cours a des inscriptions');
    await db.query('DELETE FROM courses WHERE id=:id', { id }); res.json({ ok: true });
  }));

  r.get('/courses/:id/lessons', staff, h(async (q, res) => {
    const id = Number(q.params.id); await owns(res, id);
    res.json(await db.query('SELECT id "id", module_name "module", title "title" FROM lessons WHERE course_id=:id ORDER BY id', { id }));
  }));
  r.post('/courses/:id/lessons', auth('INSTRUCTOR'), h(async (q, res) => {
    const id = Number(q.params.id); await owns(res, id);
    const b = z.object({ module: z.string().trim().min(2).max(100), title: z.string().trim().min(2).max(120) }).parse(q.body);
    await db.query('INSERT INTO lessons(course_id,module_name,title) VALUES(:id,:moduleName,:title)', { id, moduleName: b.module, title: b.title });
    res.json({ ok: true });
  }));
  r.delete('/courses/:id/lessons/:lessonId', auth('INSTRUCTOR'), h(async (q, res) => {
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
  r.put('/accounts/:id/role', auth('ADMIN'), h(async (q, res) => {
    const id = Number(q.params.id);
    const { role } = z.object({ role: z.enum(['ADMIN', 'INSTRUCTOR', 'STUDENT']) }).parse(q.body);
    if (id === res.locals.user.id) throw new Error('Impossible de modifier votre propre rôle');
    const [u] = await db.query<any>('SELECT role "role" FROM users WHERE id=:id', { id });
    if (!u) throw new Error('Compte introuvable');
    if (u.role === 'INSTRUCTOR' && role === 'STUDENT') {
      const [n] = await db.query<any>('SELECT COUNT(*) "n" FROM courses WHERE instructor_id=:id', { id });
      if (n.n) throw new Error('Ce formateur possède encore des cours');
    }
    await db.query('UPDATE users SET role=:role WHERE id=:id', { role, id });
    res.json({ ok: true });
  }));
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

  r.get('/instructors', auth('ADMIN'), h(async (_q, res) => res.json(await db.query(
    `SELECT u.id "id", u.name "name", u.email "email", (SELECT COUNT(*) FROM courses c WHERE c.instructor_id=u.id) "courses"
     FROM users u WHERE u.role='INSTRUCTOR' AND u.status='APPROVED' ORDER BY u.name`))));

  r.get('/students', staff, h(async (_q, res) => {
    const { id: me, role } = res.locals.user;
    if (role === 'ADMIN') {
      return res.json(await db.query(
        `SELECT u.id "id", u.name "name", u.email "email", (SELECT COUNT(*) FROM registrations g WHERE g.student_id=u.id) "courses"
         FROM users u WHERE u.role='STUDENT' AND u.status='APPROVED' ORDER BY u.name`
      ));
    }
    res.json(await db.query(
      `SELECT u.id "id", u.name "name", u.email "email", c.title "course", g.status "regStatus", g.id "regId",
              (SELECT COUNT(*) FROM registrations g2 JOIN courses c2 ON c2.id=g2.course_id WHERE g2.student_id=u.id AND c2.instructor_id=:me) "courses"
       FROM users u
       JOIN registrations g ON g.student_id=u.id
       JOIN courses c ON c.id=g.course_id
       WHERE u.role='STUDENT' AND u.status='APPROVED' AND c.instructor_id=:me AND g.status IN('PENDING','CONFIRMED','COMPLETED')
       ORDER BY u.name, c.title`,
      { me }
    ));
  }));

  // Certificats & règles de délivrance
  r.get('/certificates/rules', auth(), h(async (_q, res) => res.json(await getCertRules())));
  r.put('/certificates/rules', auth('ADMIN'), h(async (q, res) => {
    const b = z.object({
      minLessonPct: z.coerce.number().int().min(0).max(100),
      minAvgGrade: z.coerce.number().min(0).max(20),
      requireValidation: z.boolean(),
    }).parse(q.body);
    await db.query(
      `UPDATE certificate_rules SET min_lesson_pct=:minLessonPct, min_avg_grade=:minAvgGrade, require_instructor_validation=:req WHERE id=1`,
      { minLessonPct: b.minLessonPct, minAvgGrade: b.minAvgGrade, req: b.requireValidation ? 1 : 0 }
    );
    res.json({ ok: true });
  }));

  r.get('/certificates', auth(), h(async (_q, res) => {
    const { id: me, role } = res.locals.user;
    const rules = await getCertRules();
    const where = role === 'STUDENT'
      ? "WHERE r.student_id=:me AND r.status IN('CONFIRMED','COMPLETED')"
      : role === 'INSTRUCTOR'
        ? "WHERE c.instructor_id=:me AND r.status IN('CONFIRMED','COMPLETED')"
        : "WHERE r.status IN('CONFIRMED','COMPLETED')";
    const binds = role === 'ADMIN' ? {} : { me };
    const rows = await db.query<any>(
      `SELECT r.id "regId", r.status "regStatus",
              u.id "studentId", u.name "student", u.email "studentEmail",
              c.id "courseId", c.title "course",
              inst.id "instructorId", inst.name "instructor",
              (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id) "lessonTotal",
              (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.registration_id=r.id) "lessonDone",
              (SELECT COUNT(*) FROM assignments a WHERE a.course_id=c.id) "totalAssignments",
              (SELECT COUNT(s.grade) FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE a.course_id=c.id AND s.student_id=u.id) "gradedCount",
              (SELECT ROUND(AVG(s.grade), 2) FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE a.course_id=c.id AND s.student_id=u.id AND s.grade IS NOT NULL) "avgGrade",
              cert.id "certId", cert.cert_number "certNumber", TO_CHAR(cert.issued_at,'DD/MM/YYYY') "issuedAt", cert.status "certStatus"
       FROM registrations r
       JOIN courses c ON c.id=r.course_id
       JOIN users u ON u.id=r.student_id
       JOIN users inst ON inst.id=c.instructor_id
       LEFT JOIN certificates cert ON cert.registration_id=r.id
       ${where}
       ORDER BY r.id DESC`,
      binds
    );

    const asked = new Set((await db.query<any>('SELECT registration_id "id" FROM certificate_requests').catch(() => [])).map((x: any) => x.id));

    res.json(rows.map(row => {
      const lessonPct = row.lessonTotal > 0
        ? Math.round((100 * row.lessonDone) / row.lessonTotal)
        : (row.regStatus === 'COMPLETED' ? 100 : 0);
      const meetsLessons = row.lessonTotal > 0 ? lessonPct >= rules.minLessonPct : row.regStatus === 'COMPLETED';
      const meetsGrades = row.totalAssignments === 0 || (row.gradedCount > 0 && Number(row.avgGrade) >= rules.minAvgGrade);
      const eligible = meetsLessons && meetsGrades;
      return {
        ...row,
        lessonPct,
        eligible,
        requested: asked.has(row.regId),
      };
    }));
  }));

  r.post('/certificates/:regId/request', auth('STUDENT'), h(async (q, res) => {
    const regId = Number(q.params.regId);
    const [g] = await db.query<any>(`SELECT c.instructor_id "i", c.title "course" FROM registrations r JOIN courses c ON c.id=r.course_id
      WHERE r.id=:regId AND r.student_id=:me AND r.status='COMPLETED'`, { regId, me: res.locals.user.id });
    if (!g) throw new Error('Terminez toutes les leçons avant de demander le certificat');
    const [old] = await db.query<any>('SELECT 1 "x" FROM certificate_requests WHERE registration_id=:regId', { regId });
    if (!old) {
      await db.query('INSERT INTO certificate_requests(registration_id) VALUES(:regId)', { regId });
      await bus.publish({ userId: g.i, message: `${res.locals.user.name} demande son certificat (${g.course})` });
    }
    res.json({ ok: true });
  }));

  r.post('/certificates/:regId/validate', auth('INSTRUCTOR'), h(async (q, res) => {
    const regId = Number(q.params.regId);
    const { id: me } = res.locals.user;
    const [rRow] = await db.query<any>(
      `SELECT r.id "regId", r.student_id "studentId", r.course_id "courseId", r.status "regStatus", c.title "course",
              (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id) "lessonTotal",
              (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.registration_id=r.id) "lessonDone",
              (SELECT COUNT(*) FROM assignments a WHERE a.course_id=c.id) "totalAssignments",
              (SELECT COUNT(s.grade) FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE a.course_id=c.id AND s.student_id=r.student_id) "gradedCount",
              (SELECT ROUND(AVG(s.grade), 2) FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE a.course_id=c.id AND s.student_id=r.student_id AND s.grade IS NOT NULL) "avgGrade"
       FROM registrations r JOIN courses c ON c.id=r.course_id WHERE r.id=:regId`,
      { regId }
    );
    if (!rRow) throw new Error('Inscription introuvable');
    await owns(res, rRow.courseId);
    const [old] = await db.query<any>('SELECT status "status" FROM certificates WHERE registration_id=:regId', { regId });
    if (old?.status === 'REVOKED') throw new Error('Certificat révoqué par l’administrateur');
    if (!['CONFIRMED', 'COMPLETED'].includes(rRow.regStatus)) throw new Error('Inscription non active');

    const rules = await getCertRules();
    const lessonPct = rRow.lessonTotal > 0
      ? Math.round((100 * rRow.lessonDone) / rRow.lessonTotal)
      : (rRow.regStatus === 'COMPLETED' ? 100 : 0);
    const meetsLessons = rRow.lessonTotal > 0 ? lessonPct >= rules.minLessonPct : rRow.regStatus === 'COMPLETED';
    const meetsGrades = rRow.totalAssignments === 0 || (rRow.gradedCount > 0 && Number(rRow.avgGrade) >= rules.minAvgGrade);
    if (!meetsLessons || !meetsGrades) throw new Error('Conditions de réussite non satisfaites');

    const certNumber = `AZL-${String(regId).padStart(6, '0')}`;
    await db.tx(async c => {
      await c.execute(
        `MERGE INTO certificates cert USING dual ON (cert.registration_id=:regId)
         WHEN MATCHED THEN UPDATE SET status='ISSUED', issued_by=:me, issued_at=SYSDATE
         WHEN NOT MATCHED THEN INSERT(registration_id,cert_number,issued_by,status) VALUES(:regId,:certNumber,:me,'ISSUED')`,
        { regId, certNumber, me }
      );
      if (rRow.regStatus === 'CONFIRMED') {
        await c.execute(`UPDATE registrations SET status='COMPLETED' WHERE id=:regId`, { regId });
      }
    });
    await bus.publish({ userId: rRow.studentId, message: `Certificat validé et disponible : ${rRow.course}` });
    res.json({ ok: true });
  }));

  r.put('/certificates/:id/status', auth('ADMIN'), h(async (q, res) => {
    const id = Number(q.params.id);
    const { status } = z.object({ status: z.enum(['ISSUED', 'REVOKED']) }).parse(q.body);
    await db.query('UPDATE certificates SET status=:status WHERE id=:id', { status, id });
    res.json({ ok: true });
  }));

  // Profil de l'étudiant (établissement, niveau, présentation)
  const fields = `u.school "school", u.study_level "studyLevel", u.bio "bio"`;
  r.get('/me/profile', auth('STUDENT'), h(async (_q, res) => {
    const [p] = await db.query(`SELECT ${fields} FROM users u WHERE u.id=:me`, { me: res.locals.user.id });
    res.json(p ?? {});
  }));
  r.put('/me/profile', auth('STUDENT'), h(async (q, res) => {
    const b = z.object({ school: z.string().trim().max(120), studyLevel: z.string().trim().max(60), bio: z.string().trim().max(500) }).parse(q.body);
    await db.query('UPDATE users SET school=:school, study_level=:studyLevel, bio=:bio WHERE id=:me', { ...b, me: res.locals.user.id });
    res.json({ ok: true });
  }));
  // Lisible seulement par le formateur du cours demandé
  r.get('/registrations/:id/profile', auth('INSTRUCTOR'), h(async (q, res) => {
    const [p] = await db.query(`SELECT ${fields} FROM registrations g JOIN users u ON u.id=g.student_id JOIN courses c ON c.id=g.course_id
      WHERE g.id=:id AND c.instructor_id=:me`, { id: Number(q.params.id), me: res.locals.user.id });
    if (!p) return res.status(403).json({ error: 'Accès refusé' });
    res.json(p);
  }));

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
