import express, { Request, Response, NextFunction, RequestHandler } from 'express';
import oracledb from 'oracledb';
import { db } from './facade.js';

type Guard = (...roles: string[]) => RequestHandler;
const h = (f: (q: Request, r: Response) => Promise<unknown>) => (q: Request, r: Response, n: NextFunction) => f(q, r).catch(n);

// Devoirs rendus en PDF (5 Mo maximum)
export function files(auth: Guard) {
  const r = express.Router();
  r.put('/assignments/:id/file', auth('STUDENT'), express.raw({ type: 'application/pdf', limit: '5mb' }), h(async (q, res) => {
    const p = { id: Number(q.params.id), me: res.locals.user.id };
    if (!Buffer.isBuffer(q.body) || q.body.subarray(0, 5).toString() !== '%PDF-') throw new Error('Fichier PDF invalide');
    const name = (String(q.query.name ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '_').slice(-150)) || 'devoir.pdf';
    await db.tx(async c => {
      const ok = await c.execute(`SELECT 1 FROM assignments a JOIN registrations g ON g.course_id=a.course_id
        LEFT JOIN submissions s ON s.assignment_id=a.id AND s.student_id=g.student_id
        WHERE a.id=:id AND g.student_id=:me AND g.status IN('CONFIRMED','COMPLETED') AND a.due_date>=TRUNC(SYSDATE) AND s.grade IS NULL`, p);
      if (!ok.rows?.length) throw new Error('Rendu impossible (date limite, inscription ou devoir déjà noté)');
      await c.execute(`MERGE INTO submissions s USING dual ON (s.assignment_id=:id AND s.student_id=:me)
        WHEN NOT MATCHED THEN INSERT(assignment_id,student_id,answer) VALUES(:id,:me,'Fichier PDF joint')`, p);
      await c.execute('DELETE FROM submission_files WHERE assignment_id=:id AND student_id=:me', p);
      await c.execute('INSERT INTO submission_files(assignment_id,student_id,filename,data) VALUES(:id,:me,:name,:data)', { ...p, name, data: q.body });
    });
    res.json({ ok: true });
  }));

  // L'étudiant lit son fichier ; le formateur du cours et l'admin lisent ceux des étudiants
  r.get('/assignments/:id/file/:studentId', auth(), h(async (q, res) => {
    const { id: me, role } = res.locals.user;
    const id = Number(q.params.id), student = Number(q.params.studentId);
    const [a] = await db.query<any>('SELECT c.instructor_id "i" FROM assignments a JOIN courses c ON c.id=a.course_id WHERE a.id=:id', { id });
    if (!a || !(role === 'ADMIN' || (role === 'INSTRUCTOR' && a.i === me) || (role === 'STUDENT' && student === me))) return res.status(403).json({ error: 'Accès refusé' });
    const file = await db.tx(async c => (await c.execute<any>('SELECT filename "name", data "data" FROM submission_files WHERE assignment_id=:id AND student_id=:student',
      { id, student }, { fetchInfo: { data: { type: oracledb.BUFFER } } })).rows?.[0]);
    if (!file) return res.status(404).json({ error: 'Aucun fichier' });
    res.attachment(file.name).type('application/pdf').send(file.data);
  }));

  // Supports de cours : déposés par le formateur, lus par les inscrits
  const access = async (lessonId: number, user: { id: number; role: string }) => {
    const [l] = await db.query<any>(`SELECT c.instructor_id "i",
      (SELECT COUNT(*) FROM registrations g WHERE g.course_id=c.id AND g.student_id=:me AND g.status IN('CONFIRMED','COMPLETED')) "n"
      FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.id=:lessonId`, { lessonId, me: user.id });
    return { owner: !!l && user.role === 'INSTRUCTOR' && l.i === user.id, read: !!l && (user.role === 'ADMIN' || l.i === user.id || l.n > 0) };
  };
  r.put('/lessons/:id/file', auth('INSTRUCTOR'), express.raw({ type: 'application/pdf', limit: '5mb' }), h(async (q, res) => {
    const id = Number(q.params.id);
    if (!(await access(id, res.locals.user)).owner) return res.status(403).json({ error: 'Accès refusé' });
    if (!Buffer.isBuffer(q.body) || q.body.subarray(0, 5).toString() !== '%PDF-') throw new Error('Fichier PDF invalide');
    const name = (String(q.query.name ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '_').slice(-150)) || 'support.pdf';
    await db.tx(async c => {
      await c.execute('DELETE FROM lesson_files WHERE lesson_id=:id', { id });
      await c.execute('INSERT INTO lesson_files(lesson_id,filename,data) VALUES(:id,:name,:data)', { id, name, data: q.body });
    });
    res.json({ ok: true });
  }));
  r.get('/lessons/:id/file', auth(), h(async (q, res) => {
    const id = Number(q.params.id);
    if (!(await access(id, res.locals.user)).read) return res.status(403).json({ error: 'Accès refusé' });
    const file = await db.tx(async c => (await c.execute<any>('SELECT filename "name", data "data" FROM lesson_files WHERE lesson_id=:id',
      { id }, { fetchInfo: { data: { type: oracledb.BUFFER } } })).rows?.[0]);
    if (!file) return res.status(404).json({ error: 'Aucun fichier' });
    res.attachment(file.name).type('application/pdf').send(file.data);
  }));
  // Photo de profil de l'étudiant, visible par le formateur du cours demandé
  r.get('/me/photo', auth(), h(async (_q, res) => {
    const row = await db.tx(async c => (await c.execute<any>('SELECT photo "photo" FROM users WHERE id=:me', { me: res.locals.user.id },
      { fetchInfo: { photo: { type: oracledb.STRING } } })).rows?.[0]);
    res.json({ photo: row?.photo ?? '' });
  }));
  r.put('/me/photo', auth(), h(async (q, res) => {
    const photo = String(q.body?.photo ?? '');
    if (photo.length > 90000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo)) throw new Error('Image invalide');
    await db.query('UPDATE users SET photo=:photo WHERE id=:me', { photo, me: res.locals.user.id });
    res.json({ ok: true });
  }));
  r.get('/registrations/:id/photo', auth('INSTRUCTOR'), h(async (q, res) => {
    const row = await db.tx(async c => (await c.execute<any>(`SELECT u.photo "photo" FROM registrations g JOIN users u ON u.id=g.student_id
      JOIN courses c ON c.id=g.course_id WHERE g.id=:id AND c.instructor_id=:me`, { id: Number(q.params.id), me: res.locals.user.id },
      { fetchInfo: { photo: { type: oracledb.STRING } } })).rows?.[0]);
    if (!row) return res.status(403).json({ error: 'Accès refusé' });
    res.json({ photo: row.photo });
  }));
  // Sujet PDF d'un devoir : déposé par le formateur, lu par les inscrits
  const subject = async (id: number, user: { id: number; role: string }) => {
    const [a] = await db.query<any>(`SELECT c.instructor_id "i",
      (SELECT COUNT(*) FROM registrations g WHERE g.course_id=c.id AND g.student_id=:me AND g.status IN('CONFIRMED','COMPLETED')) "n"
      FROM assignments a JOIN courses c ON c.id=a.course_id WHERE a.id=:id`, { id, me: user.id });
    return { owner: !!a && user.role === 'INSTRUCTOR' && a.i === user.id, read: !!a && (user.role === 'ADMIN' || a.i === user.id || a.n > 0) };
  };
  r.put('/assignments/:id/subject', auth('INSTRUCTOR'), express.raw({ type: 'application/pdf', limit: '5mb' }), h(async (q, res) => {
    const id = Number(q.params.id);
    if (!(await subject(id, res.locals.user)).owner) return res.status(403).json({ error: 'Accès refusé' });
    if (!Buffer.isBuffer(q.body) || q.body.subarray(0, 5).toString() !== '%PDF-') throw new Error('Fichier PDF invalide');
    const name = (String(q.query.name ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '_').slice(-150)) || 'sujet.pdf';
    await db.tx(async c => {
      await c.execute('DELETE FROM assignment_files WHERE assignment_id=:id', { id });
      await c.execute('INSERT INTO assignment_files(assignment_id,filename,data) VALUES(:id,:name,:data)', { id, name, data: q.body });
    });
    res.json({ ok: true });
  }));
  r.get('/assignments/:id/subject', auth(), h(async (q, res) => {
    const id = Number(q.params.id);
    if (!(await subject(id, res.locals.user)).read) return res.status(403).json({ error: 'Accès refusé' });
    const file = await db.tx(async c => (await c.execute<any>('SELECT filename "name", data "data" FROM assignment_files WHERE assignment_id=:id',
      { id }, { fetchInfo: { data: { type: oracledb.BUFFER } } })).rows?.[0]);
    if (!file) return res.status(404).json({ error: 'Aucun fichier' });
    res.attachment(file.name).type('application/pdf').send(file.data);
  }));
  return r;
}
