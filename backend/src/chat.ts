import express, { Request, Response, NextFunction, RequestHandler } from 'express';
import oracledb from 'oracledb';
import { z } from 'zod';
import { db } from './facade.js';

type Guard = (...roles: string[]) => RequestHandler;
const h = (f: (q: Request, r: Response) => Promise<unknown>) => (q: Request, r: Response, n: NextFunction) => f(q, r).catch(n);

// Un etudiant parle a ses formateurs, un formateur a ses etudiants
const contacts = (me: number, role: string) => db.query<any>(
  `SELECT u.id "id", u.name "name", l.body "last", l.sender_id "lastFrom", TO_CHAR(l.created_at,'HH24:MI') "time",
     (SELECT COUNT(*) FROM messages m WHERE m.sender_id=u.id AND m.receiver_id=:me AND m.is_read=0) "unread"
   FROM users u
   LEFT JOIN (SELECT CASE WHEN sender_id=:me THEN receiver_id ELSE sender_id END peer_id, MAX(id) last_id FROM messages
     WHERE sender_id=:me OR receiver_id=:me GROUP BY CASE WHEN sender_id=:me THEN receiver_id ELSE sender_id END) x ON x.peer_id=u.id
   LEFT JOIN messages l ON l.id=x.last_id
   WHERE u.id IN (SELECT ${role === 'STUDENT' ? 'c.instructor_id' : 'g.student_id'} FROM registrations g JOIN courses c ON c.id=g.course_id
     WHERE ${role === 'STUDENT' ? 'g.student_id' : 'c.instructor_id'}=:me AND g.status IN('CONFIRMED','COMPLETED'))
   ORDER BY x.last_id DESC NULLS LAST, u.name`, { me });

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
    res.json(await db.query(`SELECT id "id", sender_id "from", body "body", is_read "read", TO_CHAR(created_at,'DD/MM/YYYY') "day", TO_CHAR(created_at,'HH24:MI') "time", f.filename "file" FROM messages LEFT JOIN message_files f ON f.message_id=id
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
  // Fichiers joints (5 Mo maximum), visibles seulement par les deux personnes
  r.post('/chat/:userId/file', member, express.raw({ type: 'application/octet-stream', limit: '5mb' }), h(async (q, res) => {
    const p = await peer(res, q.params.userId);
    const name = String(q.query.name ?? '').replace(/[^\p{L}\p{N} ._()-]/gu, '_').slice(-150);
    if (!/\.(pdf|png|jpe?g|gif|webp|docx?|pptx?|xlsx?|txt|zip)$/i.test(name)) throw new Error('Type de fichier non autorisé');
    if (!Buffer.isBuffer(q.body) || !q.body.length) throw new Error('Fichier vide');
    await db.tx(async c => {
      const m = await c.execute<any>('INSERT INTO messages(sender_id,receiver_id,body) VALUES(:me,:other,:name) RETURNING id INTO :newId',
        { ...p, name, newId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER } });
      await c.execute('INSERT INTO message_files(message_id,filename,data) VALUES(:id,:name,:data)', { id: (m.outBinds as any).newId[0], name, data: q.body });
    });
    await db.query('INSERT INTO notifications(user_id,message) VALUES(:other,:message)', { other: p.other, message: `Nouveau fichier de ${res.locals.user.name}`.slice(0, 300) });
    res.json({ ok: true });
  }));
  r.get('/chat/file/:messageId', member, h(async (q, res) => {
    const file = await db.tx(async c => (await c.execute<any>(`SELECT f.filename "name", f.data "data" FROM message_files f JOIN messages m ON m.id=f.message_id
      WHERE m.id=:id AND (m.sender_id=:me OR m.receiver_id=:me)`, { id: Number(q.params.messageId), me: res.locals.user.id },
      { fetchInfo: { data: { type: oracledb.BUFFER } } })).rows?.[0]);
    if (!file) return res.status(404).json({ error: 'Aucun fichier' });
    res.attachment(file.name).type('application/octet-stream').send(file.data);
  }));
  return r;
}
