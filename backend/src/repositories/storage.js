import { createMemoryRepositories } from './memory.js';
import { createMysqlPool, createMysqlRepositories, pingMysql } from './mysql.js';

const requiredColumns = {
  users: 'id, username, password_hash, created_at',
  sessions: 'token_hash, user_id, created_at, expires_at',
  score_runs: 'id, user_id, run_id, mode, rules_version, active_duration_ms, end_reason, food_eaten, score, food_score, time_score, fingerprint, created_at',
  run_level_results: 'run_pk, level_index, level_id, active_duration_ms, prey_caught, food_score, time_score, score',
  personal_records: 'user_id, mode, score, run_id, achieved_at',
};

export async function openStorage(env = process.env) {
  const name = env.STORAGE_DRIVER ?? 'mysql';
  if (name === 'memory') {
    return { repositories: createMemoryRepositories(), storage: { name, check: async () => false }, close: async () => {} };
  }
  if (name !== 'mysql') throw new Error('STORAGE_DRIVER must be mysql or memory.');

  const pool = createMysqlPool(env);
  try {
    if (!(await pingMysql(pool))) throw new Error('Unable to connect to MySQL. Check DB_HOST, DB_PORT, DB_USER, DB_PASSWORD and DB_NAME.');
    // Fail before accepting accounts or scores if the configured schema is missing.
    for (const [table, columns] of Object.entries(requiredColumns)) {
      await pool.query(`SELECT ${columns} FROM ${table} LIMIT 0`);
    }
    return { repositories: createMysqlRepositories(pool), storage: { name, check: () => pingMysql(pool) }, close: () => pool.end() };
  } catch (error) {
    await pool.end().catch(() => {});
    if (['ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR'].includes(error.code)) {
      throw new Error('The MySQL schema is missing or incompatible. Run pnpm db:init from backend; see README.md.', { cause: error });
    }
    throw error;
  }
}
