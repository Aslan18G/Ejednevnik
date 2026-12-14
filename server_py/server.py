#!/usr/bin/env python3
"""Python backend for the Dennik web app (stdlib only).

Runs the same REST API as the Node/Express server and serves the built Vite
frontend from ../dist. Start with: python3 server_py/server.py

Environment:
  PORT       HTTP port (default 3002)
  DB_PATH    SQLite database path (default ../server/data/planner.db)
  CARD_SECRET encryption secret for saved bank card numbers
"""

import base64
import json
import mimetypes
import os
import re
import sys
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))

import database as db  # noqa: E402
from validators import (  # noqa: E402
    HttpError,
    validate_card_payload,
    validate_card_topup_payload,
    validate_chat_create,
    validate_date_key,
    validate_day_payload,
    validate_escrow_actor,
    validate_login_payload,
    validate_message_payload,
    validate_order_payload,
    validate_profile_update_payload,
    validate_promote_payload,
    validate_read_payload,
    validate_register_payload,
    validate_review_payload,
    validate_sanction_payload,
    validate_support_message_payload,
    validate_support_reply_payload,
    validate_theme,
    validate_trainer_payload,
    validate_wallet_topup,
    validate_workout_share_payload,
)

PORT = int(os.environ.get('PORT') or 3002)
DIST_DIR = ROOT_DIR / 'dist'
PUBLIC_DIR = ROOT_DIR / 'public'

BANKS = [
    {'id': 'vtb', 'name': 'ВТБ', 'color': '#0a4ea3', 'short': 'ВТБ'},
    {'id': 'tbank', 'name': 'ТБанк (Тинькофф)', 'color': '#ffd600', 'short': 'Т'},
    {'id': 'alfa', 'name': 'Альфа-Банк', 'color': '#ef3124', 'short': 'А'},
    {'id': 'tochka', 'name': 'Точка Банк', 'color': '#ffdd00', 'short': 'ТЧ'},
    {'id': 'halva', 'name': 'Халва Банк', 'color': '#7c3aed', 'short': 'Х'},
    {'id': 'sber', 'name': 'СберБанк', 'color': '#21a038', 'short': 'С'},
    {'id': 'gazprom', 'name': 'Газпромбанк', 'color': '#1f4e9c', 'short': 'ГП'},
    {'id': 'raiffeisen', 'name': 'Райффайзенбанк', 'color': '#f7d117', 'short': 'Р'},
    {'id': 'rosbank', 'name': 'Росбанк', 'color': '#7b1fa2', 'short': 'РОС'},
    {'id': 'sovcom', 'name': 'Совкомбанк', 'color': '#00a651', 'short': 'СК'},
    {'id': 'otkritie', 'name': 'Банк Открытие', 'color': '#00b3e3', 'short': 'ОТК'},
    {'id': 'pochtabank', 'name': 'Почта Банк', 'color': '#0055a5', 'short': 'ПБ'},
    {'id': 'mts', 'name': 'МТС Банк', 'color': '#e30611', 'short': 'МТС'},
    {'id': 'ozon', 'name': 'Ozon Банк', 'color': '#005bff', 'short': 'OZ'},
    {'id': 'yandex', 'name': 'Яндекс Банк', 'color': '#fc3f1d', 'short': 'Я'},
    {'id': 'akbars', 'name': 'Ак Барс Банк', 'color': '#00843d', 'short': 'АБ'},
    {'id': 'uralsib', 'name': 'Уралсиб', 'color': '#005a9c', 'short': 'УС'},
    {'id': 'rnkb', 'name': 'РНКБ', 'color': '#1f6f43', 'short': 'РН'},
    {'id': 'mkb', 'name': 'МКБ', 'color': '#c8102e', 'short': 'МКБ'},
    {'id': 'loko', 'name': 'Локо-Банк', 'color': '#e2231a', 'short': 'ЛБ'},
    {'id': 'homecredit', 'name': 'Хоум Банк', 'color': '#8dc63f', 'short': 'ХБ'},
    {'id': 'renaissance', 'name': 'Ренессанс Кредит', 'color': '#6f2c91', 'short': 'РК'},
    {'id': 'unicredit', 'name': 'ЮниКредит Банк', 'color': '#e30613', 'short': 'ЮК'},
    {'id': 'russianstandard', 'name': 'Русский Стандарт', 'color': '#004b8d', 'short': 'РС'},
    {'id': 'other', 'name': 'Другой банк', 'color': '#64748b', 'short': 'ДБ'},
]

ROUTES = []


def route(method, pattern):
    regex = re.compile('^' + pattern + '$')

    def decorator(fn):
        ROUTES.append((method, regex, fn))
        return fn

    return decorator


class Ctx:
    def __init__(self, handler, conn, query, match, raw_body, token):
        self.handler = handler
        self.conn = conn
        self.query = query
        self.match = match
        self.raw_body = raw_body
        self.token = token
        self._json = None

    def json(self):
        if self._json is None:
            if not self.raw_body:
                self._json = {}
            else:
                try:
                    parsed = json.loads(self.raw_body.decode('utf-8'))
                except Exception:
                    raise HttpError(400, 'Некорректный JSON')
                self._json = parsed if isinstance(parsed, dict) else {}
        return self._json

    def q(self, name):
        values = self.query.get(name)
        return values[0] if values else ''

    def require_user(self):
        user = db.get_session_user(self.conn, self.token)
        if not user:
            raise HttpError(401, 'Требуется вход в личный кабинет')
        return user


def client_key(chat):
    kind = 'company' if chat['client_kind'] == 'company' else 'student'
    return f"{kind}:{chat['student_id']}"


def notify_peer(conn, chat, sender, title, text, data=None):
    target = f"trainer:{chat['trainer_id']}" if sender == 'student' else client_key(chat)
    payload = {'action': 'chat', 'chatId': chat['id']}
    if data:
        payload.update(data)
    db.create_notification(conn, target, 'message', title, text[:140], payload)


# ---------- Planner ----------

@route('GET', r'/api/health')
def health(ctx):
    return 200, {'ok': True}


@route('GET', r'/api/state')
def get_state(ctx):
    return 200, db.get_state(ctx.conn)


@route('GET', r'/api/days/(?P<date>[0-9-]+)')
def get_day(ctx):
    date = validate_date_key(ctx.match.group('date'))
    day = db.get_day_record(ctx.conn, date)
    if not day:
        raise HttpError(404, 'День не найден')
    return 200, {'date': date, **day}


@route('PUT', r'/api/days/(?P<date>[0-9-]+)')
def save_day(ctx):
    date = validate_date_key(ctx.match.group('date'))
    day = validate_day_payload(ctx.json())
    return 200, {'date': date, **db.save_day(ctx.conn, date, day)}


@route('DELETE', r'/api/days/(?P<date>[0-9-]+)')
def delete_day(ctx):
    date = validate_date_key(ctx.match.group('date'))
    if not db.delete_day(ctx.conn, date):
        raise HttpError(404, 'День не найден')
    return 204, None


@route('GET', r'/api/settings')
def get_settings(ctx):
    return 200, db.get_settings(ctx.conn)


@route('PUT', r'/api/settings')
def save_settings(ctx):
    return 200, db.save_theme(ctx.conn, validate_theme(ctx.json()))


# ---------- Trainers ----------

@route('GET', r'/api/trainers')
def get_trainers(ctx):
    return 200, db.list_trainers(ctx.conn)


@route('POST', r'/api/trainers')
def post_trainer(ctx):
    data = validate_trainer_payload(ctx.json())
    return 201, db.create_trainer(ctx.conn, data)


@route('GET', r'/api/trainers/(?P<id>[^/]+)')
def get_one_trainer(ctx):
    trainer = db.get_trainer(ctx.conn, ctx.match.group('id'))
    if not trainer:
        raise HttpError(404, 'Тренер не найден')
    return 200, trainer


@route('PUT', r'/api/trainers/(?P<id>[^/]+)')
def put_trainer(ctx):
    tid = ctx.match.group('id')
    existing = db.get_trainer(ctx.conn, tid)
    if not existing:
        raise HttpError(404, 'Тренер не найден')
    data = validate_trainer_payload(ctx.json())
    data['ownerId'] = data.get('ownerId') or existing.get('ownerId', '')
    return 200, db.update_trainer(ctx.conn, tid, data)


@route('POST', r'/api/trainers/(?P<id>[^/]+)/promote')
def promote_trainer(ctx):
    tid = ctx.match.group('id')
    if not db.get_trainer(ctx.conn, tid):
        raise HttpError(404, 'Тренер не найден')
    plan = validate_promote_payload(ctx.json())
    return 200, db.promote_trainer(ctx.conn, tid, plan)


@route('POST', r'/api/trainers/(?P<id>[^/]+)/reviews')
def post_review(ctx):
    tid = ctx.match.group('id')
    if not db.get_trainer(ctx.conn, tid):
        raise HttpError(404, 'Тренер не найден')
    data = validate_review_payload(ctx.json())
    hire = ctx.conn.execute(
        "SELECT id FROM escrow_deals WHERE hirer_id = ? AND trainer_id = ? AND status <> 'refunded' LIMIT 1",
        (data['authorId'], tid),
    ).fetchone()
    if not hire:
        raise HttpError(403, 'Оставлять отзыв могут только клиенты, которые наняли этого тренера')
    result = db.add_trainer_review(ctx.conn, tid, data)
    if result.get('error') == 'duplicate':
        raise HttpError(409, 'Вы уже оставляли отзыв этому тренеру')
    if result.get('error') == 'not_found' or not result.get('trainer'):
        raise HttpError(404, 'Тренер не найден')
    return 201, result


# ---------- Auth ----------

@route('POST', r'/api/auth/register')
def auth_register(ctx):
    data = validate_register_payload(ctx.json())
    result = db.register_user(ctx.conn, data['name'], data['email'], data['password'],
                               data['role'], data['companyName'])
    if result.get('error') == 'email_exists':
        raise HttpError(409, 'Пользователь с таким email уже существует')
    payload = result.get('user')
    if not payload:
        raise HttpError(500, 'Не удалось создать аккаунт')
    token = db.create_session(ctx.conn, payload['user']['id'])
    return 201, {'token': token, **payload}


@route('POST', r'/api/auth/login')
def auth_login(ctx):
    email, password = validate_login_payload(ctx.json())
    result = db.authenticate_user(ctx.conn, email, password)
    payload = result.get('user')
    if result.get('error') or not payload:
        raise HttpError(401, 'Неверный email или пароль')
    token = db.create_session(ctx.conn, payload['user']['id'])
    return 200, {'token': token, **payload}


@route('POST', r'/api/auth/logout')
def auth_logout(ctx):
    db.delete_session(ctx.conn, ctx.token)
    return 200, {'ok': True}


@route('GET', r'/api/auth/me')
def auth_me(ctx):
    user = ctx.require_user()
    return 200, db.get_user_payload(ctx.conn, user['id'])


@route('PUT', r'/api/auth/me')
def auth_update(ctx):
    user = ctx.require_user()
    data = validate_profile_update_payload(ctx.json())
    if data.get('trainerId'):
        trainer = db.get_trainer(ctx.conn, data['trainerId'])
        if trainer:
            data['trainerName'] = trainer['name']
            data['trainerColor'] = trainer['color']
            data['trainerColor2'] = trainer['color2']
        else:
            data['trainerId'] = ''
    payload = db.update_user_profile(ctx.conn, user['id'], data)
    if not payload:
        raise HttpError(404, 'Пользователь не найден')
    return 200, payload


# ---------- Portfolio images ----------

@route('POST', r'/api/portfolio-images')
def upload_portfolio(ctx):
    mime = (ctx.handler.headers.get('Content-Type') or '').split(';')[0].strip()
    if not mime.startswith('image/'):
        raise HttpError(400, 'Загружать можно только изображения')
    if not ctx.raw_body:
        raise HttpError(400, 'Пустой файл изображения')
    ext_map = {'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif'}
    ext = ext_map.get(mime, '.jpg')
    db.PORTFOLIO_DIR.mkdir(parents=True, exist_ok=True)
    name = f'{uuid.uuid4()}{ext}'
    (db.PORTFOLIO_DIR / name).write_bytes(ctx.raw_body)
    return 201, {'url': f'/api/portfolio-images/{name}'}


@route('GET', r'/api/portfolio-images/(?P<name>[^/]+)')
def get_portfolio(ctx):
    name = ctx.match.group('name')
    if not re.match(r'^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|gif)$', name, re.I):
        raise HttpError(400, 'Некорректное имя файла')
    path = (db.PORTFOLIO_DIR / name).resolve()
    if not path.is_file() or db.PORTFOLIO_DIR.resolve() not in path.parents:
        raise HttpError(404, 'Файл не найден')
    ctx.handler.send_file(path)
    return None, None


# ---------- Support ----------

@route('GET', r'/api/support/ticket')
def support_ticket(ctx):
    key = ctx.q('userKey')
    if not key:
        raise HttpError(400, 'Укажите userKey')
    return 200, db.get_support_ticket_for_user(ctx.conn, key)


@route('POST', r'/api/support/messages')
def support_message(ctx):
    data = validate_support_message_payload(ctx.json())
    ticket = db.ensure_support_ticket(ctx.conn, data['userKey'], data['userRole'], data['userName'])
    db.add_support_message(ctx.conn, ticket['id'], 'user', data['text'])
    return 201, db.get_support_ticket_by_id(ctx.conn, ticket['id'])


@route('GET', r'/api/support/tickets')
def support_tickets(ctx):
    return 200, db.list_support_tickets(ctx.conn)


@route('GET', r'/api/support/tickets/(?P<id>[^/]+)')
def support_ticket_by_id(ctx):
    ticket = db.get_support_ticket_by_id(ctx.conn, ctx.match.group('id'))
    if not ticket:
        raise HttpError(404, 'Обращение не найдено')
    return 200, ticket


@route('POST', r'/api/support/tickets/(?P<id>[^/]+)/messages')
def support_ticket_message(ctx):
    ticket = db.get_support_ticket_by_id(ctx.conn, ctx.match.group('id'))
    if not ticket:
        raise HttpError(404, 'Обращение не найдено')
    sender, text = validate_support_reply_payload(ctx.json())
    db.add_support_message(ctx.conn, ticket['id'], sender, text)
    if sender == 'support':
        db.create_notification(ctx.conn, ticket['userKey'], 'support', 'Ответ поддержки', text[:140], {'action': 'support'})
    return 201, db.get_support_ticket_by_id(ctx.conn, ticket['id'])


@route('GET', r'/api/support/contacts')
def support_contacts(ctx):
    return 200, db.list_support_contacts(ctx.conn)


@route('POST', r'/api/support/outbound')
def support_outbound(ctx):
    data = validate_support_message_payload(ctx.json())
    ticket = db.ensure_support_ticket(ctx.conn, data['userKey'], data['userRole'], data['userName'])
    db.add_support_message(ctx.conn, ticket['id'], 'support', data['text'])
    return 201, db.get_support_ticket_by_id(ctx.conn, ticket['id'])


# ---------- Loyalty & sanctions ----------

@route('GET', r'/api/loyalty')
def loyalty(ctx):
    trainer_id = ctx.q('trainerId')
    if not trainer_id:
        raise HttpError(400, 'Укажите trainerId')
    value = db.get_trainer_loyalty(ctx.conn, trainer_id)
    if not value:
        raise HttpError(404, 'Тренер не найден')
    return 200, value


@route('GET', r'/api/sanctions')
def sanctions_list(ctx):
    company_id = ctx.q('companyId')
    if not company_id:
        raise HttpError(400, 'Укажите companyId')
    return 200, db.list_company_sanctions(ctx.conn, company_id)


@route('POST', r'/api/sanctions/company')
def sanctions_create(ctx):
    data = validate_sanction_payload(ctx.json())
    sanction = db.create_company_sanction(ctx.conn, data['companyId'], data['companyName'],
                                          data['reason'], data['violationType'])
    return 201, sanction


# ---------- Wallet, cards, top-up ----------

@route('GET', r'/api/wallet')
def wallet_get(ctx):
    owner_id = ctx.q('ownerId')
    if not owner_id:
        raise HttpError(400, 'Укажите ownerId')
    return 200, db.get_wallet(ctx.conn, owner_id)


@route('POST', r'/api/wallet/topup')
def wallet_topup(ctx):
    owner_id, owner_name, amount = validate_wallet_topup(ctx.json())
    return 200, db.top_up_wallet(ctx.conn, owner_id, owner_name, amount)


@route('GET', r'/api/banks')
def banks_list(ctx):
    return 200, BANKS


@route('GET', r'/api/wallet/cards')
def cards_list(ctx):
    user = ctx.require_user()
    return 200, db.list_user_cards(ctx.conn, user['id'])


@route('POST', r'/api/wallet/cards')
def cards_add(ctx):
    user = ctx.require_user()
    data = validate_card_payload(ctx.json())
    return 201, db.add_user_card(ctx.conn, user['id'], data)


@route('POST', r'/api/wallet/cards/(?P<id>[^/]+)/reveal')
def cards_reveal(ctx):
    user = ctx.require_user()
    row = db.get_owned_card_row(ctx.conn, user['id'], ctx.match.group('id'))
    if not row:
        raise HttpError(404, 'Карта не найдена')
    return 200, {
        'id': row['id'], 'number': db.decrypt_card_number(row['number_enc']),
        'holder': row['holder'], 'expiry': row['expiry'], 'bankName': row['bank_name'],
    }


@route('DELETE', r'/api/wallet/cards/(?P<id>[^/]+)')
def cards_delete(ctx):
    user = ctx.require_user()
    if not db.delete_user_card(ctx.conn, user['id'], ctx.match.group('id')):
        raise HttpError(404, 'Карта не найдена')
    return 200, {'ok': True}


@route('POST', r'/api/wallet/topup-card')
def wallet_topup_card(ctx):
    data = validate_card_topup_payload(ctx.json())
    auth_user = db.get_session_user(ctx.conn, ctx.token)
    card_id = data['cardId']
    bank_id = data['bankId']
    bank_name = data['bankName']
    last4 = data['card']['number'][-4:] if data.get('card') else ''
    saved_card = None

    if card_id:
        if not auth_user:
            raise HttpError(401, 'Требуется вход в личный кабинет')
        row = db.get_owned_card_row(ctx.conn, auth_user['id'], card_id)
        if not row:
            raise HttpError(404, 'Карта не найдена')
        number = db.decrypt_card_number(row['number_enc'])
        last4 = row['last4'] or number[-4:]
        bank_id = row['bank_id']
        bank_name = row['bank_name']
    elif data.get('card'):
        if data.get('saveCard'):
            if not auth_user:
                raise HttpError(401, 'Войдите в личный кабинет, чтобы сохранить реквизиты карты')
            saved_card = db.add_user_card(ctx.conn, auth_user['id'], data['card'])
            card_id = saved_card['id']
        bank_id = data['card']['bankId']
        bank_name = data['card']['bankName']
        last4 = data['card']['number'][-4:]

    result = db.top_up_with_card(ctx.conn, data['ownerId'], data['ownerName'], data['amount'],
                                 bank_id, bank_name, last4)
    result['payment']['cardId'] = card_id
    result['card'] = saved_card
    return 200, result


@route('GET', r'/api/wallet/topups')
def wallet_topups(ctx):
    owner_id = ctx.q('ownerId')
    if not owner_id:
        raise HttpError(400, 'Укажите ownerId')
    return 200, db.list_card_topups(ctx.conn, owner_id)


# ---------- Notifications ----------

@route('GET', r'/api/notifications')
def notifications_list(ctx):
    user_key = ctx.q('userKey')
    if not user_key:
        raise HttpError(400, 'Укажите userKey')
    return 200, db.list_notifications(ctx.conn, user_key)


@route('POST', r'/api/notifications/read-all')
def notifications_read_all(ctx):
    user_key = str(ctx.json().get('userKey') or '').strip()
    if not user_key:
        raise HttpError(400, 'Укажите userKey')
    db.mark_all_notifications_read(ctx.conn, user_key)
    return 200, {'ok': True}


@route('POST', r'/api/notifications/(?P<id>[^/]+)/read')
def notification_read(ctx):
    user_key = str(ctx.json().get('userKey') or '').strip()
    if not user_key:
        raise HttpError(400, 'Укажите userKey')
    updated = db.mark_notification_read(ctx.conn, ctx.match.group('id'), user_key)
    return 200, {'ok': True, 'updated': updated}


# ---------- Products, orders, ads ----------

@route('GET', r'/api/ads')
def ads_list(ctx):
    return 200, db.list_ads(ctx.conn, ctx.q('placement'))


@route('GET', r'/api/products')
def products_list(ctx):
    return 200, db.list_products(ctx.conn)


@route('GET', r'/api/products/(?P<id>[^/]+)')
def product_get(ctx):
    product = db.get_product(ctx.conn, ctx.match.group('id'))
    if not product:
        raise HttpError(404, 'Товар не найден')
    return 200, product


@route('GET', r'/api/orders')
def orders_list(ctx):
    owner_id = ctx.q('ownerId')
    if not owner_id:
        raise HttpError(400, 'Укажите ownerId')
    return 200, db.list_orders_for_owner(ctx.conn, owner_id)


@route('POST', r'/api/orders')
def orders_create(ctx):
    owner_id, owner_name, product_id, use_bonus = validate_order_payload(ctx.json())
    result = db.create_order(ctx.conn, owner_id, owner_name, product_id, use_bonus)
    error = result.get('error')
    if error == 'product_not_found':
        raise HttpError(404, 'Товар не найден')
    if error == 'insufficient_funds':
        raise HttpError(400, 'Недостаточно средств на балансе')
    if error == 'insufficient_bonus':
        raise HttpError(400, 'Недостаточно бонусных рублей')
    if error or not result.get('order') or not result.get('wallet'):
        raise HttpError(500, 'Не удалось оформить заказ')
    order = result['order']
    db.create_notification(ctx.conn, owner_id, 'order', 'Заказ оформлен',
                           f"{order['productName']} · {order['amount']} ₽", {'action': 'store', 'orderId': order['id']})
    return 201, result


# ---------- Workout sharing ----------

@route('POST', r'/api/workouts/share')
def workout_share(ctx):
    data = validate_workout_share_payload(ctx.json())
    trainer = db.get_trainer(ctx.conn, data['trainerId'])
    if not trainer:
        raise HttpError(404, 'Тренер не найден')
    hirer_id = f"{'company' if data['clientKind'] == 'company' else 'student'}:{data['studentId']}"
    hire = ctx.conn.execute(
        "SELECT id FROM escrow_deals WHERE hirer_id = ? AND trainer_id = ? AND status <> 'refunded' LIMIT 1",
        (hirer_id, data['trainerId']),
    ).fetchone()
    if not hire:
        raise HttpError(400, 'Сначала наймите этого тренера, чтобы делиться с ним результатами тренировок')
    chat = db.ensure_chat(ctx.conn, data['studentId'], data['studentName'], data['trainerId'], data['clientKind'])
    payload = json.dumps({
        'title': data['title'], 'type': data['type'], 'duration': data['duration'],
        'dayKey': data['dayKey'], 'exercises': data['exercises'], 'comment': data['comment'],
    }, ensure_ascii=False)
    summary = f"Результат тренировки: {data['title']}" + (f" · {data['duration']} мин" if data['duration'] > 0 else '')
    message = db.add_message(ctx.conn, chat['id'], 'student', summary, 'workout_result', '', payload)
    db.create_notification(ctx.conn, f"trainer:{trainer['id']}", 'workout', 'Ученик поделился тренировкой',
                           f"{data['studentName']}: {summary}", {'action': 'chat', 'chatId': chat['id']})
    return 201, {'chatId': chat['id'], 'message': message}


# ---------- Escrow ----------

@route('GET', r'/api/escrow')
def escrow_list(ctx):
    hirer_id = ctx.q('hirerId')
    if not hirer_id:
        raise HttpError(400, 'Укажите hirerId')
    return 200, db.list_escrow_for_hirer(ctx.conn, hirer_id)


@route('POST', r'/api/escrow/(?P<id>[^/]+)/submit')
def escrow_submit(ctx):
    deal = db.get_escrow_deal(ctx.conn, ctx.match.group('id'))
    if not deal:
        raise HttpError(404, 'Сделка не найдена')
    trainer_id = validate_escrow_actor(ctx.json(), 'trainerId')
    if deal['trainerId'] != trainer_id:
        raise HttpError(403, 'Только тренер может отметить работу выполненной')
    if db.count_recordings_for_chat(ctx.conn, deal['chatId']) == 0:
        raise HttpError(400, 'Запишите онлайн-тренировку во время звонка — запись нужна как подтверждение проведённого занятия.')
    result = db.submit_escrow_deal(ctx.conn, deal['id'])
    if result.get('error') == 'invalid_state':
        raise HttpError(400, 'Сделка уже завершена')
    if not result.get('deal'):
        raise HttpError(404, 'Сделка не найдена')
    db.add_message(ctx.conn, deal['chatId'], 'trainer',
                   'Тренер отметил работу выполненной. Заказчику нужно подтвердить выполнение, чтобы разблокировать оплату.', 'system')
    db.create_notification(ctx.conn, deal['hirerId'], 'escrow', 'Работа отмечена выполненной',
                           'Подтвердите выполнение в чате, чтобы разблокировать оплату.',
                           {'action': 'chat', 'chatId': deal['chatId']})
    return 200, result['deal']


@route('POST', r'/api/escrow/(?P<id>[^/]+)/release')
def escrow_release(ctx):
    deal = db.get_escrow_deal(ctx.conn, ctx.match.group('id'))
    if not deal:
        raise HttpError(404, 'Сделка не найдена')
    actor_id = validate_escrow_actor(ctx.json())
    if deal['hirerId'] != actor_id:
        raise HttpError(403, 'Только заказчик может подтвердить выполнение')
    result = db.release_escrow_deal(ctx.conn, deal['id'])
    if result.get('error') == 'invalid_state':
        raise HttpError(400, 'Средства уже возвращены')
    if not result.get('deal'):
        raise HttpError(404, 'Сделка не найдена')
    amount = deal['amount']
    db.add_message(ctx.conn, deal['chatId'], 'student',
                   f'Работа подтверждена. Оплата {amount} ₽ разблокирована и переведена тренеру.', 'system')
    db.create_notification(ctx.conn, f"trainer:{deal['trainerId']}", 'escrow', 'Оплата разблокирована',
                           f'Заказчик подтвердил работу. Начислено {amount} ₽.',
                           {'action': 'chat', 'chatId': deal['chatId']})
    return 200, result['deal']


@route('POST', r'/api/escrow/(?P<id>[^/]+)/refund')
def escrow_refund(ctx):
    deal = db.get_escrow_deal(ctx.conn, ctx.match.group('id'))
    if not deal:
        raise HttpError(404, 'Сделка не найдена')
    actor_id = validate_escrow_actor(ctx.json())
    if deal['hirerId'] != actor_id:
        raise HttpError(403, 'Только заказчик может вернуть средства')
    result = db.refund_escrow_deal(ctx.conn, deal['id'])
    if result.get('error') == 'invalid_state':
        raise HttpError(400, 'Оплата уже переведена тренеру')
    if not result.get('deal'):
        raise HttpError(404, 'Сделка не найдена')
    amount = deal['amount']
    db.add_message(ctx.conn, deal['chatId'], 'student',
                   f'Средства {amount} ₽ возвращены заказчику. Сделка отменена.', 'system')
    db.create_notification(ctx.conn, f"trainer:{deal['trainerId']}", 'escrow', 'Сделка отменена',
                           f'Заказчик вернул {amount} ₽.', {'action': 'chat', 'chatId': deal['chatId']})
    return 200, result['deal']


# ---------- Chats, messages, recordings ----------

@route('GET', r'/api/chats')
def chats_list(ctx):
    student_id = ctx.q('studentId')
    trainer_id = ctx.q('trainerId')
    if student_id:
        return 200, db.list_chats_for_student(ctx.conn, student_id)
    if trainer_id:
        return 200, db.list_chats_for_trainer(ctx.conn, trainer_id)
    raise HttpError(400, 'Укажите studentId или trainerId')


@route('GET', r'/api/chats/(?P<id>[^/]+)')
def chat_get(ctx):
    details = db.get_chat_details(ctx.conn, ctx.match.group('id'))
    if not details:
        raise HttpError(404, 'Чат не найден')
    return 200, details


@route('POST', r'/api/chats')
def chat_create(ctx):
    data = validate_chat_create(ctx.json())
    trainer = db.get_trainer(ctx.conn, data['trainerId'])
    if not trainer:
        raise HttpError(404, 'Тренер не найден')
    is_company = data['clientKind'] == 'company'
    hirer_id = f"{'company' if is_company else 'student'}:{data['studentId']}"
    if is_company:
        sanction = db.get_active_company_sanction(ctx.conn, data['studentId'])
        if sanction:
            raise HttpError(403, f"Компания заблокирована. Штраф: {sanction['fine']} ₽, возмещение ущерба: {sanction['damages']} ₽ — безотлагательно.")
        if data['price'] > 0:
            if data['price'] < 1000:
                raise HttpError(400, 'Компания должна указать реальную сумму оплаты не менее 1 000 ₽ — чётко и ясно.')
            if not data['honestyConfirmed']:
                raise HttpError(400, 'Подтвердите реальную сумму оплаты. За сокрытие или обман — бан компании и штраф от 1 000 000 до 10 000 000 ₽.')
            if len(data['declaration']) < 5:
                raise HttpError(400, 'Опишите условия и сроки оплаты чётко и ясно (минимум 5 символов).')
            if not data['policyAccepted']:
                raise HttpError(400, 'Компания обязана ознакомиться с уведомлением по ст. 5.2 Регламента «Денник».')
    if data['price'] > 0:
        wallet = db.get_wallet(ctx.conn, hirer_id, data['studentName'])
        if wallet['balance'] < data['price']:
            raise HttpError(400, 'Недостаточно средств на балансе. Пополните кошелёк, чтобы средства удерживались в эскроу.')
    chat = db.ensure_chat(ctx.conn, data['studentId'], data['studentName'], data['trainerId'], data['clientKind'])
    if data['plan'] and data['price'] > 0:
        ctx.conn.execute(
            'INSERT INTO hires (id, chat_id, student_id, trainer_id, plan, price, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            (str(uuid.uuid4()), chat['id'], data['studentId'], data['trainerId'], data['plan'], data['price'], db.now_ms()),
        )
    if data['message']:
        db.add_message(ctx.conn, chat['id'], 'student', data['message'], 'text')
    if data['price'] > 0:
        title = data['plan'] or ('Найм сотрудника' if is_company else 'Онлайн-тренировка')
        try:
            db.create_escrow_deal(ctx.conn, chat['id'], hirer_id, data['studentName'], data['clientKind'],
                                  trainer['id'], title, data['price'], data['honestyConfirmed'], data['declaration'])
        except db.InsufficientFunds:
            raise HttpError(400, 'Недостаточно средств на балансе. Пополните кошелёк.')
        db.add_message(ctx.conn, chat['id'], 'student',
                       f"Оплата {data['price']} ₽ удерживается в эскроу до подтверждения выполнения работ.", 'system')
        if is_company and data['price'] > trainer['price'] * 10:
            bonus = round(data['price'] * 0.05)
            db.add_bonus(ctx.conn, f"trainer:{trainer['id']}", trainer['name'], bonus)
            db.promote_trainer(ctx.conn, trainer['id'], 'premium')
            db.add_message(ctx.conn, chat['id'], 'student',
                           f'Оплата труда выше тарифа: тренеру начислено {bonus} бонусов, включено максимальное продвижение «Премиум».', 'system')
    db.create_notification(
        ctx.conn, f"trainer:{trainer['id']}", 'chat',
        'Новый заказ компании' if is_company else 'Новый клиент',
        f"{data['studentName']}{' · ' + data['plan'] if data['plan'] else ''}{' · ' + str(data['price']) + ' ₽' if data['price'] > 0 else ''}",
        {'action': 'chat', 'chatId': chat['id']},
    )
    return 201, db.get_chat_details(ctx.conn, chat['id'])


@route('POST', r'/api/chats/(?P<id>[^/]+)/messages')
def chat_message(ctx):
    chat = db.get_chat_row(ctx.conn, ctx.match.group('id'))
    if not chat:
        raise HttpError(404, 'Чат не найден')
    sender, text = validate_message_payload(ctx.json())
    message = db.add_message(ctx.conn, chat['id'], sender, text, 'text')
    notify_peer(ctx.conn, chat, sender, 'Новое сообщение', text[:140])
    return 201, message


@route('POST', r'/api/chats/(?P<id>[^/]+)/read')
def chat_read(ctx):
    chat = db.get_chat_row(ctx.conn, ctx.match.group('id'))
    if not chat:
        raise HttpError(404, 'Чат не найден')
    role = validate_read_payload(ctx.json())
    db.mark_chat_read(ctx.conn, chat['id'], role)
    return 200, {'ok': True}


@route('POST', r'/api/chats/(?P<id>[^/]+)/recordings')
def chat_recording_upload(ctx):
    chat = db.get_chat_row(ctx.conn, ctx.match.group('id'))
    if not chat:
        raise HttpError(404, 'Чат не найден')
    mime = (ctx.handler.headers.get('Content-Type') or '').split(';')[0].strip()
    if not re.match(r'^(audio|video)/', mime):
        raise HttpError(400, 'Поддерживаются только аудио- и видеозаписи')
    if not ctx.raw_body:
        raise HttpError(400, 'Пустая запись')
    uploader = 'trainer' if ctx.q('uploader') == 'trainer' else 'student'
    is_voice = ctx.q('kind') == 'voice'
    title = ctx.q('title').strip()[:120] or ('Голосовое сообщение' if is_voice else 'Запись онлайн-тренировки')
    duration = max(0, min(24 * 3600 * 1000, int(float(ctx.q('duration') or 0) or 0)))
    rec_id = str(uuid.uuid4())
    ext = '.mp4' if 'mp4' in mime else ('.ogg' if 'ogg' in mime else '.webm')
    file_name = rec_id + ext
    db.RECORDINGS_DIR.mkdir(parents=True, exist_ok=True)
    (db.RECORDINGS_DIR / file_name).write_bytes(ctx.raw_body)
    kind = 'voice' if is_voice else 'recording'
    recording = db.create_recording(ctx.conn, rec_id, chat['id'], uploader, title, mime,
                                    file_name, len(ctx.raw_body), duration, kind)
    db.add_message(ctx.conn, chat['id'], uploader, title, kind, recording['id'])
    notify_peer(ctx.conn, chat, uploader,
                'Новое голосовое сообщение' if is_voice else 'Новая запись тренировки',
                title, {'recordingId': recording['id']})
    return 201, recording


@route('GET', r'/api/recordings/(?P<id>[^/]+)')
def recording_get(ctx):
    recording = db.get_recording(ctx.conn, ctx.match.group('id'))
    if not recording:
        raise HttpError(404, 'Запись не найдена')
    path = (db.RECORDINGS_DIR / Path(recording['fileName']).name).resolve()
    if not path.is_file():
        raise HttpError(404, 'Файл записи не найден')
    ctx.handler.send_file(path, content_type=recording['mimeType'], inline=True)
    return None, None


class ApiHandler(BaseHTTPRequestHandler):
    server_version = 'DennikPython/1.0'
    protocol_version = 'HTTP/1.1'

    def log_message(self, fmt, *args):  # concise logs
        sys.stderr.write(f"[dennik-py] {self.address_string()} {fmt % args}\n")

    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS')

    def _send_json(self, status, data):
        if status == 204 or data is None:
            self.send_response(status)
            self._cors()
            self.send_header('Content-Length', '0')
            self.end_headers()
            return
        body = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self._cors()
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def send_file(self, path, content_type=None, inline=False):
        try:
            data = Path(path).read_bytes()
        except OSError:
            self._send_json(404, {'error': 'Файл не найден'})
            return
        ctype = content_type or mimetypes.guess_type(str(path))[0] or 'application/octet-stream'
        self.send_response(200)
        self._cors()
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(data)))
        if inline:
            self.send_header('Content-Disposition', f'inline; filename="recording{Path(path).suffix}"')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(data)

    def _read_body(self):
        length = int(self.headers.get('Content-Length') or 0)
        if length > 60 * 1024 * 1024:
            raise HttpError(413, 'Слишком большой запрос')
        return self.rfile.read(length) if length > 0 else b''

    def _token(self):
        auth = self.headers.get('Authorization') or ''
        if auth.lower().startswith('bearer '):
            return auth[7:].strip()
        return ''

    def _dispatch(self):
        parsed = urlparse(self.path)
        if parsed.path.startswith('/api/'):
            return self._handle_api(parsed)
        if self.command in ('GET', 'HEAD'):
            return self._serve_static(parsed.path)
        self._send_json(404, {'error': 'Маршрут не найден'})

    def _handle_api(self, parsed):
        query = parse_qs(parsed.query, keep_blank_values=True)
        route_match = None
        handler_fn = None
        for method, regex, fn in ROUTES:
            if method != self.command:
                continue
            m = regex.match(parsed.path)
            if m:
                route_match = m
                handler_fn = fn
                break
        if not handler_fn:
            self._send_json(404, {'error': 'Маршрут API не найден'})
            return
        try:
            raw_body = self._read_body()
            with db.db_session() as conn:
                ctx = Ctx(self, conn, query, route_match, raw_body, self._token())
                status, payload = handler_fn(ctx)
            if status is not None:
                self._send_json(status, payload)
        except HttpError as exc:
            self._send_json(exc.status, {'error': exc.message})
        except Exception as exc:  # pragma: no cover - defensive
            sys.stderr.write(f'[dennik-py] error: {exc!r}\n')
            self._send_json(500, {'error': 'Внутренняя ошибка сервера'})

    def _serve_static(self, req_path):
        rel = req_path.lstrip('/')
        candidates = []
        if rel:
            candidates.append(DIST_DIR / rel)
            candidates.append(PUBLIC_DIR / rel)
        else:
            candidates.append(DIST_DIR / 'index.html')
        for candidate in candidates:
            try:
                resolved = candidate.resolve()
            except OSError:
                continue
            base = DIST_DIR.resolve() if str(candidate).startswith(str(DIST_DIR)) else PUBLIC_DIR.resolve()
            if base not in resolved.parents and resolved != base:
                continue
            if resolved.is_file():
                return self.send_file(resolved)
        if not Path(rel).suffix:
            index = DIST_DIR / 'index.html'
            if index.is_file():
                return self.send_file(index, content_type='text/html; charset=utf-8')
        self._send_json(404, {'error': 'Файл не найден'})

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        self._dispatch()

    def do_HEAD(self):
        self._dispatch()

    def do_POST(self):
        self._dispatch()

    def do_PUT(self):
        self._dispatch()

    def do_DELETE(self):
        self._dispatch()

    def do_PATCH(self):
        self._dispatch()


def main():
    db.init_db()
    server = ThreadingHTTPServer(('0.0.0.0', PORT), ApiHandler)
    server.daemon_threads = True
    print(f'Денник Python API запущен: http://localhost:{PORT}')
    if (DIST_DIR / 'index.html').is_file():
        print(f'Фронтенд доступен: http://localhost:{PORT}')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
