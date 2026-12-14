import re
import uuid


class HttpError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status
        self.message = message


DATE_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')
TIME_RE = re.compile(r'^([01]\d|2[0-3]):[0-5]\d$')
EMAIL_RE = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')

CATEGORIES = {'work', 'personal', 'health', 'study', 'home'}
PRIORITIES = {'low', 'medium', 'high'}
WORKOUT_TYPES = {'strength', 'cardio', 'running', 'swimming', 'cycling', 'stretching'}
THEMES = {'dark', 'light'}
TRAINER_SPECIALTIES = {'strength', 'swimming', 'running', 'cycling', 'stretching', 'cardio', 'nutrition', 'rehab'}
PROMOTION_PLANS = {'boost', 'top', 'premium'}


def require_object(value, label):
    if not isinstance(value, dict):
        raise HttpError(400, f'{label}: ожидается объект')
    return value


def clean_text(value, max_len):
    return value.strip()[:max_len] if isinstance(value, str) else ''


def validate_date_key(value):
    if not isinstance(value, str) or not DATE_RE.match(value):
        raise HttpError(400, 'Дата должна быть в формате ГГГГ-ММ-ДД')
    year, month, day = [int(x) for x in value.split('-')]
    try:
        import datetime
        datetime.date(year, month, day)
    except Exception:
        raise HttpError(400, 'Некорректная дата')
    return value


def validate_theme(payload):
    body = require_object(payload, 'Запрос')
    theme = body.get('theme')
    if theme not in THEMES:
        raise HttpError(400, 'Тема должна быть «dark» или «light»')
    return theme


def validate_day_payload(payload):
    body = require_object(payload, 'День')
    note = body.get('note') if isinstance(body.get('note'), str) else ''
    raw_tasks = body.get('tasks', [])
    raw_workouts = body.get('workouts', [])
    if not isinstance(raw_tasks, list):
        raise HttpError(400, 'Поле tasks должно быть массивом')
    if not isinstance(raw_workouts, list):
        raise HttpError(400, 'Поле workouts должно быть массивом')
    if len(raw_tasks) > 500:
        raise HttpError(400, 'Слишком много задач (максимум 500)')
    if len(raw_workouts) > 100:
        raise HttpError(400, 'Слишком много тренировок (максимум 100)')

    task_ids = set()
    tasks = []
    for index, raw in enumerate(raw_tasks):
        item = require_object(raw, f'Задача #{index + 1}')
        title = clean_text(item.get('title'), 140)
        if not title:
            raise HttpError(400, f'Задача #{index + 1}: пустое название')
        tid = clean_text(item.get('id'), 64)
        if not tid or tid in task_ids:
            tid = str(uuid.uuid4())
        task_ids.add(tid)
        time_value = item.get('time', '')
        time_value = time_value.strip() if isinstance(time_value, str) else ''
        if time_value and not TIME_RE.match(time_value):
            raise HttpError(400, f'Задача #{index + 1}: некорректное время')
        category = item.get('category', 'work')
        if category not in CATEGORIES:
            raise HttpError(400, f'Задача #{index + 1}: неизвестная категория')
        priority = item.get('priority', 'medium')
        if priority not in PRIORITIES:
            raise HttpError(400, f'Задача #{index + 1}: неизвестный приоритет')
        created = item.get('createdAt')
        created = int(created) if isinstance(created, (int, float)) else int(__import__('time').time() * 1000)
        tasks.append({'id': tid, 'title': title, 'time': time_value, 'category': category,
                      'priority': priority, 'done': bool(item.get('done')), 'createdAt': created})

    workout_ids = set()
    exercise_ids = set()
    workouts = []
    for index, raw in enumerate(raw_workouts):
        item = require_object(raw, f'Тренировка #{index + 1}')
        title = clean_text(item.get('title'), 100)
        if not title:
            raise HttpError(400, f'Тренировка #{index + 1}: пустое название')
        wid = clean_text(item.get('id'), 64)
        if not wid or wid in workout_ids:
            wid = str(uuid.uuid4())
        workout_ids.add(wid)
        wtype = item.get('type', 'strength')
        if wtype not in WORKOUT_TYPES:
            raise HttpError(400, f'Тренировка #{index + 1}: неизвестный тип')
        raw_items = item.get('items', [])
        if not isinstance(raw_items, list):
            raise HttpError(400, f'Тренировка #{index + 1}: items должен быть массивом')
        if len(raw_items) > 100:
            raise HttpError(400, f'Тренировка #{index + 1}: слишком много упражнений')
        exercises = []
        for ex_index, raw_ex in enumerate(raw_items):
            ex = require_object(raw_ex, f'Упражнение #{ex_index + 1}')
            name = clean_text(ex.get('name'), 70)
            if not name:
                raise HttpError(400, f'Упражнение #{ex_index + 1}: пустое название')
            eid = clean_text(ex.get('id'), 64)
            if not eid or eid in exercise_ids:
                eid = str(uuid.uuid4())
            exercise_ids.add(eid)
            exercises.append({'id': eid, 'name': name,
                              'sets': clean_text(ex.get('sets'), 10),
                              'reps': clean_text(ex.get('reps'), 10),
                              'weight': clean_text(ex.get('weight'), 10)})
        duration = item.get('duration')
        duration = int(duration) if isinstance(duration, (int, float)) else 0
        duration = max(0, min(600, duration))
        created = item.get('createdAt')
        created = int(created) if isinstance(created, (int, float)) else int(__import__('time').time() * 1000)
        workouts.append({'id': wid, 'title': title, 'type': wtype, 'duration': duration,
                         'done': bool(item.get('done')), 'createdAt': created, 'items': exercises})
    return {'note': note[:20000], 'tasks': tasks, 'workouts': workouts}


def validate_chat_create(payload):
    body = require_object(payload, 'Запрос')
    student_id = clean_text(body.get('studentId'), 64)
    student_name = clean_text(body.get('studentName'), 80)
    trainer_id = clean_text(body.get('trainerId'), 80)
    if not student_id:
        raise HttpError(400, 'Не указан идентификатор ученика')
    if not trainer_id:
        raise HttpError(400, 'Не указан тренер')
    plan = clean_text(body.get('plan'), 60)
    price = 0
    if body.get('price') is not None:
        if not isinstance(body.get('price'), (int, float)) or body['price'] < 0:
            raise HttpError(400, 'Некорректная стоимость')
        price = round(body['price'])
    message = ''
    if body.get('message') is not None:
        if not isinstance(body.get('message'), str):
            raise HttpError(400, 'Сообщение должно быть строкой')
        message = body['message'].strip()[:2000]
    client_kind = 'company' if body.get('clientKind') == 'company' else 'student'
    return {
        'studentId': student_id,
        'studentName': student_name or ('Компания' if client_kind == 'company' else 'Ученик'),
        'trainerId': trainer_id, 'clientKind': client_kind, 'plan': plan, 'price': price,
        'message': message, 'honestyConfirmed': body.get('honestyConfirmed') is True,
        'policyAccepted': body.get('policyAccepted') is True,
        'declaration': clean_text(body.get('declaration'), 300),
    }


def validate_trainer_payload(payload):
    body = require_object(payload, 'Анкета тренера')
    name = clean_text(body.get('name'), 80)
    title = clean_text(body.get('title'), 100)
    if not name:
        raise HttpError(400, 'Укажите имя тренера')
    if not title:
        raise HttpError(400, 'Укажите специализацию или должность')
    raw_specs = body.get('specialties') if isinstance(body.get('specialties'), list) else []
    specialties = list(dict.fromkeys(s for s in raw_specs if s in TRAINER_SPECIALTIES))
    if not specialties:
        raise HttpError(400, 'Выберите хотя бы одно направление')
    try:
        price_value = float(body.get('price'))
    except Exception:
        raise HttpError(400, 'Цена за занятие должна быть от 300 до 100 000 ₽')
    if price_value < 300 or price_value > 100000:
        raise HttpError(400, 'Цена за занятие должна быть от 300 до 100 000 ₽')
    try:
        experience = int(body.get('experienceYears') or 0)
    except Exception:
        experience = 0
    experience = max(0, min(60, experience))
    raw_tags = body.get('tags') if isinstance(body.get('tags'), list) else []
    tags = [t.strip()[:40] for t in raw_tags if isinstance(t, str) and t.strip()][:10]
    raw_portfolio = body.get('portfolio') if isinstance(body.get('portfolio'), list) else []
    portfolio = []
    for item in raw_portfolio:
        if not isinstance(item, dict):
            continue
        item_title = clean_text(item.get('title'), 100)
        if not item_title:
            continue
        portfolio.append({'id': item.get('id') if isinstance(item.get('id'), str) and item.get('id') else str(uuid.uuid4()),
                          'title': item_title, 'description': clean_text(item.get('description'), 600),
                          'result': clean_text(item.get('result'), 160),
                          'image': clean_text(item.get('image'), 500)})
    portfolio = portfolio[:12]
    color = body.get('color') if isinstance(body.get('color'), str) and re.match(r'^#[0-9a-fA-F]{6}$', body.get('color') or '') else '#7c6cff'
    color2 = body.get('color2') if isinstance(body.get('color2'), str) and re.match(r'^#[0-9a-fA-F]{6}$', body.get('color2') or '') else '#39d4c4'
    return {'name': name, 'title': title, 'specialties': specialties, 'city': clean_text(body.get('city'), 80),
            'price': round(price_value), 'experienceYears': experience, 'bio': clean_text(body.get('bio'), 1200),
            'tags': tags, 'portfolio': portfolio, 'color': color, 'color2': color2,
            'ownerId': clean_text(body.get('ownerId'), 120)}


def validate_promote_payload(payload):
    body = require_object(payload, 'Запрос продвижения')
    plan = body.get('plan') or ''
    if plan and plan not in PROMOTION_PLANS:
        raise HttpError(400, 'Неизвестный тариф продвижения')
    return plan


def validate_wallet_topup(payload):
    body = require_object(payload, 'Пополнение')
    owner_id = clean_text(body.get('ownerId'), 120)
    owner_name = clean_text(body.get('ownerName'), 80)
    if not owner_id:
        raise HttpError(400, 'Не указан владелец кошелька')
    try:
        amount = int(round(float(body.get('amount'))))
    except Exception:
        raise HttpError(400, 'Сумма пополнения должна быть от 100 до 500 000 ₽')
    if amount < 100 or amount > 500000:
        raise HttpError(400, 'Сумма пополнения должна быть от 100 до 500 000 ₽')
    return owner_id, owner_name, amount


def validate_escrow_actor(payload, field='actorId'):
    body = require_object(payload, 'Запрос')
    value = clean_text(body.get(field), 120)
    if not value:
        raise HttpError(400, 'Не указан участник сделки')
    return value


def validate_order_payload(payload):
    body = require_object(payload, 'Заказ')
    owner_id = clean_text(body.get('ownerId'), 120)
    owner_name = clean_text(body.get('ownerName'), 80)
    product_id = clean_text(body.get('productId'), 80)
    if not owner_id:
        raise HttpError(400, 'Не указан покупатель')
    if not product_id:
        raise HttpError(400, 'Не указан товар')
    return owner_id, owner_name, product_id, body.get('useBonus') is True


def validate_message_payload(payload):
    body = require_object(payload, 'Сообщение')
    sender = body.get('sender')
    if sender not in ('student', 'trainer'):
        raise HttpError(400, 'Неизвестный отправитель')
    if not isinstance(body.get('text'), str):
        raise HttpError(400, 'Текст сообщения должен быть строкой')
    text = body['text'].strip()[:2000]
    if not text:
        raise HttpError(400, 'Пустое сообщение')
    return sender, text


def validate_read_payload(payload):
    body = require_object(payload, 'Запрос')
    role = body.get('role')
    if role not in ('student', 'trainer'):
        raise HttpError(400, 'Неизвестная роль')
    return role


def validate_review_payload(payload):
    body = require_object(payload, 'Отзыв')
    author_id = clean_text(body.get('authorId'), 120)
    if not author_id:
        raise HttpError(400, 'Не указан автор отзыва')
    author_name = clean_text(body.get('authorName'), 80) or 'Клиент'
    try:
        rating = int(body.get('rating'))
    except Exception:
        raise HttpError(400, 'Оценка должна быть от 1 до 5')
    if not isinstance(body.get('rating'), (int, float)) or int(body['rating']) != body['rating'] or rating < 1 or rating > 5:
        raise HttpError(400, 'Оценка должна быть от 1 до 5')
    text = body['text'].strip()[:1000] if isinstance(body.get('text'), str) else ''
    if len(text) < 5:
        raise HttpError(400, 'Напишите отзыв подробнее — минимум 5 символов')
    if body.get('confirmedReal') is not True:
        raise HttpError(400, 'Подтвердите, что отзыв честный. За ложные отзывы предусмотрен штраф 500 000 ₽.')
    return {'authorId': author_id, 'authorName': author_name, 'rating': rating, 'text': text,
            'confirmedReal': True}


def validate_register_payload(payload):
    body = require_object(payload, 'Регистрация')
    name = clean_text(body.get('name'), 80)
    email = clean_text(body.get('email'), 120).lower()
    if not name:
        raise HttpError(400, 'Укажите имя')
    if not EMAIL_RE.match(email):
        raise HttpError(400, 'Укажите корректный email')
    password = body.get('password') if isinstance(body.get('password'), str) else ''
    if len(password) < 6:
        raise HttpError(400, 'Пароль должен быть не короче 6 символов')
    role = body.get('role') if body.get('role') in ('student', 'trainer', 'company') else 'student'
    company_name = clean_text(body.get('companyName'), 80)
    return {'name': name, 'email': email, 'password': password[:200], 'role': role,
            'companyName': (company_name or name) if role == 'company' else ''}


def validate_login_payload(payload):
    body = require_object(payload, 'Вход')
    email = clean_text(body.get('email'), 120).lower()
    password = body.get('password') if isinstance(body.get('password'), str) else ''
    if not email or not password:
        raise HttpError(400, 'Введите email и пароль')
    return email, password[:200]


def validate_profile_update_payload(payload):
    body = require_object(payload, 'Профиль')
    mode = body.get('mode') if body.get('mode') in ('student', 'trainer', 'company') else 'student'
    color = body.get('trainerColor') if isinstance(body.get('trainerColor'), str) and re.match(r'^#[0-9a-fA-F]{6}$', body.get('trainerColor') or '') else '#7c6cff'
    color2 = body.get('trainerColor2') if isinstance(body.get('trainerColor2'), str) and re.match(r'^#[0-9a-fA-F]{6}$', body.get('trainerColor2') or '') else '#39d4c4'
    return {'mode': mode, 'studentName': clean_text(body.get('studentName'), 80) or 'Ученик',
            'trainerId': clean_text(body.get('trainerId'), 120), 'trainerName': clean_text(body.get('trainerName'), 80),
            'trainerColor': color, 'trainerColor2': color2, 'companyName': clean_text(body.get('companyName'), 80) or 'Компания'}


def validate_workout_share_payload(payload):
    body = require_object(payload, 'Результат тренировки')
    student_id = clean_text(body.get('studentId'), 120)
    student_name = clean_text(body.get('studentName'), 80) or 'Ученик'
    client_kind = 'company' if body.get('clientKind') == 'company' else 'student'
    trainer_id = clean_text(body.get('trainerId'), 120)
    title = clean_text(body.get('title'), 120) or 'Тренировка'
    if not student_id:
        raise HttpError(400, 'Не указан ученик')
    if not trainer_id:
        raise HttpError(400, 'Не указан тренер')
    wtype = clean_text(body.get('type'), 40) or 'strength'
    try:
        duration = max(0, min(600, round(float(body.get('duration') or 0))))
    except Exception:
        duration = 0
    raw_exercises = body.get('exercises') if isinstance(body.get('exercises'), list) else []
    exercises = []
    for item in raw_exercises[:40]:
        if not isinstance(item, dict):
            continue
        name = clean_text(item.get('name'), 80)
        if not name:
            continue
        exercises.append({'name': name, 'sets': clean_text(item.get('sets'), 20),
                          'reps': clean_text(item.get('reps'), 20),
                          'weight': clean_text(item.get('weight'), 20)})
    return {'studentId': student_id, 'studentName': student_name, 'clientKind': client_kind,
            'trainerId': trainer_id, 'title': title, 'type': wtype, 'duration': duration,
            'dayKey': clean_text(body.get('dayKey'), 20), 'comment': clean_text(body.get('comment'), 600),
            'exercises': exercises}


def validate_sanction_payload(payload):
    body = require_object(payload, 'Жалоба на компанию')
    company_id = clean_text(body.get('companyId'), 120)
    company_name = clean_text(body.get('companyName'), 80) or 'Компания'
    reason = body['reason'].strip()[:500] if isinstance(body.get('reason'), str) else ''
    if not company_id:
        raise HttpError(400, 'Не указана компания')
    if len(reason) < 5:
        raise HttpError(400, 'Опишите нарушение компании')
    return {'companyId': company_id, 'companyName': company_name, 'reason': reason,
            'violationType': 'refusal' if body.get('violationType') == 'refusal' else 'evasion'}


def validate_support_message_payload(payload):
    body = require_object(payload, 'Сообщение в поддержку')
    user_key = clean_text(body.get('userKey'), 120)
    user_name = clean_text(body.get('userName'), 80) or 'Пользователь'
    user_role = body.get('userRole') if body.get('userRole') in ('client', 'employee', 'company') else 'client'
    text = body['text'].strip()[:1500] if isinstance(body.get('text'), str) else ''
    if not user_key:
        raise HttpError(400, 'Не указан пользователь')
    if not text:
        raise HttpError(400, 'Введите сообщение')
    return {'userKey': user_key, 'userRole': user_role, 'userName': user_name, 'text': text}


def validate_support_reply_payload(payload):
    body = require_object(payload, 'Ответ поддержки')
    sender = 'support' if body.get('sender') == 'support' else 'user'
    text = body['text'].strip()[:1500] if isinstance(body.get('text'), str) else ''
    if not text:
        raise HttpError(400, 'Введите сообщение')
    return sender, text


def validate_card_payload(payload):
    body = require_object(payload, 'Реквизиты карты')
    bank_id = clean_text(body.get('bankId'), 40)
    bank_name = clean_text(body.get('bankName'), 80)
    holder = clean_text(body.get('holder'), 80)
    number = re.sub(r'\s+', '', body.get('number')) if isinstance(body.get('number'), str) else ''
    expiry = clean_text(body.get('expiry'), 5)
    label = clean_text(body.get('label'), 40)
    if not bank_id:
        raise HttpError(400, 'Выберите банк')
    if not re.match(r'^\d{13,19}$', number):
        raise HttpError(400, 'Номер карты должен содержать 13–19 цифр')
    if len(holder) < 2:
        raise HttpError(400, 'Укажите имя держателя карты')
    if not re.match(r'^(0[1-9]|1[0-2])/\d{2}$', expiry):
        raise HttpError(400, 'Срок действия укажите в формате ММ/ГГ')
    return {'bankId': bank_id, 'bankName': bank_name or bank_id, 'holder': holder,
            'number': number, 'expiry': expiry, 'label': label}


def validate_card_topup_payload(payload):
    body = require_object(payload, 'Пополнение картой')
    owner_id = clean_text(body.get('ownerId'), 120)
    owner_name = clean_text(body.get('ownerName'), 80)
    try:
        amount = int(round(float(body.get('amount'))))
    except Exception:
        raise HttpError(400, 'Укажите сумму пополнения')
    if not owner_id:
        raise HttpError(400, 'Не указан владелец кошелька')
    if amount < 100 or amount > 500000:
        raise HttpError(400, 'Сумма пополнения должна быть от 100 до 500 000 ₽')
    bank_id = clean_text(body.get('bankId'), 40)
    bank_name = clean_text(body.get('bankName'), 80)
    card_id = clean_text(body.get('cardId'), 80)
    if not card_id:
        if not bank_id:
            raise HttpError(400, 'Выберите банк для тестового эквайринга')
        card = validate_card_payload({
            'bankId': bank_id, 'bankName': bank_name, 'holder': body.get('holder'),
            'number': body.get('number'), 'expiry': body.get('expiry'), 'label': body.get('label'),
        })
        cvv = clean_text(body.get('cvv'), 4)
        if not re.match(r'^\d{3,4}$', cvv):
            raise HttpError(400, 'Укажите корректный CVV')
    else:
        card = None
    return {'ownerId': owner_id, 'ownerName': owner_name, 'amount': amount, 'bankId': bank_id,
            'bankName': bank_name, 'cardId': card_id, 'card': card,
            'saveCard': body.get('saveCard') is True}
