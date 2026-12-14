import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
import uuid
from contextlib import contextmanager
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DB_PATH = Path(os.environ.get('DB_PATH') or (ROOT_DIR / 'server' / 'data' / 'planner.db'))
DATA_DIR = DB_PATH.parent
RECORDINGS_DIR = DATA_DIR / 'recordings'
PORTFOLIO_DIR = DATA_DIR / 'portfolio'
SEEDS_DIR = Path(__file__).resolve().parent / 'seeds'


def now_ms():
    return int(time.time() * 1000)


@contextmanager
def db_session():
    conn = sqlite3.connect(str(DB_PATH), timeout=5)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys = ON')
    conn.execute('PRAGMA busy_timeout = 5000')
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def parse_json_array(value):
    try:
        parsed = json.loads(value) if value else []
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


def load_seed(name):
    with open(SEEDS_DIR / name, encoding='utf-8') as fh:
        return json.load(fh)


def ensure_column(conn, table, column, definition):
    cols = [row['name'] for row in conn.execute(f'PRAGMA table_info({table})').fetchall()]
    if column not in cols:
        conn.execute(f'ALTER TABLE {table} ADD COLUMN {column} {definition}')


SCHEMA = '''
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS days (
  date TEXT PRIMARY KEY, note TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY, date TEXT NOT NULL REFERENCES days(date) ON DELETE CASCADE,
  title TEXT NOT NULL, time TEXT NOT NULL DEFAULT '', category TEXT NOT NULL,
  priority TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL, position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS workouts (
  id TEXT PRIMARY KEY, date TEXT NOT NULL REFERENCES days(date) ON DELETE CASCADE,
  title TEXT NOT NULL, type TEXT NOT NULL, duration INTEGER NOT NULL DEFAULT 0,
  done INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS workout_exercises (
  id TEXT PRIMARY KEY, workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  name TEXT NOT NULL, sets TEXT NOT NULL DEFAULT '', reps TEXT NOT NULL DEFAULT '',
  weight TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS trainers (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, title TEXT NOT NULL,
  specialties TEXT NOT NULL DEFAULT '[]', city TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL, rating REAL NOT NULL DEFAULT 0,
  reviews_count INTEGER NOT NULL DEFAULT 0, experience_years INTEGER NOT NULL DEFAULT 0,
  bio TEXT NOT NULL DEFAULT '', tags TEXT NOT NULL DEFAULT '[]',
  color TEXT NOT NULL DEFAULT '#7c6cff', color2 TEXT NOT NULL DEFAULT '#39d4c4',
  verified INTEGER NOT NULL DEFAULT 1, reviews TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS chats (
  id TEXT PRIMARY KEY, student_id TEXT NOT NULL, student_name TEXT NOT NULL,
  trainer_id TEXT NOT NULL REFERENCES trainers(id), created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL, student_last_read INTEGER NOT NULL DEFAULT 0,
  trainer_last_read INTEGER NOT NULL DEFAULT 0, UNIQUE(student_id, trainer_id)
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY, chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK(sender IN ('student', 'trainer')),
  text TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'text',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS hires (
  id TEXT PRIMARY KEY, chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL, trainer_id TEXT NOT NULL, plan TEXT NOT NULL,
  price INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS wallets (
  owner_id TEXT PRIMARY KEY, owner_name TEXT NOT NULL DEFAULT '',
  balance INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS escrow_deals (
  id TEXT PRIMARY KEY, chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  hirer_id TEXT NOT NULL, hirer_name TEXT NOT NULL DEFAULT '',
  hirer_kind TEXT NOT NULL DEFAULT 'student', trainer_id TEXT NOT NULL REFERENCES trainers(id),
  title TEXT NOT NULL DEFAULT '', amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'held', created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL, released_at INTEGER, refunded_at INTEGER
);
CREATE TABLE IF NOT EXISTS recordings (
  id TEXT PRIMARY KEY, chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  uploader TEXT NOT NULL DEFAULT 'student', title TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL, file_name TEXT NOT NULL, size INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, brand TEXT NOT NULL, category TEXT NOT NULL,
  price INTEGER NOT NULL, old_price INTEGER NOT NULL DEFAULT 0,
  rating REAL NOT NULL DEFAULT 0, reviews_count INTEGER NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '', seller TEXT NOT NULL DEFAULT '',
  badge TEXT NOT NULL DEFAULT '', sponsored INTEGER NOT NULL DEFAULT 0,
  color TEXT NOT NULL DEFAULT '#7c6cff', color2 TEXT NOT NULL DEFAULT '#39d4c4',
  tags TEXT NOT NULL DEFAULT '[]', created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, owner_name TEXT NOT NULL DEFAULT '',
  product_id TEXT NOT NULL, product_name TEXT NOT NULL, amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'paid', created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ads (
  id TEXT PRIMARY KEY, placement TEXT NOT NULL, title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '', cta TEXT NOT NULL DEFAULT 'Смотреть',
  category TEXT NOT NULL DEFAULT '', product_id TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '#7c6cff',
  color2 TEXT NOT NULL DEFAULT '#39d4c4', priority INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY, trainer_id TEXT NOT NULL REFERENCES trainers(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL DEFAULT '', author_name TEXT NOT NULL DEFAULT 'Клиент',
  rating INTEGER NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  name TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'student',
  mode TEXT NOT NULL DEFAULT 'student', student_id TEXT NOT NULL,
  student_name TEXT NOT NULL DEFAULT '', trainer_id TEXT NOT NULL DEFAULT '',
  trainer_name TEXT NOT NULL DEFAULT '', trainer_color TEXT NOT NULL DEFAULT '#7c6cff',
  trainer_color2 TEXT NOT NULL DEFAULT '#39d4c4', company_id TEXT NOT NULL DEFAULT '',
  company_name TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS company_sanctions (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, company_name TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '', violation_type TEXT NOT NULL DEFAULT 'evasion',
  multiplier INTEGER NOT NULL DEFAULT 1, fine INTEGER NOT NULL, damages INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active', created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY, user_key TEXT NOT NULL UNIQUE,
  user_role TEXT NOT NULL DEFAULT 'client', user_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS support_messages (
  id TEXT PRIMARY KEY, ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK(sender IN ('user', 'support')), text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY, user_key TEXT NOT NULL, type TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '{}',
  read INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS bank_cards (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bank_id TEXT NOT NULL, bank_name TEXT NOT NULL, holder TEXT NOT NULL,
  number_enc TEXT NOT NULL, expiry TEXT NOT NULL, label TEXT NOT NULL DEFAULT '',
  last4 TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS card_topups (
  id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, owner_name TEXT NOT NULL DEFAULT '',
  amount INTEGER NOT NULL, bank_id TEXT NOT NULL DEFAULT '', bank_name TEXT NOT NULL DEFAULT '',
  card_last4 TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'succeeded',
  created_at INTEGER NOT NULL
);
'''


def init_db():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.executescript('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
    conn.executescript(SCHEMA)
    for table, col, definition in [
        ('trainers', 'owner_id', "TEXT NOT NULL DEFAULT ''"),
        ('trainers', 'portfolio', "TEXT NOT NULL DEFAULT '[]'"),
        ('trainers', 'promoted', 'INTEGER NOT NULL DEFAULT 0'),
        ('trainers', 'promotion_plan', "TEXT NOT NULL DEFAULT ''"),
        ('chats', 'client_kind', "TEXT NOT NULL DEFAULT 'student'"),
        ('messages', 'recording_id', "TEXT NOT NULL DEFAULT ''"),
        ('messages', 'payload', "TEXT NOT NULL DEFAULT ''"),
        ('reviews', 'confirmed_real', 'INTEGER NOT NULL DEFAULT 0'),
        ('recordings', 'kind', "TEXT NOT NULL DEFAULT 'recording'"),
        ('products', 'image', "TEXT NOT NULL DEFAULT ''"),
        ('escrow_deals', 'honesty_confirmed', 'INTEGER NOT NULL DEFAULT 0'),
        ('escrow_deals', 'declaration', "TEXT NOT NULL DEFAULT ''"),
        ('company_sanctions', 'violation_type', "TEXT NOT NULL DEFAULT 'evasion'"),
        ('company_sanctions', 'multiplier', 'INTEGER NOT NULL DEFAULT 1'),
        ('wallets', 'bonus_balance', 'INTEGER NOT NULL DEFAULT 0'),
        ('orders', 'payment_method', "TEXT NOT NULL DEFAULT 'wallet'"),
        ('orders', 'discount_percent', 'REAL NOT NULL DEFAULT 0'),
        ('orders', 'bonus_used', 'INTEGER NOT NULL DEFAULT 0'),
    ]:
        ensure_column(conn, table, col, definition)
    conn.executescript('''
      CREATE INDEX IF NOT EXISTS idx_tasks_date ON tasks(date);
      CREATE INDEX IF NOT EXISTS idx_workouts_date ON workouts(date);
      CREATE INDEX IF NOT EXISTS idx_exercises_workout ON workout_exercises(workout_id);
      CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id);
      CREATE INDEX IF NOT EXISTS idx_chats_student ON chats(student_id);
      CREATE INDEX IF NOT EXISTS idx_chats_trainer ON chats(trainer_id);
      CREATE INDEX IF NOT EXISTS idx_reviews_trainer ON reviews(trainer_id);
      CREATE INDEX IF NOT EXISTS idx_escrow_chat ON escrow_deals(chat_id);
      CREATE INDEX IF NOT EXISTS idx_escrow_hirer ON escrow_deals(hirer_id);
      CREATE INDEX IF NOT EXISTS idx_recordings_chat ON recordings(chat_id);
      CREATE INDEX IF NOT EXISTS idx_orders_owner ON orders(owner_id);
      CREATE INDEX IF NOT EXISTS idx_sanctions_company ON company_sanctions(company_id);
      CREATE INDEX IF NOT EXISTS idx_support_ticket ON support_messages(ticket_id);
      CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_key);
      CREATE INDEX IF NOT EXISTS idx_cards_user ON bank_cards(user_id);
      CREATE INDEX IF NOT EXISTS idx_card_topups_owner ON card_topups(owner_id);
    ''')
    seed_all(conn)
    conn.commit()
    conn.close()


def seed_all(conn):
    count = conn.execute('SELECT COUNT(*) AS c FROM trainers').fetchone()['c']
    if count == 0:
        now = now_ms()
        for t in load_seed('trainers.json'):
            conn.execute(
                '''INSERT INTO trainers (id, name, title, specialties, city, price, rating, reviews_count,
                   experience_years, bio, tags, color, color2, verified, reviews, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)''',
                (t['id'], t['name'], t['title'], json.dumps(t.get('specialties', []), ensure_ascii=False),
                 t.get('city', ''), t['price'], t.get('rating', 0), t.get('reviewsCount', 0),
                 t.get('experienceYears', 0), t.get('bio', ''), json.dumps(t.get('tags', []), ensure_ascii=False),
                 t.get('color', '#7c6cff'), t.get('color2', '#39d4c4'),
                 json.dumps(t.get('reviews', []), ensure_ascii=False), now),
            )
    if conn.execute('SELECT COUNT(*) AS c FROM reviews').fetchone()['c'] == 0:
        now = now_ms()
        for row in conn.execute('SELECT id, reviews FROM trainers').fetchall():
            for index, review in enumerate(parse_json_array(row['reviews'])):
                rating = max(1, min(5, int(review.get('rating') or 5)))
                conn.execute(
                    'INSERT INTO reviews (id, trainer_id, author_id, author_name, rating, text, created_at) VALUES (?, ?, \'\', ?, ?, ?, ?)',
                    (str(uuid.uuid4()), row['id'], str(review.get('author', 'Клиент'))[:80],
                     rating, str(review.get('text', ''))[:1000], now - index * 1000),
                )
    if conn.execute('SELECT COUNT(*) AS c FROM products').fetchone()['c'] == 0:
        now = now_ms()
        for p in load_seed('products.json'):
            conn.execute(
                '''INSERT INTO products (id, name, brand, category, price, old_price, rating, reviews_count,
                   description, seller, badge, sponsored, color, color2, tags, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
                (p['id'], p['name'], p['brand'], p['category'], p['price'], p.get('oldPrice', 0),
                 p.get('rating', 0), p.get('reviewsCount', 0), p.get('description', ''),
                 p.get('seller', ''), p.get('badge', ''), 1 if p.get('sponsored') else 0,
                 p.get('color', '#7c6cff'), p.get('color2', '#39d4c4'),
                 json.dumps(p.get('tags', []), ensure_ascii=False), now),
            )
    if conn.execute('SELECT COUNT(*) AS c FROM ads').fetchone()['c'] == 0:
        now = now_ms()
        for ad in load_seed('ads.json'):
            conn.execute(
                '''INSERT INTO ads (id, placement, title, subtitle, cta, category, product_id,
                   image, color, color2, priority, active, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)''',
                (ad['id'], ad['placement'], ad['title'], ad.get('subtitle', ''), ad.get('cta', 'Смотреть'),
                 ad.get('category', ''), ad.get('productId', ''), ad.get('image', ''),
                 ad.get('color', '#7c6cff'), ad.get('color2', '#39d4c4'), ad.get('priority', 0), now),
            )
    conn.execute("UPDATE products SET image = '/products/' || id || '.svg' WHERE image = '' OR image IS NULL")


# ---------- Planner ----------

def get_day_record(conn, date):
    day = conn.execute('SELECT note FROM days WHERE date = ?', (date,)).fetchone()
    if not day:
        return None
    tasks = []
    for row in conn.execute(
        'SELECT id, title, time, category, priority, done, created_at AS createdAt FROM tasks WHERE date = ? ORDER BY position, created_at', (date,)
    ).fetchall():
        tasks.append({**dict(row), 'done': bool(row['done'])})
    workouts = []
    for row in conn.execute(
        'SELECT id, title, type, duration, done, created_at AS createdAt FROM workouts WHERE date = ? ORDER BY position, created_at', (date,)
    ).fetchall():
        items = [dict(item) for item in conn.execute(
            'SELECT id, name, sets, reps, weight FROM workout_exercises WHERE workout_id = ? ORDER BY position', (row['id'],)
        ).fetchall()]
        workouts.append({'id': row['id'], 'title': row['title'], 'type': row['type'],
                         'duration': row['duration'], 'done': bool(row['done']),
                         'createdAt': row['createdAt'], 'items': items})
    return {'tasks': tasks, 'workouts': workouts, 'note': day['note']}


def get_state(conn):
    row = conn.execute("SELECT value FROM settings WHERE key = 'theme'").fetchone()
    theme = 'light' if row and row['value'] == 'light' else 'dark'
    days = {}
    for r in conn.execute('SELECT date FROM days ORDER BY date').fetchall():
        day = get_day_record(conn, r['date'])
        if day:
            days[r['date']] = day
    return {'days': days, 'theme': theme}


def save_day(conn, date, data):
    tasks = data['tasks']
    workouts = data['workouts']
    note = data['note']
    empty = not tasks and not workouts and note == ''
    conn.execute('DELETE FROM days WHERE date = ?', (date,))
    if not empty:
        conn.execute('INSERT INTO days (date, note, updated_at) VALUES (?, ?, ?)',
                     (date, note, time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime()) + 'Z'))
        for i, t in enumerate(tasks):
            conn.execute(
                'INSERT INTO tasks (id, date, title, time, category, priority, done, created_at, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                (t['id'], date, t['title'], t.get('time', ''), t['category'], t['priority'],
                 1 if t.get('done') else 0, t['createdAt'], i),
            )
        for wi, w in enumerate(workouts):
            conn.execute(
                'INSERT INTO workouts (id, date, title, type, duration, done, created_at, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                (w['id'], date, w['title'], w['type'], w.get('duration', 0),
                 1 if w.get('done') else 0, w['createdAt'], wi),
            )
            for ei, item in enumerate(w.get('items', [])):
                conn.execute(
                    'INSERT INTO workout_exercises (id, workout_id, name, sets, reps, weight, position) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    (item['id'], w['id'], item['name'], item.get('sets', ''), item.get('reps', ''),
                     item.get('weight', ''), ei),
                )
    return get_day_record(conn, date) or {'tasks': [], 'workouts': [], 'note': ''}


def delete_day(conn, date):
    cur = conn.execute('DELETE FROM days WHERE date = ?', (date,))
    return cur.rowcount > 0


def get_settings(conn):
    row = conn.execute("SELECT value FROM settings WHERE key = 'theme'").fetchone()
    return {'theme': 'light' if row and row['value'] == 'light' else 'dark'}


def save_theme(conn, theme):
    conn.execute("INSERT INTO settings (key, value) VALUES ('theme', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (theme,))
    return {'theme': theme}


# ---------- Trainers & Reviews ----------

def _trainer_reviews(conn, trainer_id):
    return [{
        'id': r['id'], 'authorId': r['authorId'] or '', 'author': r['author'],
        'rating': r['rating'], 'text': r['text'], 'createdAt': r['createdAt'],
    } for r in conn.execute(
        'SELECT id, author_id AS authorId, author_name AS author, rating, text, created_at AS createdAt FROM reviews WHERE trainer_id = ? ORDER BY created_at DESC, rowid DESC',
        (trainer_id,),
    ).fetchall()]


def _row_to_trainer(conn, row, with_reviews=True):
    if not row:
        return None
    return {
        'id': row['id'], 'name': row['name'], 'title': row['title'],
        'specialties': parse_json_array(row['specialties']), 'city': row['city'],
        'price': row['price'], 'rating': row['rating'], 'reviewsCount': row['reviews_count'],
        'experienceYears': row['experience_years'], 'bio': row['bio'],
        'tags': parse_json_array(row['tags']), 'color': row['color'], 'color2': row['color2'],
        'verified': bool(row['verified']),
        'reviews': _trainer_reviews(conn, row['id']) if with_reviews else parse_json_array(row['reviews']),
        'ownerId': row['owner_id'] or '', 'portfolio': parse_json_array(row['portfolio']),
        'promoted': bool(row['promoted']), 'promotionPlan': row['promotion_plan'] or '',
    }


def list_trainers(conn):
    rows = conn.execute('SELECT * FROM trainers ORDER BY promoted DESC, rating DESC, reviews_count DESC').fetchall()
    return [_row_to_trainer(conn, r) for r in rows]


def get_trainer(conn, trainer_id):
    row = conn.execute('SELECT * FROM trainers WHERE id = ?', (trainer_id,)).fetchone()
    return _row_to_trainer(conn, row) if row else None


def create_trainer(conn, data):
    tid = str(uuid.uuid4())
    conn.execute(
        '''INSERT INTO trainers (id, name, title, specialties, city, price, rating, reviews_count,
           experience_years, bio, tags, color, color2, verified, reviews, owner_id, portfolio,
           promoted, promotion_plan, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, 0, '[]', ?, ?, 0, '', ?)''',
        (tid, data['name'], data['title'], json.dumps(data.get('specialties', []), ensure_ascii=False),
         data.get('city', ''), data['price'], data.get('experienceYears', 0), data.get('bio', ''),
         json.dumps(data.get('tags', []), ensure_ascii=False), data.get('color', '#7c6cff'),
         data.get('color2', '#39d4c4'), data.get('ownerId', ''),
         json.dumps(data.get('portfolio', []), ensure_ascii=False), now_ms()),
    )
    return get_trainer(conn, tid)


def update_trainer(conn, trainer_id, data):
    if not conn.execute('SELECT id FROM trainers WHERE id = ?', (trainer_id,)).fetchone():
        return None
    conn.execute(
        '''UPDATE trainers SET name = ?, title = ?, specialties = ?, city = ?, price = ?,
           experience_years = ?, bio = ?, tags = ?, color = ?, color2 = ?, portfolio = ? WHERE id = ?''',
        (data['name'], data['title'], json.dumps(data.get('specialties', []), ensure_ascii=False),
         data.get('city', ''), data['price'], data.get('experienceYears', 0), data.get('bio', ''),
         json.dumps(data.get('tags', []), ensure_ascii=False), data.get('color', '#7c6cff'),
         data.get('color2', '#39d4c4'), json.dumps(data.get('portfolio', []), ensure_ascii=False), trainer_id),
    )
    return get_trainer(conn, trainer_id)


def promote_trainer(conn, trainer_id, plan):
    if not conn.execute('SELECT id FROM trainers WHERE id = ?', (trainer_id,)).fetchone():
        return None
    conn.execute('UPDATE trainers SET promoted = ?, promotion_plan = ? WHERE id = ?',
                 (1 if plan else 0, plan or '', trainer_id))
    return get_trainer(conn, trainer_id)


def add_trainer_review(conn, trainer_id, data):
    trainer = conn.execute('SELECT * FROM trainers WHERE id = ?', (trainer_id,)).fetchone()
    if not trainer:
        return {'error': 'not_found'}
    if data.get('authorId') and conn.execute(
        'SELECT id FROM reviews WHERE trainer_id = ? AND author_id = ?', (trainer_id, data['authorId'])
    ).fetchone():
        return {'error': 'duplicate'}
    rid = str(uuid.uuid4())
    now = now_ms()
    conn.execute(
        'INSERT INTO reviews (id, trainer_id, author_id, author_name, rating, text, confirmed_real, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        (rid, trainer_id, data.get('authorId', ''), data['authorName'], data['rating'], data['text'],
         1 if data.get('confirmedReal') else 0, now),
    )
    count = int(trainer['reviews_count'] or 0)
    current = float(trainer['rating'] or 0)
    next_count = count + 1
    next_rating = round((current * count + data['rating']) / next_count, 1)
    conn.execute('UPDATE trainers SET rating = ?, reviews_count = ? WHERE id = ?', (next_rating, next_count, trainer_id))
    return {'review': {'id': rid, 'authorId': data.get('authorId', ''), 'author': data['authorName'],
                       'rating': data['rating'], 'text': data['text'], 'createdAt': now},
            'trainer': get_trainer(conn, trainer_id)}


# ---------- Wallet, escrow, loyalty ----------

def ensure_wallet(conn, owner_id, owner_name=''):
    row = conn.execute('SELECT * FROM wallets WHERE owner_id = ?', (owner_id,)).fetchone()
    if row:
        if owner_name and row['owner_name'] != owner_name:
            conn.execute('UPDATE wallets SET owner_name = ?, updated_at = ? WHERE owner_id = ?', (owner_name, now_ms(), owner_id))
            return conn.execute('SELECT * FROM wallets WHERE owner_id = ?', (owner_id,)).fetchone()
        return row
    conn.execute('INSERT INTO wallets (owner_id, owner_name, balance, updated_at) VALUES (?, ?, 0, ?)',
                 (owner_id, owner_name, now_ms()))
    return conn.execute('SELECT * FROM wallets WHERE owner_id = ?', (owner_id,)).fetchone()


def get_wallet(conn, owner_id, owner_name=''):
    row = ensure_wallet(conn, owner_id, owner_name)
    return {'ownerId': row['owner_id'], 'ownerName': row['owner_name'] or owner_name,
            'balance': int(row['balance'] or 0), 'bonusBalance': int(row['bonus_balance'] or 0)}


def top_up_wallet(conn, owner_id, owner_name, amount):
    ensure_wallet(conn, owner_id, owner_name)
    conn.execute(
        "UPDATE wallets SET balance = balance + ?, updated_at = ?, owner_name = CASE WHEN ? <> '' THEN ? ELSE owner_name END WHERE owner_id = ?",
        (amount, now_ms(), owner_name, owner_name, owner_id),
    )
    return get_wallet(conn, owner_id, owner_name)


def add_bonus(conn, owner_id, owner_name, amount):
    if not amount or amount <= 0:
        return get_wallet(conn, owner_id, owner_name)
    ensure_wallet(conn, owner_id, owner_name)
    conn.execute(
        "UPDATE wallets SET bonus_balance = bonus_balance + ?, updated_at = ?, owner_name = CASE WHEN ? <> '' THEN ? ELSE owner_name END WHERE owner_id = ?",
        (round(amount), now_ms(), owner_name, owner_name, owner_id),
    )
    return get_wallet(conn, owner_id, owner_name)


def get_trainer_loyalty(conn, trainer_id):
    trainer = get_trainer(conn, trainer_id)
    if not trainer:
        return None
    row = conn.execute(
        "SELECT MAX(amount) AS maxAmount FROM escrow_deals WHERE trainer_id = ? AND hirer_kind = 'company' AND status <> 'refunded'",
        (trainer_id,),
    ).fetchone()
    qualifying = int(row['maxAmount'] or 0) if row else 0
    threshold = trainer['price'] * 10
    active = qualifying > threshold
    discount = 0
    if active:
        if qualifying >= trainer['price'] * 40:
            discount = 5
        elif qualifying >= trainer['price'] * 25:
            discount = 2
        else:
            discount = 1.2
    wallet = get_wallet(conn, f'trainer:{trainer_id}', trainer['name'])
    return {'trainerId': trainer_id, 'active': active, 'discountPercent': discount,
            'bonusBalance': wallet['bonusBalance'], 'qualifyingAmount': qualifying,
            'threshold': threshold, 'maxPromotion': active, 'annualBonus': active}


def _row_to_escrow(row):
    if not row:
        return None
    return {
        'id': row['id'], 'chatId': row['chat_id'], 'hirerId': row['hirer_id'],
        'hirerName': row['hirer_name'], 'hirerKind': row['hirer_kind'],
        'trainerId': row['trainer_id'], 'trainerName': row['trainer_name'] or 'Тренер',
        'trainerTitle': row['trainer_title'] or '', 'title': row['title'],
        'amount': int(row['amount'] or 0), 'status': row['status'],
        'honestyConfirmed': bool(row['honesty_confirmed']), 'declaration': row['declaration'] or '',
        'createdAt': row['created_at'], 'updatedAt': row['updated_at'],
        'releasedAt': row['released_at'], 'refundedAt': row['refunded_at'],
    }


ESCROW_SELECT = '''SELECT e.*, t.name AS trainer_name, t.title AS trainer_title
 FROM escrow_deals e LEFT JOIN trainers t ON t.id = e.trainer_id'''


def list_escrow_for_chat(conn, chat_id):
    return [_row_to_escrow(r) for r in conn.execute(ESCROW_SELECT + ' WHERE e.chat_id = ? ORDER BY e.created_at DESC', (chat_id,)).fetchall()]


def list_escrow_for_hirer(conn, hirer_id):
    return [_row_to_escrow(r) for r in conn.execute(ESCROW_SELECT + ' WHERE e.hirer_id = ? ORDER BY e.created_at DESC', (hirer_id,)).fetchall()]


def get_escrow_deal(conn, deal_id):
    row = conn.execute(ESCROW_SELECT + ' WHERE e.id = ?', (deal_id,)).fetchone()
    return _row_to_escrow(row) if row else None


class InsufficientFunds(Exception):
    pass


def create_escrow_deal(conn, chat_id, hirer_id, hirer_name, hirer_kind, trainer_id, title, amount,
                        honesty_confirmed=False, declaration=''):
    ensure_wallet(conn, hirer_id, hirer_name)
    wallet = conn.execute('SELECT balance FROM wallets WHERE owner_id = ?', (hirer_id,)).fetchone()
    if int(wallet['balance'] or 0) < amount:
        raise InsufficientFunds()
    now = now_ms()
    conn.execute(
        "UPDATE wallets SET balance = balance - ?, updated_at = ?, owner_name = CASE WHEN ? <> '' THEN ? ELSE owner_name END WHERE owner_id = ?",
        (amount, now, hirer_name, hirer_name, hirer_id),
    )
    did = str(uuid.uuid4())
    conn.execute(
        '''INSERT INTO escrow_deals (id, chat_id, hirer_id, hirer_name, hirer_kind, trainer_id,
           title, amount, status, honesty_confirmed, declaration, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'held', ?, ?, ?, ?)''',
        (did, chat_id, hirer_id, hirer_name, hirer_kind, trainer_id, title, amount,
         1 if honesty_confirmed else 0, declaration, now, now),
    )
    return get_escrow_deal(conn, did)


def submit_escrow_deal(conn, deal_id):
    row = conn.execute('SELECT * FROM escrow_deals WHERE id = ?', (deal_id,)).fetchone()
    if not row:
        return {'error': 'not_found'}
    if row['status'] in ('released', 'refunded'):
        return {'error': 'invalid_state'}
    if row['status'] == 'held':
        conn.execute("UPDATE escrow_deals SET status = 'awaiting_confirmation', updated_at = ? WHERE id = ?", (now_ms(), deal_id))
    return {'deal': get_escrow_deal(conn, deal_id)}


def release_escrow_deal(conn, deal_id):
    row = conn.execute('SELECT * FROM escrow_deals WHERE id = ?', (deal_id,)).fetchone()
    if not row:
        return {'error': 'not_found'}
    if row['status'] == 'released':
        return {'deal': get_escrow_deal(conn, deal_id)}
    if row['status'] == 'refunded':
        return {'error': 'invalid_state'}
    now = now_ms()
    trainer = conn.execute('SELECT name FROM trainers WHERE id = ?', (row['trainer_id'],)).fetchone()
    owner = f"trainer:{row['trainer_id']}"
    ensure_wallet(conn, owner, trainer['name'] if trainer else 'Тренер')
    conn.execute('UPDATE wallets SET balance = balance + ?, updated_at = ? WHERE owner_id = ?', (row['amount'], now, owner))
    conn.execute("UPDATE escrow_deals SET status = 'released', updated_at = ?, released_at = ? WHERE id = ?", (now, now, deal_id))
    return {'deal': get_escrow_deal(conn, deal_id)}


def refund_escrow_deal(conn, deal_id):
    row = conn.execute('SELECT * FROM escrow_deals WHERE id = ?', (deal_id,)).fetchone()
    if not row:
        return {'error': 'not_found'}
    if row['status'] == 'refunded':
        return {'deal': get_escrow_deal(conn, deal_id)}
    if row['status'] == 'released':
        return {'error': 'invalid_state'}
    now = now_ms()
    ensure_wallet(conn, row['hirer_id'], row['hirer_name'])
    conn.execute('UPDATE wallets SET balance = balance + ?, updated_at = ? WHERE owner_id = ?', (row['amount'], now, row['hirer_id']))
    conn.execute("UPDATE escrow_deals SET status = 'refunded', updated_at = ?, refunded_at = ? WHERE id = ?", (now, now, deal_id))
    return {'deal': get_escrow_deal(conn, deal_id)}


# ---------- Chats, messages, recordings ----------

def get_chat_row(conn, chat_id):
    return conn.execute('SELECT * FROM chats WHERE id = ?', (chat_id,)).fetchone()


def ensure_chat(conn, student_id, student_name, trainer_id, client_kind='student'):
    existing = conn.execute('SELECT * FROM chats WHERE student_id = ? AND trainer_id = ?', (student_id, trainer_id)).fetchone()
    if existing:
        if student_name and existing['student_name'] != student_name:
            conn.execute('UPDATE chats SET student_name = ? WHERE id = ?', (student_name, existing['id']))
        if client_kind and existing['client_kind'] != client_kind:
            conn.execute('UPDATE chats SET client_kind = ? WHERE id = ?', (client_kind, existing['id']))
        return get_chat_row(conn, existing['id'])
    cid = str(uuid.uuid4())
    now = now_ms()
    conn.execute(
        '''INSERT INTO chats (id, student_id, student_name, trainer_id, created_at, updated_at,
           student_last_read, trainer_last_read, client_kind) VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)''',
        (cid, student_id, student_name or ('Компания' if client_kind == 'company' else 'Ученик'),
         trainer_id, now, now, client_kind),
    )
    return get_chat_row(conn, cid)


def _chat_summary(conn, row):
    trainer = conn.execute('SELECT name, title, color, color2 FROM trainers WHERE id = ?', (row['trainer_id'],)).fetchone()
    last = conn.execute('SELECT text, kind, sender, created_at FROM messages WHERE chat_id = ? ORDER BY rowid DESC LIMIT 1', (row['id'],)).fetchone()
    return {
        'id': row['id'], 'studentId': row['student_id'], 'studentName': row['student_name'],
        'clientKind': row['client_kind'] or 'student', 'trainerId': row['trainer_id'],
        'trainerName': trainer['name'] if trainer else 'Тренер',
        'trainerTitle': trainer['title'] if trainer else '',
        'trainerColor': trainer['color'] if trainer else '#7c6cff',
        'trainerColor2': trainer['color2'] if trainer else '#39d4c4',
        'lastMessage': last['text'] if last else '', 'lastMessageKind': last['kind'] if last else 'text',
        'lastMessageSender': last['sender'] if last else '',
        'lastMessageAt': last['created_at'] if last else row['updated_at'],
        'createdAt': row['created_at'], 'updatedAt': row['updated_at'],
    }


def list_chats_for_student(conn, student_id):
    result = []
    for row in conn.execute('SELECT * FROM chats WHERE student_id = ? ORDER BY updated_at DESC', (student_id,)).fetchall():
        unread = conn.execute(
            "SELECT COUNT(*) AS count FROM messages WHERE chat_id = ? AND sender = 'trainer' AND rowid > ?",
            (row['id'], row['student_last_read'] or 0),
        ).fetchone()['count']
        result.append({**_chat_summary(conn, row), 'unread': int(unread or 0)})
    return result


def list_chats_for_trainer(conn, trainer_id):
    result = []
    for row in conn.execute('SELECT * FROM chats WHERE trainer_id = ? ORDER BY updated_at DESC', (trainer_id,)).fetchall():
        unread = conn.execute(
            "SELECT COUNT(*) AS count FROM messages WHERE chat_id = ? AND sender = 'student' AND rowid > ?",
            (row['id'], row['trainer_last_read'] or 0),
        ).fetchone()['count']
        result.append({**_chat_summary(conn, row), 'unread': int(unread or 0)})
    return result


def add_message(conn, chat_id, sender, text, kind='text', recording_id='', payload=''):
    mid = str(uuid.uuid4())
    now = now_ms()
    conn.execute(
        'INSERT INTO messages (id, chat_id, sender, text, kind, recording_id, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        (mid, chat_id, sender, text, kind, recording_id, payload, now),
    )
    conn.execute('UPDATE chats SET updated_at = ? WHERE id = ?', (now, chat_id))
    return {'id': mid, 'chatId': chat_id, 'sender': sender, 'text': text, 'kind': kind,
            'recordingId': recording_id or '', 'payload': payload or '', 'createdAt': now}


def _row_to_recording(row):
    if not row:
        return None
    return {
        'id': row['id'], 'chatId': row['chat_id'], 'uploader': row['uploader'],
        'title': row['title'], 'mimeType': row['mime_type'], 'fileName': row['file_name'],
        'size': row['size'], 'durationMs': row['duration_ms'],
        'kind': 'voice' if row['kind'] == 'voice' else 'recording',
        'createdAt': row['created_at'], 'url': f"/api/recordings/{row['id']}",
    }


def create_recording(conn, rec_id, chat_id, uploader, title, mime_type, file_name, size, duration_ms, kind='recording'):
    conn.execute(
        '''INSERT INTO recordings (id, chat_id, uploader, title, mime_type, file_name, size, duration_ms, kind, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
        (rec_id, chat_id, uploader, title, mime_type, file_name, size, duration_ms,
         'voice' if kind == 'voice' else 'recording', now_ms()),
    )
    return _row_to_recording(conn.execute('SELECT * FROM recordings WHERE id = ?', (rec_id,)).fetchone())


def get_recording(conn, rec_id):
    return _row_to_recording(conn.execute('SELECT * FROM recordings WHERE id = ?', (rec_id,)).fetchone())


def list_recordings_for_chat(conn, chat_id):
    return [_row_to_recording(r) for r in conn.execute('SELECT * FROM recordings WHERE chat_id = ? ORDER BY created_at ASC', (chat_id,)).fetchall()]


def count_recordings_for_chat(conn, chat_id):
    row = conn.execute("SELECT COUNT(*) AS c FROM recordings WHERE chat_id = ? AND kind = 'recording'", (chat_id,)).fetchone()
    return int(row['c'] or 0)


def get_chat_details(conn, chat_id):
    row = get_chat_row(conn, chat_id)
    if not row:
        return None
    trainer = get_trainer(conn, row['trainer_id'])
    messages = [{
        'id': m['id'], 'chatId': m['chat_id'], 'sender': m['sender'], 'text': m['text'],
        'kind': m['kind'], 'recordingId': m['recording_id'] or '', 'payload': m['payload'] or '',
        'createdAt': m['created_at'],
    } for m in conn.execute(
        'SELECT id, chat_id, sender, text, kind, recording_id, payload, created_at FROM messages WHERE chat_id = ? ORDER BY rowid', (chat_id,)
    ).fetchall()]
    return {'chat': {**_chat_summary(conn, row), 'unread': 0}, 'trainer': trainer,
            'messages': messages, 'escrow': list_escrow_for_chat(conn, chat_id),
            'recordings': list_recordings_for_chat(conn, chat_id)}


def mark_chat_read(conn, chat_id, role):
    if not get_chat_row(conn, chat_id):
        return False
    row = conn.execute('SELECT COALESCE(MAX(rowid), 0) AS maxRow FROM messages WHERE chat_id = ?', (chat_id,)).fetchone()
    value = int(row['maxRow'] or 0)
    if role == 'student':
        conn.execute('UPDATE chats SET student_last_read = ? WHERE id = ?', (value, chat_id))
    else:
        conn.execute('UPDATE chats SET trainer_last_read = ? WHERE id = ?', (value, chat_id))
    return True


# ---------- Products, orders, ads ----------

def _row_to_product(row):
    if not row:
        return None
    return {
        'id': row['id'], 'name': row['name'], 'brand': row['brand'], 'category': row['category'],
        'price': row['price'], 'oldPrice': row['old_price'], 'rating': row['rating'],
        'reviewsCount': row['reviews_count'], 'description': row['description'],
        'seller': row['seller'], 'badge': row['badge'], 'sponsored': bool(row['sponsored']),
        'color': row['color'], 'color2': row['color2'], 'tags': parse_json_array(row['tags']),
        'image': row['image'] or f"/products/{row['id']}.svg",
    }


def list_products(conn):
    return [_row_to_product(r) for r in conn.execute('SELECT * FROM products ORDER BY sponsored DESC, rating DESC, reviews_count DESC').fetchall()]


def get_product(conn, product_id):
    row = conn.execute('SELECT * FROM products WHERE id = ?', (product_id,)).fetchone()
    return _row_to_product(row) if row else None


def _row_to_order(row):
    if not row:
        return None
    return {
        'id': row['id'], 'ownerId': row['owner_id'], 'ownerName': row['owner_name'],
        'productId': row['product_id'], 'productName': row['product_name'],
        'amount': row['amount'], 'status': row['status'],
        'paymentMethod': row['payment_method'] or 'wallet',
        'discountPercent': float(row['discount_percent'] or 0),
        'bonusUsed': int(row['bonus_used'] or 0), 'createdAt': row['created_at'],
    }


def list_orders_for_owner(conn, owner_id):
    return [_row_to_order(r) for r in conn.execute('SELECT * FROM orders WHERE owner_id = ? ORDER BY created_at DESC', (owner_id,)).fetchall()]


def create_order(conn, owner_id, owner_name, product_id, use_bonus=False):
    product = get_product(conn, product_id)
    if not product:
        return {'error': 'product_not_found'}
    discount = 0
    if owner_id.startswith('trainer:'):
        loyalty = get_trainer_loyalty(conn, owner_id[len('trainer:'):])
        if loyalty and loyalty['active']:
            discount = loyalty['discountPercent']
    final_price = max(1, round(product['price'] * (1 - discount / 100)))
    ensure_wallet(conn, owner_id, owner_name)
    wallet = conn.execute('SELECT balance, bonus_balance FROM wallets WHERE owner_id = ?', (owner_id,)).fetchone()
    now = now_ms()
    method = 'bonus' if use_bonus else 'wallet'
    if use_bonus:
        if int(wallet['bonus_balance'] or 0) < final_price:
            return {'error': 'insufficient_bonus'}
        conn.execute('UPDATE wallets SET bonus_balance = bonus_balance - ?, updated_at = ? WHERE owner_id = ?', (final_price, now, owner_id))
    else:
        if int(wallet['balance'] or 0) < final_price:
            return {'error': 'insufficient_funds'}
        conn.execute(
            "UPDATE wallets SET balance = balance - ?, updated_at = ?, owner_name = CASE WHEN ? <> '' THEN ? ELSE owner_name END WHERE owner_id = ?",
            (final_price, now, owner_name, owner_name, owner_id),
        )
    oid = str(uuid.uuid4())
    conn.execute(
        '''INSERT INTO orders (id, owner_id, owner_name, product_id, product_name, amount, status,
           payment_method, discount_percent, bonus_used, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, ?)''',
        (oid, owner_id, owner_name, product['id'], product['name'], final_price, method, discount,
         final_price if use_bonus else 0, now),
    )
    order = _row_to_order(conn.execute('SELECT * FROM orders WHERE id = ?', (oid,)).fetchone())
    return {'order': order, 'wallet': get_wallet(conn, owner_id, owner_name)}


def list_ads(conn, placement=''):
    if placement:
        rows = conn.execute('SELECT * FROM ads WHERE active = 1 AND placement = ? ORDER BY priority, created_at', (placement,)).fetchall()
    else:
        rows = conn.execute('SELECT * FROM ads WHERE active = 1 ORDER BY placement, priority').fetchall()
    return [{
        'id': r['id'], 'placement': r['placement'], 'title': r['title'],
        'subtitle': r['subtitle'], 'cta': r['cta'], 'category': r['category'],
        'productId': r['product_id'], 'image': r['image'], 'color': r['color'], 'color2': r['color2'],
    } for r in rows]


# ---------- Auth ----------

def _hash_password(password):
    salt = secrets.token_hex(16)
    digest = hashlib.scrypt(password.encode(), salt=salt.encode(), n=16384, r=8, p=1, dklen=64).hex()
    return f'{salt}:{digest}'


def _verify_password(password, stored):
    try:
        salt, digest = stored.split(':', 1)
        candidate = hashlib.scrypt(password.encode(), salt=salt.encode(), n=16384, r=8, p=1, dklen=64).hex()
        return secrets.compare_digest(candidate, digest)
    except Exception:
        return False


def user_to_profile(row):
    if not row:
        return None
    profile = {
        'mode': row['mode'] if row['mode'] in ('student', 'trainer', 'company') else 'student',
        'studentId': row['student_id'] or row['id'],
        'studentName': row['student_name'] or row['name'] or 'Ученик',
    }
    if row['trainer_id']:
        profile['trainerId'] = row['trainer_id']
        profile['trainerName'] = row['trainer_name'] or 'Тренер'
        profile['trainerColor'] = row['trainer_color'] or '#7c6cff'
        profile['trainerColor2'] = row['trainer_color2'] or '#39d4c4'
    if row['company_id']:
        profile['companyId'] = row['company_id']
    if row['company_name']:
        profile['companyName'] = row['company_name']
    return profile


def _user_payload(row):
    return {'user': {'id': row['id'], 'email': row['email'], 'name': row['name'], 'role': row['role']},
            'profile': user_to_profile(row)}


def register_user(conn, name, email, password, role, company_name):
    if conn.execute('SELECT id FROM users WHERE email = ?', (email.lower(),)).fetchone():
        return {'error': 'email_exists'}
    uid = str(uuid.uuid4())
    now = now_ms()
    trainer_id = trainer_name = ''
    color, color2 = '#7c6cff', '#39d4c4'
    if role == 'trainer':
        trainer = create_trainer(conn, {
            'name': name, 'title': 'Тренер', 'specialties': ['strength'], 'city': 'Онлайн',
            'price': 2500, 'experienceYears': 1, 'bio': '', 'tags': [], 'color': color,
            'color2': color2, 'portfolio': [], 'ownerId': f'user:{uid}',
        })
        trainer_id, trainer_name = trainer['id'], trainer['name']
        color, color2 = trainer['color'], trainer['color2']
    conn.execute(
        '''INSERT INTO users (id, email, password_hash, name, role, mode, student_id, student_name,
           trainer_id, trainer_name, trainer_color, trainer_color2, company_id, company_name, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
        (uid, email.lower(), _hash_password(password), name, role, role, uid, name,
         trainer_id, trainer_name, color, color2,
         uid if role == 'company' else '',
         (company_name or name) if role == 'company' else '', now),
    )
    row = conn.execute('SELECT * FROM users WHERE id = ?', (uid,)).fetchone()
    return {'user': _user_payload(row)}


def authenticate_user(conn, email, password):
    row = conn.execute('SELECT * FROM users WHERE email = ?', (email.lower(),)).fetchone()
    if not row or not _verify_password(password, row['password_hash']):
        return {'error': 'invalid_credentials'}
    return {'user': _user_payload(row)}


def create_session(conn, user_id):
    token = secrets.token_hex(32)
    now = now_ms()
    conn.execute('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
                 (token, user_id, now, now + 90 * 24 * 3600 * 1000))
    return token


def get_session_user(conn, token):
    if not token:
        return None
    return conn.execute(
        'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?',
        (token, now_ms()),
    ).fetchone()


def delete_session(conn, token):
    if token:
        conn.execute('DELETE FROM sessions WHERE token = ?', (token,))


def get_user_payload(conn, user_id):
    row = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    return _user_payload(row) if row else None


def update_user_profile(conn, user_id, data):
    row = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    if not row:
        return None
    company_id = (row['company_id'] or row['id']) if data['mode'] == 'company' else row['company_id']
    conn.execute(
        '''UPDATE users SET mode = ?, student_name = ?, trainer_id = ?, trainer_name = ?,
           trainer_color = ?, trainer_color2 = ?, company_id = ?, company_name = ? WHERE id = ?''',
        (data['mode'], data.get('studentName') or row['student_name'] or row['name'],
         data.get('trainerId', ''), data.get('trainerName', ''),
         data.get('trainerColor', '#7c6cff'), data.get('trainerColor2', '#39d4c4'),
         company_id or '', data.get('companyName') or row['company_name'] or '', user_id),
    )
    return get_user_payload(conn, user_id)


# ---------- Support ----------

def _support_messages(conn, ticket_id):
    return [{'id': r['id'], 'ticketId': r['ticket_id'], 'sender': r['sender'], 'text': r['text'], 'createdAt': r['created_at']}
            for r in conn.execute('SELECT * FROM support_messages WHERE ticket_id = ? ORDER BY rowid ASC', (ticket_id,)).fetchall()]


def _support_ticket(conn, row):
    if not row:
        return None
    return {'id': row['id'], 'userKey': row['user_key'], 'userRole': row['user_role'],
            'userName': row['user_name'], 'status': row['status'],
            'createdAt': row['created_at'], 'updatedAt': row['updated_at'],
            'messages': _support_messages(conn, row['id'])}


def get_support_ticket_for_user(conn, user_key):
    row = conn.execute('SELECT * FROM support_tickets WHERE user_key = ?', (user_key,)).fetchone()
    return _support_ticket(conn, row)


def get_support_ticket_by_id(conn, ticket_id):
    row = conn.execute('SELECT * FROM support_tickets WHERE id = ?', (ticket_id,)).fetchone()
    return _support_ticket(conn, row)


def ensure_support_ticket(conn, user_key, user_role, user_name):
    row = conn.execute('SELECT * FROM support_tickets WHERE user_key = ?', (user_key,)).fetchone()
    if row:
        if user_name and row['user_name'] != user_name:
            conn.execute('UPDATE support_tickets SET user_name = ? WHERE id = ?', (user_name, row['id']))
            row = conn.execute('SELECT * FROM support_tickets WHERE id = ?', (row['id'],)).fetchone()
        return row
    tid = str(uuid.uuid4())
    now = now_ms()
    role = user_role if user_role in ('client', 'employee', 'company') else 'client'
    conn.execute(
        "INSERT INTO support_tickets (id, user_key, user_role, user_name, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'open', ?, ?)",
        (tid, user_key, role, user_name or 'Пользователь', now, now),
    )
    conn.execute(
        "INSERT INTO support_messages (id, ticket_id, sender, text, created_at) VALUES (?, ?, 'support', ?, ?)",
        (str(uuid.uuid4()), tid,
         'Здравствуйте! Это служба поддержки «Денник». Мы получили ваше обращение и ответим как можно быстрее.', now),
    )
    return conn.execute('SELECT * FROM support_tickets WHERE id = ?', (tid,)).fetchone()


def add_support_message(conn, ticket_id, sender, text):
    if not conn.execute('SELECT id FROM support_tickets WHERE id = ?', (ticket_id,)).fetchone():
        return None
    mid = str(uuid.uuid4())
    now = now_ms()
    safe = 'support' if sender == 'support' else 'user'
    conn.execute('INSERT INTO support_messages (id, ticket_id, sender, text, created_at) VALUES (?, ?, ?, ?, ?)',
                 (mid, ticket_id, safe, text, now))
    conn.execute('UPDATE support_tickets SET updated_at = ?, status = ? WHERE id = ?',
                 (now, 'answered' if safe == 'support' else 'open', ticket_id))
    return {'id': mid, 'ticketId': ticket_id, 'sender': safe, 'text': text, 'createdAt': now}


def list_support_tickets(conn):
    result = []
    for row in conn.execute('SELECT * FROM support_tickets ORDER BY updated_at DESC').fetchall():
        ticket = _support_ticket(conn, row)
        last = ticket['messages'][-1] if ticket['messages'] else None
        result.append({**ticket, 'lastMessage': last['text'] if last else '',
                       'lastSender': last['sender'] if last else '',
                       'lastMessageAt': last['createdAt'] if last else row['updated_at'],
                       'messageCount': len(ticket['messages'])})
    return result


def list_support_contacts(conn):
    contacts = {}
    def add(key, role, name, subtitle=''):
        if key and name and key not in contacts:
            contacts[key] = {'userKey': key, 'userRole': role, 'userName': name, 'subtitle': subtitle}
    for t in conn.execute('SELECT id, name, title FROM trainers ORDER BY name').fetchall():
        add(f"trainer:{t['id']}", 'employee', t['name'], t['title'])
    for u in conn.execute('SELECT * FROM users ORDER BY created_at DESC').fetchall():
        if u['role'] == 'company':
            add(f"company:{u['company_id'] or u['id']}", 'company', u['company_name'] or u['name'], 'Компания')
        elif u['role'] == 'student':
            add(f"student:{u['student_id'] or u['id']}", 'client', u['student_name'] or u['name'], 'Клиент')
    for c in conn.execute("SELECT DISTINCT student_id AS id, student_name AS name FROM chats WHERE client_kind = 'student'").fetchall():
        add(f"student:{c['id']}", 'client', c['name'] or 'Клиент', 'Клиент')
    for c in conn.execute("SELECT DISTINCT student_id AS id, student_name AS name FROM chats WHERE client_kind = 'company'").fetchall():
        add(f"company:{c['id']}", 'company', c['name'] or 'Компания', 'Компания')
    for d in conn.execute('SELECT DISTINCT hirer_id, hirer_name, hirer_kind FROM escrow_deals').fetchall():
        add(d['hirer_id'], 'company' if d['hirer_kind'] == 'company' else 'client',
            d['hirer_name'], 'Компания' if d['hirer_kind'] == 'company' else 'Клиент')
    return list(contacts.values())


# ---------- Sanctions ----------

def _row_to_sanction(row):
    if not row:
        return None
    return {'id': row['id'], 'companyId': row['company_id'], 'companyName': row['company_name'],
            'reason': row['reason'], 'violationType': row['violation_type'] or 'evasion',
            'multiplier': int(row['multiplier'] or 1), 'fine': row['fine'], 'damages': row['damages'],
            'status': row['status'], 'createdAt': row['created_at'], 'banned': row['status'] == 'active'}


def list_company_sanctions(conn, company_id):
    return [_row_to_sanction(r) for r in conn.execute(
        'SELECT * FROM company_sanctions WHERE company_id = ? ORDER BY created_at DESC', (company_id,)
    ).fetchall()]


def get_active_company_sanction(conn, company_id):
    row = conn.execute(
        "SELECT * FROM company_sanctions WHERE company_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1",
        (company_id,),
    ).fetchone()
    return _row_to_sanction(row) if row else None


def create_company_sanction(conn, company_id, company_name, reason, violation_type='evasion'):
    count = int(conn.execute('SELECT COUNT(*) AS c FROM company_sanctions WHERE company_id = ?', (company_id,)).fetchone()['c'])
    base = min(10_000_000, 1_000_000 + count * 2_000_000)
    multiplier = 15 if violation_type == 'refusal' else 1
    fine = min(150_000_000, base * multiplier)
    damages = min(5_000_000, 500_000 + count * 500_000)
    sid = str(uuid.uuid4())
    conn.execute(
        '''INSERT INTO company_sanctions (id, company_id, company_name, reason, violation_type, multiplier,
           fine, damages, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)''',
        (sid, company_id, company_name or 'Компания', reason,
         'refusal' if violation_type == 'refusal' else 'evasion', multiplier, fine, damages, now_ms()),
    )
    return _row_to_sanction(conn.execute('SELECT * FROM company_sanctions WHERE id = ?', (sid,)).fetchone())


# ---------- Notifications ----------

def create_notification(conn, user_key, ntype, title, text='', data=None):
    if not user_key:
        return None
    nid = str(uuid.uuid4())
    now = now_ms()
    payload = json.dumps(data or {}, ensure_ascii=False)
    conn.execute(
        'INSERT INTO notifications (id, user_key, type, title, text, data, read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
        (nid, user_key, ntype, title, text[:500], payload, now),
    )
    return {'id': nid, 'userKey': user_key, 'type': ntype, 'title': title,
            'text': text[:500], 'data': data or {}, 'read': False, 'createdAt': now}


def list_notifications(conn, user_key):
    rows = conn.execute(
        'SELECT * FROM notifications WHERE user_key = ? ORDER BY created_at DESC, rowid DESC LIMIT 60',
        (user_key,),
    ).fetchall()
    items = []
    for row in rows:
        try:
            data = json.loads(row['data'] or '{}')
        except Exception:
            data = {}
        items.append({'id': row['id'], 'userKey': row['user_key'], 'type': row['type'],
                      'title': row['title'], 'text': row['text'], 'data': data,
                      'read': bool(row['read']), 'createdAt': row['created_at']})
    unread = int(conn.execute('SELECT COUNT(*) AS c FROM notifications WHERE user_key = ? AND read = 0', (user_key,)).fetchone()['c'])
    return {'notifications': items, 'unreadCount': unread}


def mark_notification_read(conn, notification_id, user_key):
    cur = conn.execute('UPDATE notifications SET read = 1 WHERE id = ? AND user_key = ?', (notification_id, user_key))
    return cur.rowcount > 0


def mark_all_notifications_read(conn, user_key):
    conn.execute('UPDATE notifications SET read = 1 WHERE user_key = ? AND read = 0', (user_key,))
    return True


# ---------- Bank cards (owner-only encrypted requisites) ----------

CARD_SECRET = os.environ.get('CARD_SECRET', 'dennik-local-card-secret').encode()


def _card_keystream(nonce, length):
    out = b''
    counter = 0
    while len(out) < length:
        out += hmac.new(CARD_SECRET, f'{nonce}:{counter}'.encode(), hashlib.sha256).digest()
        counter += 1
    return out[:length]


def encrypt_card_number(number):
    raw = str(number).encode()
    nonce = secrets.token_hex(12)
    keystream = _card_keystream(nonce, len(raw))
    encrypted = bytes(a ^ b for a, b in zip(raw, keystream))
    return nonce + ':' + base64.urlsafe_b64encode(encrypted).decode()


def decrypt_card_number(token):
    try:
        nonce, data = str(token).split(':', 1)
        raw = base64.urlsafe_b64decode(data.encode())
        keystream = _card_keystream(nonce, len(raw))
        return bytes(a ^ b for a, b in zip(raw, keystream)).decode()
    except Exception:
        return ''


def mask_card_number(number):
    digits = ''.join(ch for ch in str(number or '') if ch.isdigit())
    return '•••• •••• •••• ' + digits[-4:]


def _row_to_card(row):
    if not row:
        return None
    return {
        'id': row['id'], 'bankId': row['bank_id'], 'bankName': row['bank_name'],
        'holder': row['holder'], 'expiry': row['expiry'], 'label': row['label'] or '',
        'last4': row['last4'] or '', 'number': mask_card_number(row['last4']),
        'maskedNumber': '•••• •••• •••• ' + (row['last4'] or ''),
        'createdAt': row['created_at'],
    }


def list_user_cards(conn, user_id):
    rows = conn.execute('SELECT * FROM bank_cards WHERE user_id = ? ORDER BY created_at DESC, rowid DESC', (user_id,)).fetchall()
    return [_row_to_card(r) for r in rows]


def add_user_card(conn, user_id, data):
    cid = str(uuid.uuid4())
    digits = ''.join(ch for ch in str(data['number']) if ch.isdigit())
    last4 = digits[-4:]
    conn.execute(
        'INSERT INTO bank_cards (id, user_id, bank_id, bank_name, holder, number_enc, expiry, label, last4, created_at) '
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        (cid, user_id, data['bankId'], data.get('bankName') or data['bankId'], data['holder'],
         encrypt_card_number(digits), data['expiry'], data.get('label', ''), last4, now_ms()),
    )
    return _row_to_card(conn.execute('SELECT * FROM bank_cards WHERE id = ?', (cid,)).fetchone())


def get_owned_card_row(conn, user_id, card_id):
    return conn.execute('SELECT * FROM bank_cards WHERE id = ? AND user_id = ?', (card_id, user_id)).fetchone()


def delete_user_card(conn, user_id, card_id):
    cur = conn.execute('DELETE FROM bank_cards WHERE id = ? AND user_id = ?', (card_id, user_id))
    return cur.rowcount > 0


def top_up_with_card(conn, owner_id, owner_name, amount, bank_id, bank_name, last4):
    wallet = top_up_wallet(conn, owner_id, owner_name, amount)
    pid = str(uuid.uuid4())
    now = now_ms()
    conn.execute(
        "INSERT INTO card_topups (id, owner_id, owner_name, amount, bank_id, bank_name, card_last4, status, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, 'succeeded', ?)",
        (pid, owner_id, owner_name or '', amount, bank_id, bank_name or bank_id, last4 or '', now),
    )
    payment = {'id': pid, 'status': 'succeeded', 'amount': amount, 'bankId': bank_id,
               'bankName': bank_name or bank_id, 'last4': last4 or '', 'createdAt': now}
    topup = {'id': pid, 'ownerId': owner_id, 'ownerName': owner_name or '', 'amount': amount,
             'bankId': bank_id, 'bankName': bank_name or bank_id, 'cardLast4': last4 or '',
             'status': 'succeeded', 'createdAt': now}
    return {'wallet': wallet, 'payment': payment, 'topup': topup}


def list_card_topups(conn, owner_id):
    rows = conn.execute('SELECT * FROM card_topups WHERE owner_id = ? ORDER BY created_at DESC LIMIT 30', (owner_id,)).fetchall()
    return [{'id': r['id'], 'ownerId': r['owner_id'], 'ownerName': r['owner_name'], 'amount': r['amount'],
             'bankId': r['bank_id'], 'bankName': r['bank_name'], 'last4': r['card_last4'],
             'status': r['status'], 'createdAt': r['created_at']} for r in rows]
