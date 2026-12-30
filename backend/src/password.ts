import { Router } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { db } from './facade.js';

export const password = Router();
const sha = (t: string) => createHash('sha256').update(t).digest('hex');

password.post('/forgot', async (req, res) => {
  try {
    const { email } = z.object({ email: z.string().trim().email() }).parse(req.body);
    const { MAIL_USER, MAIL_APP_PASSWORD, APP_URL = 'http://localhost:5173' } = process.env;
    if (!MAIL_USER || !MAIL_APP_PASSWORD) return res.status(503).json({ error: 'Envoi d’e-mail non configuré' });
    const token = randomBytes(32).toString('hex');
    const [u] = await db.query('SELECT id "id" FROM users WHERE email=:email', { email });
    if (u) {
      await db.query('UPDATE users SET reset_hash=:hash, reset_expires=SYSDATE+30/1440 WHERE id=:id', { hash: sha(token), id: u.id });
      nodemailer.createTransport({ service: 'gmail', auth: { user: MAIL_USER, pass: MAIL_APP_PASSWORD } })
        .sendMail({ from: `Azule <${MAIL_USER}>`, to: email, subject: 'Azule : nouveau mot de passe', text: `Lien valable 30 minutes : ${APP_URL}/reset?token=${token}` })
        .catch(e => console.error('E-mail non envoyé :', e.message));
    }
    res.json({ message: 'Si ce compte existe, un e-mail vient d’être envoyé.' });
  } catch (e) { console.error(e); res.status(400).json({ error: 'Demande impossible' }); }
});

password.post('/reset', async (req, res) => {
  try {
    const b = z.object({ token: z.string().length(64), password: z.string().min(8).max(72) }).parse(req.body);
    const hash = await bcrypt.hash(b.password, 10);
    const count = await db.tx(async c => (await c.execute(
      'UPDATE users SET password_hash=:hash, reset_hash=NULL, reset_expires=NULL WHERE reset_hash=:token AND reset_expires>SYSDATE',
      { hash, token: sha(b.token) })).rowsAffected);
    if (!count) return res.status(400).json({ error: 'Lien invalide ou expiré' });
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(400).json({ error: 'Réinitialisation impossible' }); }
});
