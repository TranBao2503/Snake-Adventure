import mysql from 'mysql2/promise';
import { readFile } from 'node:fs/promises';
import { loadBackendEnvironment } from '../src/config/load-env.js';
import { readMysqlConfig } from '../src/repositories/mysql.js';

loadBackendEnvironment();
const { database, connectionLimit, ...options } = readMysqlConfig();
if (!/^[A-Za-z0-9_]{1,64}$/.test(database)) throw new Error('DB_NAME must contain 1 to 64 ASCII letters, digits or underscores.');
const connection = await mysql.createConnection(options);
try {
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci`);
  await connection.query(`USE \`${database}\``);
  const schema = await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8');
  for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) {
    await connection.query(statement);
  }
  console.log(`MySQL schema is ready: ${database}. Existing accounts and scores were kept.`);
} finally {
  await connection.end();
}
