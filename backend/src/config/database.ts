import 'dotenv/config';
import oracledb from 'oracledb';
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

// SINGLETON : un seul pool Oracle partagé
export class Database {
  private static instance: Database;
  private pool?: Promise<oracledb.Pool>;
  private constructor() {}
  static get() { return (this.instance ??= new Database()); }

  async tx<T>(work: (c: oracledb.Connection) => Promise<T>): Promise<T> {
    this.pool ??= oracledb.createPool({ user: process.env.DB_USER, password: process.env.DB_PASSWORD, connectString: process.env.DB_CONNECT });
    const c = await (await this.pool).getConnection();
    try { const r = await work(c); await c.commit(); return r; }
    catch (e) { await c.rollback(); throw e; }
    finally { await c.close(); }
  }
  query<T = any>(sql: string, binds: oracledb.BindParameters = {}) {
    return this.tx(async c => ((await c.execute<T>(sql, binds)).rows ?? []) as T[]);
  }
}
