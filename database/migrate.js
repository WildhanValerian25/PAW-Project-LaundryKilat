// Menjalankan semua file .sql di database/migrations secara berurutan.
// Pemakaian: npm run db:migrate
// Semua file memakai IF NOT EXISTS, jadi aman dijalankan berkali-kali.
require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const folder = path.join(__dirname, 'migrations');

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'laundry_db',
  password: process.env.DB_PASSWORD || 'password_kamu',
  port: process.env.DB_PORT || 5432,
});

const jalankan = async () => {
  const files = fs.readdirSync(folder).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(folder, file), 'utf8');
    await pool.query(sql);
    console.log(`✔ ${file}`);
  }
  console.log('Migrasi selesai.');
};

jalankan()
  .catch((err) => {
    console.error('Migrasi gagal:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
