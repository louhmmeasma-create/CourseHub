import bcrypt from 'bcryptjs';
import { Database } from './config/database.js';
const hash = await bcrypt.hash('Demo1234!', 10);
await Database.get().query(`UPDATE users SET password_hash=:hash WHERE email LIKE '%@coursehub.test'`, { hash });
console.log('Mots de passe de démo : Demo1234!'); process.exit(0);
