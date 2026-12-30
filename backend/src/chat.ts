import express, { Request, Response, NextFunction, RequestHandler } from 'express';
import { z } from 'zod';
import { db } from './facade.js';

type Guard = (...roles: string[]) => RequestHandler;
const h = (f: (q: Request, r: Response) => Promise<unknown>) => (q: Request, r: Response, n: NextFunction) => f(q, r).catch(n);

// Un etudiant parle a ses formateurs, un formateur a ses etudiants
const contacts = (me: number, role: string) => db.query<any>(
  `SELECT u.id "id", u.name "name",
     (SELECT COUNT(*) FROM messages m WHERE m.sender_id=u.id AND m.receiver_id=:me AND m.is_read=0) "unread"
   FROM users u WHERE u.id IN (SELECT ${role === 'STUDENT' ? 'c.instructor_id' : 'g.student_id'} FROM registrations g JOIN courses c ON c.id=g.course_id
     WHERE ${role === 'STUDENT' ? 'g.student_id' : 'c.instructor_id'}=:me AND g.status IN('CONFIRMED','COMPLETED')) ORDER BY u.name`, { me });

export function chat(auth: Guard) {
  const r = express.Router(), member = auth('STUDENT', 'INSTRUCTOR');
  const peer = async (res: Response, raw: string) => {
    const { id: me, role } = res.locals.user, other = Number(raw);
    if (!(await contacts(me, role)).some((c: any) => c.id === other)) throw new Error('Accès refusé');
    return { me: me as number, other };
  };
  r.get('/chat/contacts', member, h(async (_q, res) => res.json(await contacts(res.locals.user.id, res.locals.user.role))));
  r.get('/chat/:userId', member, h(async (q, res) => {
    const p = await peer(res, q.params.userId);
    await db.query('UPDATE messages SET is_read=1 WHERE sender_id=:other AND receiver_id=:me AND is_read=0', p);
    res.json(await db.query(`SELECT id "id", sender_id "from", body "body", TO_CHAR(created_at,'DD/MM HH24:MI') "at" FROM messages
      WHERE (sender_id=:me AND receiver_id=:other) OR (sender_id=:other AND receiver_id=:me) ORDER BY id`, p));
  }));
  r.post('/chat/:userId', member, h(async (q, res) => {
    const p = await peer(res, q.params.userId);
    const body = z.string().trim().min(1).max(1000).parse(q.body.body);
    const [n] = await db.query<any>('SELECT COUNT(*) "n" FROM messages WHERE sender_id=:me AND receiver_id=:other AND is_read=0', p);
    await db.query('INSERT INTO messages(sender_id,receiver_id,body) VALUES(:me,:other,:body)', { ...p, body });
    if (!n.n) await db.query('INSERT INTO notifications(user_id,message) VALUES(:other,:message)', { other: p.other, message: `Nouveau message de ${res.locals.user.name}`.slice(0, 300) });
    res.json({ ok: true });
  }));
  return r;
}
