import pg from 'pg';
const { Pool } = pg;

// DATABASE_URL format example:
// postgres://USER:PASSWORD@HOST:PORT/DB_NAME
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: parseInt(process.env.DB_POOL_SIZE || '10', 10)
});

async function mapRowToJob(row) {
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    outputUrl: row.output_url,
    callbackUrl: row.callback_url,
    payload: row.payload
  };
}

export async function createJob({ id, status, createdAt, updatedAt, payload }) {
  const client = await pool.connect();
  try {
    const res = await client.query(
      `INSERT INTO render_jobs (id, status, created_at, updated_at, payload)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [id, status, createdAt, updatedAt, payload]
    );
    return await mapRowToJob(res.rows[0]);
  } finally {
    client.release();
  }
}

export async function getJob(id) {
  const client = await pool.connect();
  try {
    const res = await client.query(
      'SELECT * FROM render_jobs WHERE id = $1',
      [id]
    );
    return await mapRowToJob(res.rows[0]);
  } finally {
    client.release();
  }
}

export async function markJobRunning(id) {
  const client = await pool.connect();
  const now = new Date().toISOString();
  try {
    const res = await client.query(
      `UPDATE render_jobs
       SET status = 'RUNNING', updated_at = $2
       WHERE id = $1
       RETURNING *`,
      [id, now]
    );
    return await mapRowToJob(res.rows[0]);
  } finally {
    client.release();
  }
}

export async function markJobCompleted(id, { outputUrl, status = 'COMPLETED' }) {
  const client = await pool.connect();
  const now = new Date().toISOString();
  try {
    const res = await client.query(
      `UPDATE render_jobs
       SET status = $2,
           output_url = $3,
           updated_at = $4
       WHERE id = $1
       RETURNING *`,
      [id, status, outputUrl, now]
    );
    return await mapRowToJob(res.rows[0]);
  } finally {
    client.release();
  }
}

export async function markJobFailed(id, { errorMessage }) {
  const client = await pool.connect();
  const now = new Date().toISOString();
  try {
    const res = await client.query(
      `UPDATE render_jobs
       SET status = 'FAILED',
           error_message = $2,
           updated_at = $3
       WHERE id = $1
       RETURNING *`,
      [id, errorMessage, now]
    );
    return await mapRowToJob(res.rows[0]);
  } finally {
    client.release();
  }
}
