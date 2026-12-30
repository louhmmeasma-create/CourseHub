import { Database } from './config/database.js';
import { EventBus } from './patterns/behavioural.js';
import { MailAdapter } from './patterns/structural.js';

export const db = Database.get();
export const bus = new EventBus();
const mail = new MailAdapter();
bus.subscribe(async e => { await db.query('INSERT INTO notifications(user_id,message) VALUES(:userId,:message)', { ...e }); });
bus.subscribe(async e => {
  const [u] = await db.query('SELECT email "email" FROM users WHERE id=:id', { id: e.userId });
  if (u) mail.send(u.email, e.message);
});

// FACADE : inscription en un seul appel (validation, place, création, notification)
export class RegistrationFacade {
  async register(studentId: number, courseId: number) {
    await db.tx(async c => {
      const course = (await c.execute<any>('SELECT status "status", capacity "capacity" FROM courses WHERE id=:courseId FOR UPDATE', { courseId })).rows?.[0];
      if (course?.status !== 'PUBLISHED') throw new Error('Cours non disponible');
      const n = (await c.execute<any>(`SELECT COUNT(*) "n" FROM registrations WHERE course_id=:courseId AND status IN('PENDING','CONFIRMED','COMPLETED')`, { courseId })).rows![0].n;
      if (n >= course.capacity) throw new Error('Cours complet');
      // UNIQUE(student_id,course_id) bloque les doublons
      await c.execute('INSERT INTO registrations(student_id,course_id) VALUES(:studentId,:courseId)', { studentId, courseId });
    });
    await bus.publish({ userId: studentId, message: 'Inscription envoyée' });
  }
}
