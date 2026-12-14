import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { SEED_ADS } from './seed/ads.js'
import { SEED_PRODUCTS } from './seed/products.js'
import { SEED_TRAINERS } from './seed/trainers.js'

export function openDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  }
  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec('PRAGMA busy_timeout = 5000;')
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS days (
      date TEXT PRIMARY KEY,
      note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL REFERENCES days(date) ON DELETE CASCADE,
      title TEXT NOT NULL,
      time TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      priority TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      position INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS workouts (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL REFERENCES days(date) ON DELETE CASCADE,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      duration INTEGER NOT NULL DEFAULT 0,
      done INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      position INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS workout_exercises (
      id TEXT PRIMARY KEY,
      workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      sets TEXT NOT NULL DEFAULT '',
      reps TEXT NOT NULL DEFAULT '',
      weight TEXT NOT NULL DEFAULT '',
      position INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS trainers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      title TEXT NOT NULL,
      specialties TEXT NOT NULL DEFAULT '[]',
      city TEXT NOT NULL DEFAULT '',
      price INTEGER NOT NULL,
      rating REAL NOT NULL DEFAULT 0,
      reviews_count INTEGER NOT NULL DEFAULT 0,
      experience_years INTEGER NOT NULL DEFAULT 0,
      bio TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]',
      color TEXT NOT NULL DEFAULT '#7c6cff',
      color2 TEXT NOT NULL DEFAULT '#39d4c4',
      verified INTEGER NOT NULL DEFAULT 1,
      reviews TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      student_name TEXT NOT NULL,
      trainer_id TEXT NOT NULL REFERENCES trainers(id),
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      student_last_read INTEGER NOT NULL DEFAULT 0,
      trainer_last_read INTEGER NOT NULL DEFAULT 0,
      UNIQUE(student_id, trainer_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
      sender TEXT NOT NULL CHECK(sender IN ('student', 'trainer')),
      text TEXT NOT NULL DEFAULT '',
      kind TEXT NOT NULL DEFAULT 'text',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hires (
      id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL,
      trainer_id TEXT NOT NULL,
      plan TEXT NOT NULL,
      price INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wallets (
      owner_id TEXT PRIMARY KEY,
      owner_name TEXT NOT NULL DEFAULT '',
      balance INTEGER NOT NULL DEFAULT 0,
      bonus_balance INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS escrow_deals (
      id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
      hirer_id TEXT NOT NULL,
      hirer_name TEXT NOT NULL DEFAULT '',
      hirer_kind TEXT NOT NULL DEFAULT 'student',
      trainer_id TEXT NOT NULL REFERENCES trainers(id),
        title TEXT NOT NULL DEFAULT '',
        amount INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'held',
        honesty_confirmed INTEGER NOT NULL DEFAULT 0,
        declaration TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        released_at INTEGER,
        refunded_at INTEGER
      );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      user_key TEXT NOT NULL UNIQUE,
      user_role TEXT NOT NULL DEFAULT 'client',
      user_name TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS support_messages (
      id TEXT PRIMARY KEY,
      ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
      sender TEXT NOT NULL CHECK(sender IN ('user', 'support')),
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_date ON tasks(date);
    CREATE INDEX IF NOT EXISTS idx_workouts_date ON workouts(date);
    CREATE INDEX IF NOT EXISTS idx_exercises_workout ON workout_exercises(workout_id);
    CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id);
    CREATE INDEX IF NOT EXISTS idx_chats_student ON chats(student_id);
    CREATE INDEX IF NOT EXISTS idx_chats_trainer ON chats(trainer_id);
    CREATE TABLE IF NOT EXISTS recordings (
      id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
      uploader TEXT NOT NULL DEFAULT 'student',
      title TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      size INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      kind TEXT NOT NULL DEFAULT 'recording',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      price INTEGER NOT NULL,
      old_price INTEGER NOT NULL DEFAULT 0,
      rating REAL NOT NULL DEFAULT 0,
      reviews_count INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      seller TEXT NOT NULL DEFAULT '',
      badge TEXT NOT NULL DEFAULT '',
      sponsored INTEGER NOT NULL DEFAULT 0,
      color TEXT NOT NULL DEFAULT '#7c6cff',
      color2 TEXT NOT NULL DEFAULT '#39d4c4',
      tags TEXT NOT NULL DEFAULT '[]',
      image TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      owner_name TEXT NOT NULL DEFAULT '',
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      amount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'paid',
      payment_method TEXT NOT NULL DEFAULT 'wallet',
      discount_percent REAL NOT NULL DEFAULT 0,
      bonus_used INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ads (
      id TEXT PRIMARY KEY,
      placement TEXT NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      cta TEXT NOT NULL DEFAULT 'Смотреть',
      category TEXT NOT NULL DEFAULT '',
      product_id TEXT NOT NULL DEFAULT '',
      image TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '#7c6cff',
      color2 TEXT NOT NULL DEFAULT '#39d4c4',
      priority INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      trainer_id TEXT NOT NULL REFERENCES trainers(id) ON DELETE CASCADE,
      author_id TEXT NOT NULL DEFAULT '',
      author_name TEXT NOT NULL DEFAULT 'Клиент',
      rating INTEGER NOT NULL,
      text TEXT NOT NULL,
      confirmed_real INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      mode TEXT NOT NULL DEFAULT 'student',
      student_id TEXT NOT NULL,
      student_name TEXT NOT NULL DEFAULT '',
      trainer_id TEXT NOT NULL DEFAULT '',
      trainer_name TEXT NOT NULL DEFAULT '',
      trainer_color TEXT NOT NULL DEFAULT '#7c6cff',
      trainer_color2 TEXT NOT NULL DEFAULT '#39d4c4',
      company_id TEXT NOT NULL DEFAULT '',
      company_name TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS company_sanctions (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      company_name TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL DEFAULT '',
      violation_type TEXT NOT NULL DEFAULT 'evasion',
      multiplier INTEGER NOT NULL DEFAULT 1,
      fine INTEGER NOT NULL,
      damages INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bank_cards (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      bank_id TEXT NOT NULL,
      bank_name TEXT NOT NULL,
      holder TEXT NOT NULL,
      number_enc TEXT NOT NULL,
      expiry TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      last4 TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS card_topups (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      owner_name TEXT NOT NULL DEFAULT '',
      amount INTEGER NOT NULL,
      bank_id TEXT NOT NULL DEFAULT '',
      bank_name TEXT NOT NULL DEFAULT '',
      card_last4 TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'succeeded',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_key TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      title TEXT NOT NULL,
      text TEXT NOT NULL DEFAULT '',
      data TEXT NOT NULL DEFAULT '{}',
      read INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_escrow_chat ON escrow_deals(chat_id);
    CREATE INDEX IF NOT EXISTS idx_escrow_hirer ON escrow_deals(hirer_id);
    CREATE INDEX IF NOT EXISTS idx_recordings_chat ON recordings(chat_id);
    CREATE INDEX IF NOT EXISTS idx_orders_owner ON orders(owner_id);
    CREATE INDEX IF NOT EXISTS idx_support_ticket ON support_messages(ticket_id);
    CREATE INDEX IF NOT EXISTS idx_cards_user ON bank_cards(user_id);
    CREATE INDEX IF NOT EXISTS idx_card_topups_owner ON card_topups(owner_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_key);
  `)
  ensureColumn(db, 'trainers', 'owner_id', "TEXT NOT NULL DEFAULT ''")
  ensureColumn(db, 'trainers', 'portfolio', "TEXT NOT NULL DEFAULT '[]'")
  ensureColumn(db, 'trainers', 'promoted', 'INTEGER NOT NULL DEFAULT 0')
  ensureColumn(db, 'trainers', 'promotion_plan', "TEXT NOT NULL DEFAULT ''")
  ensureColumn(db, 'chats', 'client_kind', "TEXT NOT NULL DEFAULT 'student'")
  ensureColumn(db, 'messages', 'recording_id', "TEXT NOT NULL DEFAULT ''")
  ensureColumn(db, 'messages', 'payload', "TEXT NOT NULL DEFAULT ''")
  ensureColumn(db, 'reviews', 'confirmed_real', 'INTEGER NOT NULL DEFAULT 0')
  ensureColumn(
    db,
    'escrow_deals',
    'honesty_confirmed',
    'INTEGER NOT NULL DEFAULT 0',
  )
  ensureColumn(db, 'escrow_deals', 'declaration', "TEXT NOT NULL DEFAULT ''")
  ensureColumn(
    db,
    'company_sanctions',
    'violation_type',
    "TEXT NOT NULL DEFAULT 'evasion'",
  )
  ensureColumn(
    db,
    'company_sanctions',
    'multiplier',
    'INTEGER NOT NULL DEFAULT 1',
  )
  ensureColumn(
    db,
    'wallets',
    'bonus_balance',
    'INTEGER NOT NULL DEFAULT 0',
  )
  ensureColumn(
    db,
    'orders',
    'payment_method',
    "TEXT NOT NULL DEFAULT 'wallet'",
  )
  ensureColumn(db, 'orders', 'discount_percent', 'REAL NOT NULL DEFAULT 0')
  ensureColumn(db, 'orders', 'bonus_used', 'INTEGER NOT NULL DEFAULT 0')
  db.exec(
    'CREATE INDEX IF NOT EXISTS idx_sanctions_company ON company_sanctions(company_id)',
  )
  ensureColumn(db, 'recordings', 'kind', "TEXT NOT NULL DEFAULT 'recording'")
  ensureColumn(db, 'products', 'image', "TEXT NOT NULL DEFAULT ''")
  seedTrainers(db)
  seedReviews(db)
  seedProducts(db)
  seedAds(db)
  db.exec(
    "UPDATE products SET image = '/products/' || id || '.svg' WHERE image = '' OR image IS NULL",
  )
  return db
}

function seedReviews(db) {
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM reviews').get()
  if (Number(countRow?.count) > 0) return
  const insert = db.prepare(
    `INSERT INTO reviews (id, trainer_id, author_id, author_name, rating, text, created_at)
     VALUES (?, ?, '', ?, ?, ?, ?)`,
  )
  const now = Date.now()
  const trainers = db.prepare('SELECT id, reviews FROM trainers').all()
  for (const trainer of trainers) {
    const reviews = parseJsonArray(trainer.reviews)
    reviews.forEach((review, index) => {
      const rating = Math.max(1, Math.min(5, Math.round(Number(review.rating) || 5)))
      insert.run(
        crypto.randomUUID(),
        trainer.id,
        String(review.author ?? 'Клиент').slice(0, 80),
        rating,
        String(review.text ?? '').slice(0, 1000),
        now - index * 1000,
      )
    })
  }
}

function seedAds(db) {
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM ads').get()
  if (Number(countRow?.count) > 0) return
  const insert = db.prepare(
    `INSERT INTO ads (
      id, placement, title, subtitle, cta, category, product_id,
      image, color, color2, priority, active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
  )
  const now = Date.now()
  for (const ad of SEED_ADS) {
    insert.run(
      ad.id,
      ad.placement,
      ad.title,
      ad.subtitle ?? '',
      ad.cta ?? 'Смотреть',
      ad.category ?? '',
      ad.productId ?? '',
      ad.image ?? '',
      ad.color ?? '#7c6cff',
      ad.color2 ?? '#39d4c4',
      ad.priority ?? 0,
      now,
    )
  }
}

function seedProducts(db) {
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM products').get()
  if (Number(countRow?.count) > 0) return
  const insert = db.prepare(
    `INSERT INTO products (
      id, name, brand, category, price, old_price, rating, reviews_count,
      description, seller, badge, sponsored, color, color2, tags, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const now = Date.now()
  for (const product of SEED_PRODUCTS) {
    insert.run(
      product.id,
      product.name,
      product.brand,
      product.category,
      product.price,
      product.oldPrice ?? 0,
      product.rating ?? 0,
      product.reviewsCount ?? 0,
      product.description ?? '',
      product.seller ?? '',
      product.badge ?? '',
      product.sponsored ? 1 : 0,
      product.color ?? '#7c6cff',
      product.color2 ?? '#39d4c4',
      JSON.stringify(product.tags ?? []),
      now,
    )
  }
}

function ensureColumn(db, table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all()
  if (!columns.some((item) => item.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
  }
}

function seedTrainers(db) {
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM trainers').get()
  if (Number(countRow?.count) > 0) return
  const insert = db.prepare(
    `INSERT INTO trainers (
      id, name, title, specialties, city, price, rating, reviews_count,
      experience_years, bio, tags, color, color2, verified, reviews, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const now = Date.now()
  for (const trainer of SEED_TRAINERS) {
    insert.run(
      trainer.id,
      trainer.name,
      trainer.title,
      JSON.stringify(trainer.specialties ?? []),
      trainer.city ?? '',
      trainer.price,
      trainer.rating ?? 0,
      trainer.reviewsCount ?? 0,
      trainer.experienceYears ?? 0,
      trainer.bio ?? '',
      JSON.stringify(trainer.tags ?? []),
      trainer.color ?? '#7c6cff',
      trainer.color2 ?? '#39d4c4',
      1,
      JSON.stringify(trainer.reviews ?? []),
      now,
    )
  }
}

function getDayRecord(db, date) {
  const dayRow = db.prepare('SELECT note FROM days WHERE date = ?').get(date)
  if (!dayRow) return null

  const tasks = db
    .prepare(
      `SELECT id, title, time, category, priority, done, created_at AS createdAt
       FROM tasks WHERE date = ? ORDER BY position, created_at`,
    )
    .all(date)
    .map((row) => ({ ...row, done: Boolean(row.done) }))

  const exerciseStmt = db.prepare(
    `SELECT id, name, sets, reps, weight
     FROM workout_exercises WHERE workout_id = ? ORDER BY position`,
  )
  const workouts = db
    .prepare(
      `SELECT id, title, type, duration, done, created_at AS createdAt
       FROM workouts WHERE date = ? ORDER BY position, created_at`,
    )
    .all(date)
    .map((row) => ({
      id: row.id,
      title: row.title,
      type: row.type,
      duration: row.duration,
      done: Boolean(row.done),
      createdAt: row.createdAt,
      items: exerciseStmt.all(row.id).map((item) => ({ ...item })),
    }))

  return { tasks, workouts, note: dayRow.note }
}

export function getDay(db, date) {
  return getDayRecord(db, date)
}

export function getState(db) {
  const themeRow = db
    .prepare("SELECT value FROM settings WHERE key = 'theme'")
    .get()
  const theme = themeRow?.value === 'light' ? 'light' : 'dark'

  const dates = db.prepare('SELECT date FROM days ORDER BY date').all()
  const days = {}
  for (const { date } of dates) {
    const day = getDayRecord(db, date)
    if (day) days[date] = day
  }
  return { days, theme }
}

export function saveDay(db, date, day) {
  const isEmpty =
    day.tasks.length === 0 && day.workouts.length === 0 && day.note === ''

  db.exec('BEGIN')
  try {
    db.prepare('DELETE FROM days WHERE date = ?').run(date)

    if (!isEmpty) {
      db.prepare(
        'INSERT INTO days (date, note, updated_at) VALUES (?, ?, ?)',
      ).run(date, day.note, new Date().toISOString())

      const insertTask = db.prepare(
        `INSERT INTO tasks (id, date, title, time, category, priority, done, created_at, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      for (const task of day.tasks) {
        insertTask.run(
          task.id,
          date,
          task.title,
          task.time,
          task.category,
          task.priority,
          task.done ? 1 : 0,
          task.createdAt,
          task.position ?? 0,
        )
      }

      const insertWorkout = db.prepare(
        `INSERT INTO workouts (id, date, title, type, duration, done, created_at, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      const insertExercise = db.prepare(
        `INSERT INTO workout_exercises (id, workout_id, name, sets, reps, weight, position)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      for (const workout of day.workouts) {
        insertWorkout.run(
          workout.id,
          date,
          workout.title,
          workout.type,
          workout.duration,
          workout.done ? 1 : 0,
          workout.createdAt,
          workout.position ?? 0,
        )
        for (const item of workout.items) {
          insertExercise.run(
            item.id,
            workout.id,
            item.name,
            item.sets,
            item.reps,
            item.weight,
            item.position ?? 0,
          )
        }
      }
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }

  return (
    getDay(db, date) ?? {
      tasks: [],
      workouts: [],
      note: '',
    }
  )
}

export function deleteDay(db, date) {
  const result = db.prepare('DELETE FROM days WHERE date = ?').run(date)
  return result.changes > 0
}

export function getSettings(db) {
  const themeRow = db
    .prepare("SELECT value FROM settings WHERE key = 'theme'")
    .get()
  return { theme: themeRow?.value === 'light' ? 'light' : 'dark' }
}

export function saveTheme(db, theme) {
  db.prepare(
    `INSERT INTO settings (key, value) VALUES ('theme', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(theme)
  return { theme }
}

function parseJsonArray(value) {
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function trainerReviews(db, trainerId) {
  return db
    .prepare(
      `SELECT id, author_id AS authorId, author_name AS author, rating, text, created_at AS createdAt
       FROM reviews WHERE trainer_id = ? ORDER BY created_at DESC, rowid DESC`,
    )
    .all(trainerId)
    .map((review) => ({
      id: review.id,
      authorId: review.authorId || '',
      author: review.author,
      rating: review.rating,
      text: review.text,
      createdAt: review.createdAt,
    }))
}

function rowToTrainer(row, reviews) {
  if (!row) return null
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    specialties: parseJsonArray(row.specialties),
    city: row.city,
    price: row.price,
    rating: row.rating,
    reviewsCount: row.reviews_count,
    experienceYears: row.experience_years,
    bio: row.bio,
    tags: parseJsonArray(row.tags),
    color: row.color,
    color2: row.color2,
    verified: Boolean(row.verified),
    reviews: reviews ?? parseJsonArray(row.reviews),
    ownerId: row.owner_id ?? '',
    portfolio: parseJsonArray(row.portfolio),
    promoted: Boolean(row.promoted),
    promotionPlan: row.promotion_plan ?? '',
  }
}

export function listTrainers(db) {
  return db
    .prepare(
      'SELECT * FROM trainers ORDER BY promoted DESC, rating DESC, reviews_count DESC',
    )
    .all()
    .map((row) => rowToTrainer(row, trainerReviews(db, row.id)))
}

export function getTrainer(db, id) {
  const row = db.prepare('SELECT * FROM trainers WHERE id = ?').get(id)
  return row ? rowToTrainer(row, trainerReviews(db, row.id)) : null
}

export function addTrainerReview(
  db,
  trainerId,
  { authorId, authorName, rating, text, confirmedReal },
) {
  const trainer = db.prepare('SELECT * FROM trainers WHERE id = ?').get(trainerId)
  if (!trainer) return { error: 'not_found' }
  if (authorId) {
    const existing = db
      .prepare('SELECT id FROM reviews WHERE trainer_id = ? AND author_id = ?')
      .get(trainerId, authorId)
    if (existing) return { error: 'duplicate' }
  }
  const id = crypto.randomUUID()
  const now = Date.now()
  db.exec('BEGIN')
  try {
    db.prepare(
      `INSERT INTO reviews (id, trainer_id, author_id, author_name, rating, text, confirmed_real, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      trainerId,
      authorId || '',
      authorName,
      rating,
      text,
      confirmedReal ? 1 : 0,
      now,
    )
    const count = Number(trainer.reviews_count ?? 0)
    const currentRating = Number(trainer.rating ?? 0)
    const nextCount = count + 1
    const nextRating =
      Math.round(((currentRating * count + rating) / nextCount) * 10) / 10
    db.prepare(
      'UPDATE trainers SET rating = ?, reviews_count = ? WHERE id = ?',
    ).run(nextRating, nextCount, trainerId)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return {
    review: {
      id,
      authorId: authorId || '',
      author: authorName,
      rating,
      text,
      createdAt: now,
    },
    trainer: getTrainer(db, trainerId),
  }
}

export function createTrainer(db, data) {
  const id = crypto.randomUUID()
  const now = Date.now()
  db.prepare(
    `INSERT INTO trainers (
      id, name, title, specialties, city, price, rating, reviews_count,
      experience_years, bio, tags, color, color2, verified, reviews,
      owner_id, portfolio, promoted, promotion_plan, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    data.name,
    data.title,
    JSON.stringify(data.specialties ?? []),
    data.city ?? '',
    data.price,
    0,
    0,
    data.experienceYears ?? 0,
    data.bio ?? '',
    JSON.stringify(data.tags ?? []),
    data.color ?? '#7c6cff',
    data.color2 ?? '#39d4c4',
    0,
    '[]',
    data.ownerId ?? '',
    JSON.stringify(data.portfolio ?? []),
    0,
    '',
    now,
  )
  return getTrainer(db, id)
}

export function updateTrainer(db, id, data) {
  const existing = db.prepare('SELECT id FROM trainers WHERE id = ?').get(id)
  if (!existing) return null
  db.prepare(
    `UPDATE trainers SET
      name = ?, title = ?, specialties = ?, city = ?, price = ?,
      experience_years = ?, bio = ?, tags = ?, color = ?, color2 = ?,
      portfolio = ?
     WHERE id = ?`,
  ).run(
    data.name,
    data.title,
    JSON.stringify(data.specialties ?? []),
    data.city ?? '',
    data.price,
    data.experienceYears ?? 0,
    data.bio ?? '',
    JSON.stringify(data.tags ?? []),
    data.color ?? '#7c6cff',
    data.color2 ?? '#39d4c4',
    JSON.stringify(data.portfolio ?? []),
    id,
  )
  return getTrainer(db, id)
}

export function promoteTrainer(db, id, plan) {
  const existing = db.prepare('SELECT id FROM trainers WHERE id = ?').get(id)
  if (!existing) return null
  db.prepare(
    'UPDATE trainers SET promoted = ?, promotion_plan = ? WHERE id = ?',
  ).run(plan ? 1 : 0, plan || '', id)
  return getTrainer(db, id)
}

export function getChatRow(db, chatId) {
  return db.prepare('SELECT * FROM chats WHERE id = ?').get(chatId) ?? null
}

export function ensureChat(
  db,
  { studentId, studentName, trainerId, clientKind = 'student' },
) {
  const existing = db
    .prepare('SELECT * FROM chats WHERE student_id = ? AND trainer_id = ?')
    .get(studentId, trainerId)
  if (existing) {
    if (studentName && existing.student_name !== studentName) {
      db.prepare('UPDATE chats SET student_name = ? WHERE id = ?').run(
        studentName,
        existing.id,
      )
    }
    if (clientKind && existing.client_kind !== clientKind) {
      db.prepare('UPDATE chats SET client_kind = ? WHERE id = ?').run(
        clientKind,
        existing.id,
      )
    }
    return getChatRow(db, existing.id)
  }
  const id = crypto.randomUUID()
  const now = Date.now()
  db.prepare(
    `INSERT INTO chats (
      id, student_id, student_name, trainer_id, created_at, updated_at,
      student_last_read, trainer_last_read, client_kind
    ) VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)`,
  ).run(
    id,
    studentId,
    studentName || (clientKind === 'company' ? 'Компания' : 'Ученик'),
    trainerId,
    now,
    now,
    clientKind,
  )
  return getChatRow(db, id)
}

export function createHire(db, { chatId, studentId, trainerId, plan, price }) {
  const id = crypto.randomUUID()
  db.prepare(
    `INSERT INTO hires (id, chat_id, student_id, trainer_id, plan, price, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, chatId, studentId, trainerId, plan, price, Date.now())
  return { id, chatId, studentId, trainerId, plan, price }
}

function chatSummary(db, row) {
  const trainer =
    db
      .prepare(
        'SELECT name, title, color, color2 FROM trainers WHERE id = ?',
      )
      .get(row.trainer_id) ?? {}
  const last = db
    .prepare(
      'SELECT text, kind, sender, created_at FROM messages WHERE chat_id = ? ORDER BY rowid DESC LIMIT 1',
    )
    .get(row.id)
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: row.student_name,
    clientKind: row.client_kind || 'student',
    trainerId: row.trainer_id,
    trainerName: trainer.name ?? 'Тренер',
    trainerTitle: trainer.title ?? '',
    trainerColor: trainer.color ?? '#7c6cff',
    trainerColor2: trainer.color2 ?? '#39d4c4',
    lastMessage: last?.text ?? '',
    lastMessageKind: last?.kind ?? 'text',
    lastMessageSender: last?.sender ?? '',
    lastMessageAt: last?.created_at ?? row.updated_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function listChatsForStudent(db, studentId) {
  const rows = db
    .prepare('SELECT * FROM chats WHERE student_id = ? ORDER BY updated_at DESC')
    .all(studentId)
  return rows.map((row) => {
    const unread = db
      .prepare(
        "SELECT COUNT(*) AS count FROM messages WHERE chat_id = ? AND sender = 'trainer' AND rowid > ?",
      )
      .get(row.id, row.student_last_read ?? 0)
    return {
      ...chatSummary(db, row),
      unread: Number(unread?.count ?? 0),
    }
  })
}

export function listChatsForTrainer(db, trainerId) {
  const rows = db
    .prepare('SELECT * FROM chats WHERE trainer_id = ? ORDER BY updated_at DESC')
    .all(trainerId)
  return rows.map((row) => {
    const unread = db
      .prepare(
        "SELECT COUNT(*) AS count FROM messages WHERE chat_id = ? AND sender = 'student' AND rowid > ?",
      )
      .get(row.id, row.trainer_last_read ?? 0)
    return {
      ...chatSummary(db, row),
      unread: Number(unread?.count ?? 0),
    }
  })
}

const MESSAGE_KINDS = new Set([
  'text',
  'call_audio',
  'call_video',
  'system',
  'recording',
  'voice',
  'workout_result',
])

export function addMessage(
  db,
  chatId,
  sender,
  text,
  kind = 'text',
  recordingId = '',
  payload = '',
) {
  const id = crypto.randomUUID()
  const now = Date.now()
  const safeKind = MESSAGE_KINDS.has(kind) ? kind : 'text'
  db.prepare(
    `INSERT INTO messages (id, chat_id, sender, text, kind, recording_id, payload, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, chatId, sender, text, safeKind, recordingId, payload, now)
  db.prepare('UPDATE chats SET updated_at = ? WHERE id = ?').run(now, chatId)
  return {
    id,
    chatId,
    sender,
    text,
    kind: safeKind,
    recordingId: recordingId || '',
    payload: payload || '',
    createdAt: now,
  }
}

export function getChatDetails(db, chatId) {
  const row = getChatRow(db, chatId)
  if (!row) return null
  const trainer = getTrainer(db, row.trainer_id)
  const messages = db
    .prepare(
      `SELECT id, chat_id AS chatId, sender, text, kind,
              recording_id AS recordingId, payload, created_at AS createdAt
       FROM messages WHERE chat_id = ? ORDER BY rowid`,
    )
    .all(chatId)
    .map((message) => ({ ...message }))
  return {
    chat: { ...chatSummary(db, row), unread: 0 },
    trainer,
    messages,
    escrow: listEscrowForChat(db, chatId),
    recordings: listRecordingsForChat(db, chatId),
  }
}

export function markChatRead(db, chatId, role) {
  const row = getChatRow(db, chatId)
  if (!row) return false
  const maxRow = db
    .prepare('SELECT COALESCE(MAX(rowid), 0) AS maxRow FROM messages WHERE chat_id = ?')
    .get(chatId)
  const max = Number(maxRow?.maxRow ?? 0)
  if (role === 'student') {
    db.prepare('UPDATE chats SET student_last_read = ? WHERE id = ?').run(max, chatId)
  } else {
    db.prepare('UPDATE chats SET trainer_last_read = ? WHERE id = ?').run(max, chatId)
  }
  return true
}

function ensureWallet(db, ownerId, ownerName = '') {
  const existing = db
    .prepare('SELECT * FROM wallets WHERE owner_id = ?')
    .get(ownerId)
  if (existing) {
    if (ownerName && existing.owner_name !== ownerName) {
      db.prepare('UPDATE wallets SET owner_name = ?, updated_at = ? WHERE owner_id = ?').run(
        ownerName,
        Date.now(),
        ownerId,
      )
      return { ...existing, owner_name: ownerName }
    }
    return existing
  }
  const now = Date.now()
  db.prepare(
    'INSERT INTO wallets (owner_id, owner_name, balance, updated_at) VALUES (?, ?, 0, ?)',
  ).run(ownerId, ownerName, now)
  return db.prepare('SELECT * FROM wallets WHERE owner_id = ?').get(ownerId)
}

export function getWallet(db, ownerId, ownerName = '') {
  const row = ensureWallet(db, ownerId, ownerName)
  return {
    ownerId: row.owner_id,
    ownerName: row.owner_name || ownerName,
    balance: Number(row.balance ?? 0),
    bonusBalance: Number(row.bonus_balance ?? 0),
  }
}

export function addBonus(db, ownerId, ownerName, amount) {
  if (!amount || amount <= 0) return getWallet(db, ownerId, ownerName)
  const now = Date.now()
  db.exec('BEGIN')
  try {
    ensureWallet(db, ownerId, ownerName)
    db.prepare(
      `UPDATE wallets SET bonus_balance = bonus_balance + ?, updated_at = ?,
       owner_name = CASE WHEN ? <> '' THEN ? ELSE owner_name END
       WHERE owner_id = ?`,
    ).run(Math.round(amount), now, ownerName, ownerName, ownerId)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return getWallet(db, ownerId, ownerName)
}

export function getTrainerLoyalty(db, trainerId) {
  const trainer = getTrainer(db, trainerId)
  if (!trainer) return null
  const row = db
    .prepare(
      "SELECT MAX(amount) AS maxAmount FROM escrow_deals WHERE trainer_id = ? AND hirer_kind = 'company' AND status <> 'refunded'",
    )
    .get(trainerId)
  const qualifyingAmount = Number(row?.maxAmount ?? 0)
  const threshold = trainer.price * 10
  const active = qualifyingAmount > threshold
  let discountPercent = 0
  if (active) {
    if (qualifyingAmount >= trainer.price * 40) discountPercent = 5
    else if (qualifyingAmount >= trainer.price * 25) discountPercent = 2
    else discountPercent = 1.2
  }
  const wallet = getWallet(db, `trainer:${trainerId}`, trainer.name)
  return {
    trainerId,
    active,
    discountPercent,
    bonusBalance: wallet.bonusBalance,
    qualifyingAmount,
    threshold,
    maxPromotion: active,
    annualBonus: active,
  }
}

export function topUpWallet(db, ownerId, ownerName, amount) {
  const now = Date.now()
  db.exec('BEGIN')
  try {
    ensureWallet(db, ownerId, ownerName)
    db.prepare(
      `UPDATE wallets SET balance = balance + ?, updated_at = ?,
       owner_name = CASE WHEN ? <> '' THEN ? ELSE owner_name END
       WHERE owner_id = ?`,
    ).run(amount, now, ownerName, ownerName, ownerId)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return getWallet(db, ownerId, ownerName)
}

function rowToEscrow(row) {
  if (!row) return null
  return {
    id: row.id,
    chatId: row.chat_id,
    hirerId: row.hirer_id,
    hirerName: row.hirer_name,
    hirerKind: row.hirer_kind,
    trainerId: row.trainer_id,
    trainerName: row.trainer_name ?? 'Тренер',
    trainerTitle: row.trainer_title ?? '',
    title: row.title,
    amount: Number(row.amount ?? 0),
    status: row.status,
    honestyConfirmed: Boolean(row.honesty_confirmed),
    declaration: row.declaration ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    releasedAt: row.released_at ?? null,
    refundedAt: row.refunded_at ?? null,
  }
}

const ESCROW_SELECT = `SELECT e.*, t.name AS trainer_name, t.title AS trainer_title
  FROM escrow_deals e
  LEFT JOIN trainers t ON t.id = e.trainer_id`

export function listEscrowForChat(db, chatId) {
  return db
    .prepare(`${ESCROW_SELECT} WHERE e.chat_id = ? ORDER BY e.created_at DESC`)
    .all(chatId)
    .map(rowToEscrow)
}

export function listEscrowForHirer(db, hirerId) {
  return db
    .prepare(`${ESCROW_SELECT} WHERE e.hirer_id = ? ORDER BY e.created_at DESC`)
    .all(hirerId)
    .map(rowToEscrow)
}

export function getEscrowDeal(db, id) {
  return rowToEscrow(
    db.prepare(`${ESCROW_SELECT} WHERE e.id = ?`).get(id),
  )
}

export function createEscrowDeal(
  db,
  {
    chatId,
    hirerId,
    hirerName,
    hirerKind,
    trainerId,
    title,
    amount,
    honestyConfirmed = false,
    declaration = '',
  },
) {
  const now = Date.now()
  db.exec('BEGIN')
  try {
    ensureWallet(db, hirerId, hirerName)
    const wallet = db
      .prepare('SELECT balance FROM wallets WHERE owner_id = ?')
      .get(hirerId)
    if (Number(wallet?.balance ?? 0) < amount) {
      const error = new Error('INSUFFICIENT_FUNDS')
      error.code = 'INSUFFICIENT_FUNDS'
      throw error
    }
    db.prepare(
      `UPDATE wallets SET balance = balance - ?, updated_at = ?,
       owner_name = CASE WHEN ? <> '' THEN ? ELSE owner_name END
       WHERE owner_id = ?`,
    ).run(amount, now, hirerName, hirerName, hirerId)
    const id = crypto.randomUUID()
    db.prepare(
      `INSERT INTO escrow_deals (
        id, chat_id, hirer_id, hirer_name, hirer_kind, trainer_id,
        title, amount, status, honesty_confirmed, declaration, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'held', ?, ?, ?, ?)`,
    ).run(
      id,
      chatId,
      hirerId,
      hirerName,
      hirerKind,
      trainerId,
      title,
      amount,
      honestyConfirmed ? 1 : 0,
      declaration,
      now,
      now,
    )
    db.exec('COMMIT')
    return getEscrowDeal(db, id)
  } catch (error) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // ignore rollback errors
    }
    throw error
  }
}

export function submitEscrowDeal(db, dealId) {
  const row = db.prepare('SELECT * FROM escrow_deals WHERE id = ?').get(dealId)
  if (!row) return { error: 'not_found' }
  if (row.status === 'released' || row.status === 'refunded') {
    return { error: 'invalid_state' }
  }
  if (row.status === 'held') {
    db.prepare(
      "UPDATE escrow_deals SET status = 'awaiting_confirmation', updated_at = ? WHERE id = ?",
    ).run(Date.now(), dealId)
  }
  return { deal: getEscrowDeal(db, dealId) }
}

export function releaseEscrowDeal(db, dealId) {
  const row = db.prepare('SELECT * FROM escrow_deals WHERE id = ?').get(dealId)
  if (!row) return { error: 'not_found' }
  if (row.status === 'released') return { deal: getEscrowDeal(db, dealId) }
  if (row.status === 'refunded') return { error: 'invalid_state' }

  const now = Date.now()
  db.exec('BEGIN')
  try {
    const trainer = db
      .prepare('SELECT name FROM trainers WHERE id = ?')
      .get(row.trainer_id)
    const trainerOwnerId = `trainer:${row.trainer_id}`
    ensureWallet(db, trainerOwnerId, trainer?.name ?? 'Тренер')
    db.prepare(
      'UPDATE wallets SET balance = balance + ?, updated_at = ? WHERE owner_id = ?',
    ).run(row.amount, now, trainerOwnerId)
    db.prepare(
      "UPDATE escrow_deals SET status = 'released', updated_at = ?, released_at = ? WHERE id = ?",
    ).run(now, now, dealId)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return { deal: getEscrowDeal(db, dealId) }
}

function rowToRecording(row) {
  if (!row) return null
  return {
    id: row.id,
    chatId: row.chat_id,
    uploader: row.uploader,
    title: row.title,
    mimeType: row.mime_type,
    fileName: row.file_name,
    size: row.size,
    durationMs: row.duration_ms,
    kind: row.kind === 'voice' ? 'voice' : 'recording',
    createdAt: row.created_at,
    url: `/api/recordings/${row.id}`,
  }
}

export function createRecording(
  db,
  { id, chatId, uploader, title, mimeType, fileName, size, durationMs, kind },
) {
  const recordingId = id || crypto.randomUUID()
  const now = Date.now()
  const safeKind = kind === 'voice' ? 'voice' : 'recording'
  db.prepare(
    `INSERT INTO recordings (
      id, chat_id, uploader, title, mime_type, file_name, size, duration_ms, kind, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    recordingId,
    chatId,
    uploader,
    title,
    mimeType,
    fileName,
    size,
    durationMs,
    safeKind,
    now,
  )
  return rowToRecording(
    db.prepare('SELECT * FROM recordings WHERE id = ?').get(recordingId),
  )
}

export function getRecording(db, id) {
  return rowToRecording(
    db.prepare('SELECT * FROM recordings WHERE id = ?').get(id),
  )
}

export function listRecordingsForChat(db, chatId) {
  return db
    .prepare('SELECT * FROM recordings WHERE chat_id = ? ORDER BY created_at ASC')
    .all(chatId)
    .map(rowToRecording)
}

export function countRecordingsForChat(db, chatId) {
  const row = db
    .prepare(
      "SELECT COUNT(*) AS count FROM recordings WHERE chat_id = ? AND kind = 'recording'",
    )
    .get(chatId)
  return Number(row?.count ?? 0)
}

function rowToProduct(row) {
  if (!row) return null
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.category,
    price: row.price,
    oldPrice: row.old_price,
    rating: row.rating,
    reviewsCount: row.reviews_count,
    description: row.description,
    seller: row.seller,
    badge: row.badge,
    sponsored: Boolean(row.sponsored),
    color: row.color,
    color2: row.color2,
    tags: parseJsonArray(row.tags),
    image: row.image || `/products/${row.id}.svg`,
  }
}

export function listProducts(db) {
  return db
    .prepare(
      'SELECT * FROM products ORDER BY sponsored DESC, rating DESC, reviews_count DESC',
    )
    .all()
    .map(rowToProduct)
}

export function getProduct(db, id) {
  return rowToProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id))
}

function rowToAd(row) {
  if (!row) return null
  return {
    id: row.id,
    placement: row.placement,
    title: row.title,
    subtitle: row.subtitle,
    cta: row.cta,
    category: row.category,
    productId: row.product_id,
    image: row.image,
    color: row.color,
    color2: row.color2,
    priority: row.priority,
  }
}

export function listAds(db, placement) {
  if (placement) {
    return db
      .prepare(
        'SELECT * FROM ads WHERE active = 1 AND placement = ? ORDER BY priority, created_at',
      )
      .all(placement)
      .map(rowToAd)
  }
  return db
    .prepare('SELECT * FROM ads WHERE active = 1 ORDER BY placement, priority')
    .all()
    .map(rowToAd)
}

function rowToOrder(row) {
  if (!row) return null
  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    productId: row.product_id,
    productName: row.product_name,
    amount: row.amount,
    status: row.status,
    paymentMethod: row.payment_method || 'wallet',
    discountPercent: Number(row.discount_percent ?? 0),
    bonusUsed: Number(row.bonus_used ?? 0),
    createdAt: row.created_at,
  }
}

export function listOrdersForOwner(db, ownerId) {
  return db
    .prepare('SELECT * FROM orders WHERE owner_id = ? ORDER BY created_at DESC')
    .all(ownerId)
    .map(rowToOrder)
}

export function createOrder(
  db,
  { ownerId, ownerName, productId, useBonus = false },
) {
  const product = getProduct(db, productId)
  if (!product) return { error: 'product_not_found' }
  let discountPercent = 0
  if (ownerId.startsWith('trainer:')) {
    const loyalty = getTrainerLoyalty(db, ownerId.slice('trainer:'.length))
    if (loyalty?.active) discountPercent = loyalty.discountPercent
  }
  const finalPrice = Math.max(
    1,
    Math.round(product.price * (1 - discountPercent / 100)),
  )
  const now = Date.now()
  db.exec('BEGIN')
  try {
    ensureWallet(db, ownerId, ownerName)
    const wallet = db
      .prepare(
        'SELECT balance, bonus_balance FROM wallets WHERE owner_id = ?',
      )
      .get(ownerId)
    const paymentMethod = useBonus ? 'bonus' : 'wallet'
    if (useBonus) {
      if (Number(wallet?.bonus_balance ?? 0) < finalPrice) {
        const error = new Error('INSUFFICIENT_BONUS')
        error.code = 'INSUFFICIENT_BONUS'
        throw error
      }
      db.prepare(
        'UPDATE wallets SET bonus_balance = bonus_balance - ?, updated_at = ? WHERE owner_id = ?',
      ).run(finalPrice, now, ownerId)
    } else {
      if (Number(wallet?.balance ?? 0) < finalPrice) {
        const error = new Error('INSUFFICIENT_FUNDS')
        error.code = 'INSUFFICIENT_FUNDS'
        throw error
      }
      db.prepare(
        `UPDATE wallets SET balance = balance - ?, updated_at = ?,
         owner_name = CASE WHEN ? <> '' THEN ? ELSE owner_name END
         WHERE owner_id = ?`,
      ).run(finalPrice, now, ownerName, ownerName, ownerId)
    }
    const id = crypto.randomUUID()
    db.prepare(
      `INSERT INTO orders (
        id, owner_id, owner_name, product_id, product_name, amount, status,
        payment_method, discount_percent, bonus_used, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, ?)`,
    ).run(
      id,
      ownerId,
      ownerName,
      product.id,
      product.name,
      finalPrice,
      paymentMethod,
      discountPercent,
      useBonus ? finalPrice : 0,
      now,
    )
    db.exec('COMMIT')
    return {
      order: rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id)),
      wallet: getWallet(db, ownerId, ownerName),
    }
  } catch (error) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // ignore
    }
    if (error?.code === 'INSUFFICIENT_FUNDS') return { error: 'insufficient_funds' }
    if (error?.code === 'INSUFFICIENT_BONUS') return { error: 'insufficient_bonus' }
    throw error
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored ?? '').split(':')
  if (!salt || !hash) return false
  const candidate = crypto.scryptSync(password, salt, 64)
  const expected = Buffer.from(hash, 'hex')
  return (
    candidate.length === expected.length &&
    crypto.timingSafeEqual(candidate, expected)
  )
}

export function userToProfile(row) {
  if (!row) return null
  const profile = {
    mode: ['student', 'trainer', 'company'].includes(row.mode)
      ? row.mode
      : 'student',
    studentId: row.student_id || row.id,
    studentName: row.student_name || row.name || 'Ученик',
  }
  if (row.trainer_id) {
    profile.trainerId = row.trainer_id
    profile.trainerName = row.trainer_name || 'Тренер'
    profile.trainerColor = row.trainer_color || '#7c6cff'
    profile.trainerColor2 = row.trainer_color2 || '#39d4c4'
  }
  if (row.company_id) profile.companyId = row.company_id
  if (row.company_name) profile.companyName = row.company_name
  return profile
}

function userPayload(db, row) {
  const profile = userToProfile(row)
  return {
    user: {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
    },
    profile,
  }
}

export function registerUser(
  db,
  { name, email, password, role, companyName },
) {
  const existing = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(email.toLowerCase())
  if (existing) return { error: 'email_exists' }
  const id = crypto.randomUUID()
  const now = Date.now()
  let trainerId = ''
  let trainerName = ''
  let trainerColor = '#7c6cff'
  let trainerColor2 = '#39d4c4'
  if (role === 'trainer') {
    const trainer = createTrainer(db, {
      name,
      title: 'Тренер',
      specialties: ['strength'],
      city: 'Онлайн',
      price: 2500,
      experienceYears: 1,
      bio: '',
      tags: [],
      color: trainerColor,
      color2: trainerColor2,
      portfolio: [],
      ownerId: `user:${id}`,
    })
    trainerId = trainer.id
    trainerName = trainer.name
    trainerColor = trainer.color
    trainerColor2 = trainer.color2
  }
  db.prepare(
    `INSERT INTO users (
      id, email, password_hash, name, role, mode, student_id, student_name,
      trainer_id, trainer_name, trainer_color, trainer_color2,
      company_id, company_name, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    email.toLowerCase(),
    hashPassword(password),
    name,
    role,
    role,
    id,
    name,
    trainerId,
    trainerName,
    trainerColor,
    trainerColor2,
    role === 'company' ? id : '',
    role === 'company' ? companyName || name : '',
    now,
  )
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
  return { user: userPayload(db, user) }
}

export function authenticateUser(db, email, password) {
  const user = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email.toLowerCase())
  if (!user || !verifyPassword(password, user.password_hash)) {
    return { error: 'invalid_credentials' }
  }
  return { user: userPayload(db, user) }
}

export function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString('hex')
  const now = Date.now()
  const expiresAt = now + 90 * 24 * 3600 * 1000
  db.prepare(
    'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
  ).run(token, userId, now, expiresAt)
  return token
}

export function getSessionUser(db, token) {
  if (!token) return null
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > ?`,
    )
    .get(token, Date.now())
  return row ?? null
}

export function deleteSession(db, token) {
  if (!token) return
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
}

export function getUserPayload(db, userId) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId)
  return row ? userPayload(db, row) : null
}

export function updateUserProfile(db, userId, data) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId)
  if (!row) return null
  const companyId =
    data.mode === 'company' ? row.company_id || row.id : row.company_id
  db.prepare(
    `UPDATE users SET
      mode = ?, student_name = ?, trainer_id = ?, trainer_name = ?,
      trainer_color = ?, trainer_color2 = ?, company_id = ?, company_name = ?
     WHERE id = ?`,
  ).run(
    data.mode,
    data.studentName || row.student_name || row.name,
    data.trainerId || '',
    data.trainerName || '',
    data.trainerColor || '#7c6cff',
    data.trainerColor2 || '#39d4c4',
    companyId || '',
    data.companyName || row.company_name || '',
    userId,
  )
  return getUserPayload(db, userId)
}

function rowToSanction(row) {
  if (!row) return null
  return {
    id: row.id,
    companyId: row.company_id,
    companyName: row.company_name,
    reason: row.reason,
    violationType: row.violation_type || 'evasion',
    multiplier: Number(row.multiplier ?? 1),
    fine: row.fine,
    damages: row.damages,
    status: row.status,
    createdAt: row.created_at,
    banned: row.status === 'active',
  }
}

export function listCompanySanctions(db, companyId) {
  return db
    .prepare(
      'SELECT * FROM company_sanctions WHERE company_id = ? ORDER BY created_at DESC',
    )
    .all(companyId)
    .map(rowToSanction)
}

export function getActiveCompanySanction(db, companyId) {
  const row = db
    .prepare(
      "SELECT * FROM company_sanctions WHERE company_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1",
    )
    .get(companyId)
  return rowToSanction(row)
}

export function createCompanySanction(
  db,
  { companyId, companyName, reason, violationType = 'evasion' },
) {
  const previousCount = Number(
    db
      .prepare('SELECT COUNT(*) AS count FROM company_sanctions WHERE company_id = ?')
      .get(companyId)?.count ?? 0,
  )
  const baseFine = Math.min(
    10_000_000,
    1_000_000 + previousCount * 2_000_000,
  )
  const multiplier = violationType === 'refusal' ? 15 : 1
  const fine = Math.min(150_000_000, baseFine * multiplier)
  const damages = Math.min(5_000_000, 500_000 + previousCount * 500_000)
  const id = crypto.randomUUID()
  const now = Date.now()
  db.prepare(
    `INSERT INTO company_sanctions (
      id, company_id, company_name, reason, violation_type, multiplier,
      fine, damages, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
  ).run(
    id,
    companyId,
    companyName || 'Компания',
    reason,
    violationType === 'refusal' ? 'refusal' : 'evasion',
    multiplier,
    fine,
    damages,
    now,
  )
  return rowToSanction(
    db.prepare('SELECT * FROM company_sanctions WHERE id = ?').get(id),
  )
}

function rowToSupportMessage(row) {
  if (!row) return null
  return {
    id: row.id,
    ticketId: row.ticket_id,
    sender: row.sender,
    text: row.text,
    createdAt: row.created_at,
  }
}

function supportMessages(db, ticketId) {
  return db
    .prepare(
      'SELECT * FROM support_messages WHERE ticket_id = ? ORDER BY rowid ASC',
    )
    .all(ticketId)
    .map(rowToSupportMessage)
}

function supportTicketWithMessages(db, ticketRow) {
  if (!ticketRow) return null
  return {
    id: ticketRow.id,
    userKey: ticketRow.user_key,
    userRole: ticketRow.user_role,
    userName: ticketRow.user_name,
    status: ticketRow.status,
    createdAt: ticketRow.created_at,
    updatedAt: ticketRow.updated_at,
    messages: supportMessages(db, ticketRow.id),
  }
}

export function getSupportTicketForUser(db, userKey) {
  const row = db
    .prepare('SELECT * FROM support_tickets WHERE user_key = ?')
    .get(userKey)
  return supportTicketWithMessages(db, row)
}

export function getSupportTicketById(db, ticketId) {
  const row = db
    .prepare('SELECT * FROM support_tickets WHERE id = ?')
    .get(ticketId)
  return supportTicketWithMessages(db, row)
}

export function ensureSupportTicket(db, { userKey, userRole, userName }) {
  const existing = db
    .prepare('SELECT * FROM support_tickets WHERE user_key = ?')
    .get(userKey)
  if (existing) {
    if (userName && existing.user_name !== userName) {
      db.prepare('UPDATE support_tickets SET user_name = ? WHERE id = ?').run(
        userName,
        existing.id,
      )
    }
    return db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(existing.id)
  }
  const id = crypto.randomUUID()
  const now = Date.now()
  const role = ['client', 'employee', 'company'].includes(userRole)
    ? userRole
    : 'client'
  db.prepare(
    `INSERT INTO support_tickets (id, user_key, user_role, user_name, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'open', ?, ?)`,
  ).run(id, userKey, role, userName || 'Пользователь', now, now)
  db.prepare(
    `INSERT INTO support_messages (id, ticket_id, sender, text, created_at)
     VALUES (?, ?, 'support', ?, ?)`,
  ).run(
    crypto.randomUUID(),
    id,
    'Здравствуйте! Это служба поддержки «Денник». Мы получили ваше обращение и ответим как можно быстрее.',
    now,
  )
  return db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(id)
}

export function addSupportMessage(db, ticketId, sender, text) {
  const ticket = db
    .prepare('SELECT * FROM support_tickets WHERE id = ?')
    .get(ticketId)
  if (!ticket) return null
  const id = crypto.randomUUID()
  const now = Date.now()
  const safeSender = sender === 'support' ? 'support' : 'user'
  db.prepare(
    'INSERT INTO support_messages (id, ticket_id, sender, text, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(id, ticketId, safeSender, text, now)
  db.prepare(
    "UPDATE support_tickets SET updated_at = ?, status = ? WHERE id = ?",
  ).run(now, safeSender === 'support' ? 'answered' : 'open', ticketId)
  return rowToSupportMessage(
    db.prepare('SELECT * FROM support_messages WHERE id = ?').get(id),
  )
}

export function listSupportTickets(db) {
  return db
    .prepare('SELECT * FROM support_tickets ORDER BY updated_at DESC')
    .all()
    .map((row) => {
      const ticket = supportTicketWithMessages(db, row)
      const last = ticket.messages[ticket.messages.length - 1]
      return {
        ...ticket,
        lastMessage: last?.text ?? '',
        lastSender: last?.sender ?? '',
        lastMessageAt: last?.createdAt ?? row.updated_at,
        messageCount: ticket.messages.length,
      }
    })
}

export function listSupportContacts(db) {
  const map = new Map()
  const add = (userKey, userRole, userName, subtitle = '') => {
    if (!userKey || !userName) return
    if (!map.has(userKey)) {
      map.set(userKey, { userKey, userRole, userName, subtitle })
    }
  }
  const trainers = db
    .prepare('SELECT id, name, title FROM trainers ORDER BY name')
    .all()
  for (const trainer of trainers) {
    add(`trainer:${trainer.id}`, 'employee', trainer.name, trainer.title)
  }
  const users = db
    .prepare('SELECT * FROM users ORDER BY created_at DESC')
    .all()
  for (const user of users) {
    if (user.role === 'company') {
      add(
        `company:${user.company_id || user.id}`,
        'company',
        user.company_name || user.name,
        'Компания',
      )
    } else if (user.role === 'student') {
      add(
        `student:${user.student_id || user.id}`,
        'client',
        user.student_name || user.name,
        'Клиент',
      )
    }
  }
  const clients = db
    .prepare(
      "SELECT DISTINCT student_id AS id, student_name AS name FROM chats WHERE client_kind = 'student'",
    )
    .all()
  for (const client of clients) {
    add(`student:${client.id}`, 'client', client.name || 'Клиент', 'Клиент')
  }
  const companies = db
    .prepare(
      "SELECT DISTINCT student_id AS id, student_name AS name FROM chats WHERE client_kind = 'company'",
    )
    .all()
  for (const company of companies) {
    add(
      `company:${company.id}`,
      'company',
      company.name || 'Компания',
      'Компания',
    )
  }
  const deals = db
    .prepare(
      'SELECT DISTINCT hirer_id, hirer_name, hirer_kind FROM escrow_deals',
    )
    .all()
  for (const deal of deals) {
    add(
      deal.hirer_id,
      deal.hirer_kind === 'company' ? 'company' : 'client',
      deal.hirer_name,
      deal.hirer_kind === 'company' ? 'Компания' : 'Клиент',
    )
  }
  return [...map.values()]
}

export function refundEscrowDeal(db, dealId) {
  const row = db.prepare('SELECT * FROM escrow_deals WHERE id = ?').get(dealId)
  if (!row) return { error: 'not_found' }
  if (row.status === 'refunded') return { deal: getEscrowDeal(db, dealId) }
  if (row.status === 'released') return { error: 'invalid_state' }

  const now = Date.now()
  db.exec('BEGIN')
  try {
    ensureWallet(db, row.hirer_id, row.hirer_name)
    db.prepare(
      'UPDATE wallets SET balance = balance + ?, updated_at = ? WHERE owner_id = ?',
    ).run(row.amount, now, row.hirer_id)
    db.prepare(
      "UPDATE escrow_deals SET status = 'refunded', updated_at = ?, refunded_at = ? WHERE id = ?",
    ).run(now, now, dealId)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return { deal: getEscrowDeal(db, dealId) }
}

// ---------- Bank cards (private owner-only requisites) ----------

const CARD_SECRET = process.env.CARD_SECRET || 'dennik-local-card-secret'

function cardCipherKey() {
  return crypto.createHash('sha256').update(CARD_SECRET).digest()
}

function encryptCardNumber(number) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', cardCipherKey(), iv)
  const encrypted = Buffer.concat([
    cipher.update(String(number), 'utf8'),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()
  return [
    iv.toString('base64'),
    tag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':')
}

function decryptCardNumber(payload) {
  const [ivRaw, tagRaw, dataRaw] = String(payload || '').split(':')
  if (!ivRaw || !tagRaw || !dataRaw) return ''
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    cardCipherKey(),
    Buffer.from(ivRaw, 'base64'),
  )
  decipher.setAuthTag(Buffer.from(tagRaw, 'base64'))
  return Buffer.concat([
    decipher.update(Buffer.from(dataRaw, 'base64')),
    decipher.final(),
  ]).toString('utf8')
}

export function maskCardNumber(number) {
  const digits = String(number || '').replace(/\D/g, '')
  const last4 = digits.slice(-4)
  return `•••• •••• •••• ${last4}`
}

function rowToCard(row) {
  if (!row) return null
  return {
    id: row.id,
    bankId: row.bank_id,
    bankName: row.bank_name,
    holder: row.holder,
    expiry: row.expiry,
    label: row.label || '',
    last4: row.last4 || '',
    number: maskCardNumber(row.number_enc ? `${row.last4 || ''}` : ''),
    maskedNumber: `•••• •••• •••• ${row.last4 || ''}`,
    createdAt: row.created_at,
  }
}

export function listUserCards(db, userId) {
  return db
    .prepare(
      'SELECT * FROM bank_cards WHERE user_id = ? ORDER BY created_at DESC, rowid DESC',
    )
    .all(userId)
    .map(rowToCard)
}

export function addUserCard(db, userId, data) {
  const id = crypto.randomUUID()
  const now = Date.now()
  const digits = String(data.number || '').replace(/\D/g, '')
  const last4 = digits.slice(-4)
  db.prepare(
    `INSERT INTO bank_cards (
      id, user_id, bank_id, bank_name, holder, number_enc, expiry, label, last4, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    userId,
    data.bankId,
    data.bankName || data.bankId,
    data.holder,
    encryptCardNumber(digits),
    data.expiry,
    data.label ?? '',
    last4,
    now,
  )
  return rowToCard(db.prepare('SELECT * FROM bank_cards WHERE id = ?').get(id))
}

export function getOwnedCardRow(db, userId, cardId) {
  return db
    .prepare('SELECT * FROM bank_cards WHERE id = ? AND user_id = ?')
    .get(cardId, userId)
}

export function revealCardNumber(row) {
  try {
    return decryptCardNumber(row.number_enc)
  } catch {
    return ''
  }
}

export function deleteUserCard(db, userId, cardId) {
  const result = db
    .prepare('DELETE FROM bank_cards WHERE id = ? AND user_id = ?')
    .run(cardId, userId)
  return Number(result.changes) > 0
}

export function listCardTopups(db, ownerId) {
  return db
    .prepare(
      'SELECT * FROM card_topups WHERE owner_id = ? ORDER BY created_at DESC LIMIT 30',
    )
    .all(ownerId)
    .map((row) => ({
      id: row.id,
      ownerId: row.owner_id,
      ownerName: row.owner_name,
      amount: Number(row.amount ?? 0),
      bankId: row.bank_id,
      bankName: row.bank_name,
      last4: row.card_last4,
      status: row.status,
      createdAt: row.created_at,
    }))
}

export function topUpWithCard(
  db,
  { ownerId, ownerName, amount, bankId, bankName, last4 },
) {
  const now = Date.now()
  db.exec('BEGIN')
  try {
    ensureWallet(db, ownerId, ownerName)
    db.prepare(
      `UPDATE wallets SET balance = balance + ?, updated_at = ?,
       owner_name = CASE WHEN ? <> '' THEN ? ELSE owner_name END
       WHERE owner_id = ?`,
    ).run(amount, now, ownerName, ownerName, ownerId)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  const paymentId = crypto.randomUUID()
  const payment = {
    id: paymentId,
    status: 'succeeded',
    amount,
    bankId,
    bankName: bankName || bankId,
    last4: last4 || '',
    createdAt: now,
  }
  const record = {
    id: paymentId,
    ownerId,
    ownerName: ownerName || '',
    amount,
    bankId,
    bankName: payment.bankName,
    cardLast4: payment.last4,
    status: 'succeeded',
    createdAt: now,
  }
  db.prepare(
    `INSERT INTO card_topups (
      id, owner_id, owner_name, amount, bank_id, bank_name, card_last4, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'succeeded', ?)`,
  ).run(
    record.id,
    record.ownerId,
    record.ownerName,
    record.amount,
    record.bankId,
    record.bankName,
    record.cardLast4,
    record.createdAt,
  )
  return {
    wallet: getWallet(db, ownerId, ownerName),
    payment,
    topup: record,
  }
}

// ---------- Notifications ----------

export function createNotification(db, userKey, type, title, text = '', data = {}) {
  if (!userKey) return null
  const id = crypto.randomUUID()
  const now = Date.now()
  db.prepare(
    `INSERT INTO notifications (id, user_key, type, title, text, data, read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(
    id,
    userKey,
    type || 'info',
    String(title || '').slice(0, 120),
    String(text || '').slice(0, 500),
    JSON.stringify(data || {}),
    now,
  )
  return {
    id,
    userKey,
    type: type || 'info',
    title: String(title || '').slice(0, 120),
    text: String(text || '').slice(0, 500),
    data: data || {},
    read: false,
    createdAt: now,
  }
}

export function listNotifications(db, userKey) {
  const rows = db
    .prepare(
      'SELECT * FROM notifications WHERE user_key = ? ORDER BY created_at DESC, rowid DESC LIMIT 60',
    )
    .all(userKey)
  const notifications = rows.map((row) => {
    let data = {}
    try {
      data = JSON.parse(row.data || '{}')
    } catch {
      data = {}
    }
    return {
      id: row.id,
      userKey: row.user_key,
      type: row.type,
      title: row.title,
      text: row.text,
      data,
      read: Boolean(row.read),
      createdAt: row.created_at,
    }
  })
  const unreadRow = db
    .prepare(
      'SELECT COUNT(*) AS count FROM notifications WHERE user_key = ? AND read = 0',
    )
    .get(userKey)
  return {
    notifications,
    unreadCount: Number(unreadRow?.count ?? 0),
  }
}

export function markNotificationRead(db, notificationId, userKey) {
  const result = db
    .prepare(
      'UPDATE notifications SET read = 1 WHERE id = ? AND user_key = ?',
    )
    .run(notificationId, userKey)
  return Number(result.changes) > 0
}

export function markAllNotificationsRead(db, userKey) {
  db.prepare(
    'UPDATE notifications SET read = 1 WHERE user_key = ? AND read = 0',
  ).run(userKey)
  return true
}
