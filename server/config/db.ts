import mysql, { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export type SqlParam = string | number | null | boolean;

export interface ExecuteResult {
  insertId: number;
  affectedRows: number;
}

class DatabaseManager {
  private mysqlPool: Pool | null = null;
  private sqliteDb: DatabaseSync | null = null;
  public engine: 'mysql' | 'sqlite' = 'sqlite';
  private initialized = false;

  private initSqlite(): void {
    if (this.sqliteDb) return;
    const dbDir = path.resolve(process.cwd(), 'database');
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    const dbPath = path.join(dbDir, 'college_timetable.db');
    this.sqliteDb = new DatabaseSync(dbPath);
    this.sqliteDb.exec('PRAGMA foreign_keys = ON;');
    this.sqliteDb.exec('PRAGMA journal_mode = WAL;');
    this.engine = 'sqlite';
  }

  public async connect(): Promise<void> {
    if (this.initialized) return;

    const mysqlHost = process.env.MYSQL_HOST?.trim();
    const mysqlDb = process.env.MYSQL_DATABASE?.trim();
    const hasMysql = Boolean(
      mysqlHost &&
        mysqlDb &&
        !mysqlHost.startsWith('MY_') &&
        !mysqlDb.startsWith('MY_')
    );

    if (hasMysql) {
      try {
        const pool = mysql.createPool({
          host: mysqlHost,
          port: Number(process.env.MYSQL_PORT || 3306),
          user: process.env.MYSQL_USER || 'root',
          password: process.env.MYSQL_PASSWORD || '',
          database: mysqlDb,
          ssl: process.env.MYSQL_SSL === 'true' ? {} : undefined,
          waitForConnections: true,
          connectionLimit: 10,
          queueLimit: 0,
          connectTimeout: 4000,
        });
        await pool.query('SELECT 1');
        this.mysqlPool = pool;
        this.engine = 'mysql';
        this.initialized = true;
        console.log(`Connected to MySQL database (${mysqlDb} at ${mysqlHost}).`);
        return;
      } catch (err) {
        if (process.env.MYSQL_REQUIRED === 'true') {
          throw err;
        }
        console.warn(
          `MySQL connection failed (${err instanceof Error ? err.message : 'unknown error'}). Falling back to built-in SQLite database.`
        );
      }
    }

    this.initSqlite();
    this.initialized = true;
  }

  private ensureReady(): void {
    if (!this.initialized) {
      this.initSqlite();
      this.initialized = true;
    }
  }

  private normalizeParams(params: SqlParam[]): (string | number | null)[] {
    return params.map((p) => {
      if (typeof p === 'boolean') return p ? 1 : 0;
      return p;
    });
  }

  public async query<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    this.ensureReady();
    const cleanParams = this.normalizeParams(params);
    if (this.engine === 'mysql' && this.mysqlPool) {
      const [rows] = await this.mysqlPool.query<RowDataPacket[]>(sql, cleanParams);
      return rows as unknown as T[];
    }
    if (!this.sqliteDb) throw new Error('SQLite database not initialized');
    const stmt = this.sqliteDb.prepare(sql);
    return stmt.all(...cleanParams) as unknown as T[];
  }

  public async queryOne<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  public async execute(sql: string, params: SqlParam[] = []): Promise<ExecuteResult> {
    this.ensureReady();
    const cleanParams = this.normalizeParams(params);
    if (this.engine === 'mysql' && this.mysqlPool) {
      const [result] = await this.mysqlPool.execute<ResultSetHeader>(sql, cleanParams);
      return {
        insertId: Number(result.insertId || 0),
        affectedRows: Number(result.affectedRows || 0),
      };
    }
    if (!this.sqliteDb) throw new Error('SQLite database not initialized');
    const stmt = this.sqliteDb.prepare(sql);
    const info = stmt.run(...cleanParams);
    return {
      insertId: Number(info.lastInsertRowid || 0),
      affectedRows: Number(info.changes || 0),
    };
  }

  public async execRaw(sql: string): Promise<void> {
    this.ensureReady();
    if (this.engine === 'mysql' && this.mysqlPool) {
      await this.mysqlPool.query(sql);
      return;
    }
    if (!this.sqliteDb) throw new Error('SQLite database not initialized');
    this.sqliteDb.exec(sql);
  }
}

export const db = new DatabaseManager();
export default db;
