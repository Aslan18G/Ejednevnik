import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Check,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Lock,
  Loader2,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from 'lucide-react'
import {
  deleteWalletCard,
  fetchBanks,
  fetchWalletCards,
  revealWalletCard,
  topUpWalletWithCard,
  type Bank,
  type BankCard,
  type CardReveal,
  type CardTopupResult,
  type Wallet as WalletData,
} from '../api'
import { formatMoney } from '../utils/format'
import {
  profileDisplayName,
  profileWalletId,
  type UserProfile,
} from '../utils/profile'

interface WalletModalProps {
  profile: UserProfile
  wallet: WalletData | null
  walletLoading: boolean
  authToken: string | null
  onWalletUpdated: (wallet: WalletData) => void
  onOpenProfile: () => void
  onClose: () => void
}

const QUICK_AMOUNTS = [500, 1000, 2000, 5000, 10000]

function formatCardInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 19)
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ')
}

function formatExpiryInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4)
  if (digits.length <= 2) return digits
  return `${digits.slice(0, 2)}/${digits.slice(2)}`
}

function cardDigits(value: string): string {
  return value.replace(/\D/g, '')
}

export function WalletModal({
  profile,
  wallet,
  walletLoading,
  authToken,
  onWalletUpdated,
  onOpenProfile,
  onClose,
}: WalletModalProps) {
  const ownerId = profileWalletId(profile)
  const ownerName = profileDisplayName(profile)

  const [banks, setBanks] = useState<Bank[]>([])
  const [banksError, setBanksError] = useState<string | null>(null)
  const [banksLoading, setBanksLoading] = useState(true)
  const [cards, setCards] = useState<BankCard[]>([])
  const [cardsLoading, setCardsLoading] = useState(false)
  const [cardsError, setCardsError] = useState<string | null>(null)

  const [bankId, setBankId] = useState('')
  const [amount, setAmount] = useState('5000')
  const [selectedCardId, setSelectedCardId] = useState<'new' | string>('new')
  const [cardNumber, setCardNumber] = useState('')
  const [holder, setHolder] = useState(profileDisplayName(profile))
  const [expiry, setExpiry] = useState('')
  const [cvv, setCvv] = useState('')
  const [label, setLabel] = useState('')
  const [saveCard, setSaveCard] = useState(Boolean(authToken))

  const [revealed, setRevealed] = useState<Record<string, CardReveal>>({})
  const [revealBusyId, setRevealBusyId] = useState<string | null>(null)
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CardTopupResult | null>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  useEffect(() => {
    setSaveCard(Boolean(authToken))
  }, [authToken])

  useEffect(() => {
    let cancelled = false
    setBanksLoading(true)
    setBanksError(null)
    fetchBanks()
      .then((list) => {
        if (!cancelled) setBanks(list)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setBanksError(
            err instanceof Error
              ? err.message
              : 'Не удалось загрузить список банков',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setBanksLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!authToken) {
      setCards([])
      setCardsError(null)
      setSelectedCardId('new')
      return
    }
    let cancelled = false
    setCardsLoading(true)
    setCardsError(null)
    fetchWalletCards(authToken)
      .then((list) => {
        if (cancelled) return
        setCards(list)
        if (list.length > 0) {
          setSelectedCardId((current) =>
            current !== 'new' && list.some((card) => card.id === current)
              ? current
              : list[0].id,
          )
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setCardsError(
            err instanceof Error
              ? err.message
              : 'Не удалось загрузить сохранённые карты',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setCardsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [authToken])

  const selectedCard = useMemo(
    () => cards.find((card) => card.id === selectedCardId) ?? null,
    [cards, selectedCardId],
  )
  const selectedBank = useMemo(
    () => banks.find((bank) => bank.id === bankId) ?? null,
    [banks, bankId],
  )
  const previewBank =
    selectedCard
      ? banks.find((bank) => bank.id === selectedCard.bankId) ?? null
      : selectedBank

  const revealCard = useCallback(
    async (cardId: string) => {
      if (!authToken) return
      setRevealBusyId(cardId)
      setCardsError(null)
      try {
        const data = await revealWalletCard(authToken, cardId)
        setRevealed((current) => ({ ...current, [cardId]: data }))
      } catch (err) {
        setCardsError(
          err instanceof Error
            ? err.message
            : 'Не удалось показать реквизиты карты',
        )
      } finally {
        setRevealBusyId(null)
      }
    },
    [authToken],
  )

  const removeCard = useCallback(
    async (cardId: string) => {
      if (!authToken) return
      setDeleteBusyId(cardId)
      setCardsError(null)
      try {
        await deleteWalletCard(authToken, cardId)
        setCards((current) => current.filter((card) => card.id !== cardId))
        setRevealed((current) => {
          const next = { ...current }
          delete next[cardId]
          return next
        })
        setSelectedCardId((current) => (current === cardId ? 'new' : current))
      } catch (err) {
        setCardsError(
          err instanceof Error
            ? err.message
            : 'Не удалось удалить карту',
        )
      } finally {
        setDeleteBusyId(null)
      }
    },
    [authToken],
  )

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setError(null)
    setResult(null)

    if (!ownerId) {
      setError('Не удалось определить владельца кошелька')
      return
    }
    const numericAmount = Number(amount.replace(/\s+/g, '').replace(',', '.'))
    if (!Number.isFinite(numericAmount) || numericAmount < 100) {
      setError('Минимальная сумма пополнения — 100 ₽')
      return
    }
    if (numericAmount > 500000) {
      setError('Максимальная сумма пополнения — 500 000 ₽')
      return
    }
    const normalizedAmount = Math.round(numericAmount)

    if (selectedCard) {
      setBusy(true)
      try {
        const response = await topUpWalletWithCard(authToken, {
          ownerId,
          ownerName,
          amount: normalizedAmount,
          bankId: selectedCard.bankId,
          bankName: selectedCard.bankName,
          cardId: selectedCard.id,
        })
        setResult(response)
        onWalletUpdated(response.wallet)
        setCvv('')
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Не удалось пополнить баланс',
        )
      } finally {
        setBusy(false)
      }
      return
    }

    if (!selectedBank) {
      setError('Выберите банк для тестового эквайринга')
      return
    }
    const digits = cardDigits(cardNumber)
    if (!/^\d{13,19}$/.test(digits)) {
      setError('Номер карты должен содержать 13–19 цифр')
      return
    }
    if (holder.trim().length < 2) {
      setError('Укажите имя держателя карты')
      return
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
      setError('Срок действия укажите в формате ММ/ГГ')
      return
    }
    if (!/^\d{3,4}$/.test(cvv)) {
      setError('Укажите корректный CVV (3–4 цифры)')
      return
    }
    if (saveCard && !authToken) {
      setError('Войдите в личный кабинет, чтобы сохранить реквизиты карты')
      return
    }

    setBusy(true)
    try {
      const response = await topUpWalletWithCard(authToken, {
        ownerId,
        ownerName,
        amount: normalizedAmount,
        bankId: selectedBank.id,
        bankName: selectedBank.name,
        number: digits,
        holder: holder.trim(),
        expiry,
        cvv,
        label: label.trim(),
        saveCard: Boolean(saveCard && authToken),
      })
      setResult(response)
      onWalletUpdated(response.wallet)
      setCvv('')
      if (response.card) {
        setCards((current) => [response.card as BankCard, ...current])
        setSelectedCardId(response.card.id)
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не удалось пополнить баланс',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="wallet-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-modal-title"
      >
        <div className="guide-head">
          <div className="guide-heading">
            <div className="wallet-modal-mark">
              <Wallet size={18} />
            </div>
            <div>
              <h2 id="wallet-modal-title">Пополнение баланса</h2>
              <p>Тестовый эквайринг: ВТБ, ТБанк, Альфа-Банк, Точка, Халва и другие банки</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Закрыть"
          >
            <X size={18} />
          </button>
        </div>

        <div className="wallet-modal-body">
          <div className="wallet-balance-row">
            <div className="wallet-balance-card">
              <span>Текущий баланс</span>
              <b>{walletLoading ? '…' : formatMoney(wallet?.balance ?? 0)}</b>
              <small>{ownerName}</small>
            </div>
            <div className="wallet-secure-note">
              <ShieldCheck size={18} />
              <div>
                <b>Реквизиты видит только владелец</b>
                <span>
                  Данные карты шифруются на сервере и привязаны к вашему личному
                  кабинету. CVV не сохраняется.
                </span>
              </div>
            </div>
          </div>

          {result && (
            <div className="wallet-success" role="status">
              <span className="wallet-success-icon">
                <Check size={18} />
              </span>
              <div>
                <b>
                  Баланс пополнен на {formatMoney(result.payment.amount)}
                </b>
                <span>
                  {result.payment.bankName} · •••• {result.payment.last4} ·
                  тестовый платёж {result.payment.id.slice(0, 8)}
                </span>
              </div>
              <button
                type="button"
                className="add-outline-btn"
                onClick={() => setResult(null)}
              >
                Пополнить ещё
              </button>
            </div>
          )}

          <form className="wallet-form" onSubmit={(e) => void handleSubmit(e)}>
            <section className="wallet-section">
              <div className="wallet-section-head">
                <h3>1. Выберите банк</h3>
                {banksLoading && (
                  <span className="wallet-inline-loading">
                    <Loader2 size={14} className="spin" /> Загружаем банки…
                  </span>
                )}
              </div>
              {banksError && <p className="hire-error">{banksError}</p>}
              {selectedCard && (
                <p className="wallet-hint">
                  Для сохранённой карты банк определяется автоматически:{' '}
                  <b>{selectedCard.bankName}</b>
                </p>
              )}
              <div className="bank-grid" role="radiogroup" aria-label="Банк">
                {banks.map((bank) => {
                  const active = selectedCard
                    ? selectedCard.bankId === bank.id
                    : bankId === bank.id
                  return (
                    <button
                      key={bank.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`bank-chip ${active ? 'active' : ''}`}
                      onClick={() => {
                        setBankId(bank.id)
                        setSelectedCardId('new')
                      }}
                    >
                      <span
                        className="bank-logo"
                        style={{ background: bank.color }}
                      >
                        {bank.short}
                      </span>
                      <span className="bank-name">{bank.name}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            <section className="wallet-section">
              <div className="wallet-section-head">
                <h3>2. Сумма пополнения</h3>
              </div>
              <div className="wallet-amount-row">
                <label className="wallet-amount-field">
                  <span>₽</span>
                  <input
                    value={amount}
                    onChange={(event) =>
                      setAmount(event.target.value.replace(/[^\d]/g, '').slice(0, 6))
                    }
                    inputMode="numeric"
                    placeholder="5000"
                    aria-label="Сумма пополнения"
                  />
                </label>
                <div className="wallet-quick-amounts">
                  {QUICK_AMOUNTS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      className={`quick-amount ${Number(amount) === value ? 'active' : ''}`}
                      onClick={() => setAmount(String(value))}
                    >
                      {formatMoney(value)}
                    </button>
                  ))}
                </div>
              </div>
              <p className="wallet-hint">
                Лимит одной операции: от 100 ₽ до 500 000 ₽. Деньги зачисляются
                мгновенно после успешной тестовой оплаты.
              </p>
            </section>

            <section className="wallet-section">
              <div className="wallet-section-head">
                <h3>3. Карта и реквизиты</h3>
                {authToken && (
                  <span className="wallet-private-badge">
                    <Lock size={12} /> Только для вас
                  </span>
                )}
              </div>

              {!authToken && (
                <div className="wallet-login-note">
                  <Lock size={15} />
                  <span>
                    Вы не вошли в личный кабинет. Можно оплатить новой картой,
                    но сохранение реквизитов и просмотр сохранённых карт
                    доступны только после входа — их видите только вы.
                  </span>
                  <button
                    type="button"
                    className="add-outline-btn"
                    onClick={onOpenProfile}
                  >
                    Войти
                  </button>
                </div>
              )}

              {authToken && (
                <div className="saved-cards">
                  {cardsLoading && (
                    <span className="wallet-inline-loading">
                      <Loader2 size={14} className="spin" /> Загружаем карты…
                    </span>
                  )}
                  {cardsError && <p className="hire-error">{cardsError}</p>}
                  {cards.map((card) => {
                    const active = selectedCardId === card.id
                    const reveal = revealed[card.id]
                    return (
                      <div
                        key={card.id}
                        className={`saved-card ${active ? 'active' : ''}`}
                      >
                        <label className="saved-card-main">
                          <input
                            type="radio"
                            name="saved-card"
                            checked={active}
                            onChange={() => setSelectedCardId(card.id)}
                          />
                          <span
                            className="bank-logo"
                            style={{
                              background:
                                banks.find((b) => b.id === card.bankId)?.color ??
                                '#475569',
                            }}
                          >
                            {banks.find((b) => b.id === card.bankId)?.short ?? 'Б'}
                          </span>
                          <span className="saved-card-text">
                            <b>
                              {card.bankName} ·{' '}
                              {reveal
                                ? reveal.number.replace(
                                    /(\d{4})(?=\d)/g,
                                    '$1 ',
                                  )
                                : card.maskedNumber ||
                                  `•••• •••• •••• ${card.last4}`}
                            </b>
                            <small>
                              {card.holder} · {card.expiry}
                              {card.label ? ` · ${card.label}` : ''}
                            </small>
                          </span>
                        </label>
                        <div className="saved-card-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title={
                              reveal
                                ? 'Скрыть реквизиты'
                                : 'Показать реквизиты (видите только вы)'
                            }
                            aria-label={
                              reveal
                                ? 'Скрыть реквизиты'
                                : 'Показать реквизиты'
                            }
                            disabled={revealBusyId === card.id}
                            onClick={() => {
                              if (reveal) {
                                setRevealed((current) => {
                                  const next = { ...current }
                                  delete next[card.id]
                                  return next
                                })
                              } else {
                                void revealCard(card.id)
                              }
                            }}
                          >
                            {revealBusyId === card.id ? (
                              <Loader2 size={15} className="spin" />
                            ) : reveal ? (
                              <EyeOff size={15} />
                            ) : (
                              <Eye size={15} />
                            )}
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Удалить карту"
                            aria-label="Удалить карту"
                            disabled={deleteBusyId === card.id}
                            onClick={() => void removeCard(card.id)}
                          >
                            {deleteBusyId === card.id ? (
                              <Loader2 size={15} className="spin" />
                            ) : (
                              <Trash2 size={15} />
                            )}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                  <button
                    type="button"
                    className={`new-card-switch ${selectedCardId === 'new' ? 'active' : ''}`}
                    onClick={() => setSelectedCardId('new')}
                  >
                    <CreditCard size={15} />
                    Оплатить новой картой
                  </button>
                </div>
              )}

              {!selectedCard && (
                <div className="card-entry-grid">
                  <label className="wallet-field wallet-field-wide">
                    <span>Номер карты</span>
                    <input
                      value={cardNumber}
                      onChange={(event) =>
                        setCardNumber(formatCardInput(event.target.value))
                      }
                      placeholder="0000 0000 0000 0000"
                      inputMode="numeric"
                      autoComplete="cc-number"
                      maxLength={23}
                    />
                  </label>
                  <label className="wallet-field">
                    <span>Держатель карты</span>
                    <input
                      value={holder}
                      onChange={(event) => setHolder(event.target.value)}
                      placeholder="IVAN IVANOV"
                      maxLength={80}
                      autoComplete="cc-name"
                    />
                  </label>
                  <label className="wallet-field">
                    <span>Срок действия</span>
                    <input
                      value={expiry}
                      onChange={(event) =>
                        setExpiry(formatExpiryInput(event.target.value))
                      }
                      placeholder="ММ/ГГ"
                      inputMode="numeric"
                      maxLength={5}
                      autoComplete="cc-exp"
                    />
                  </label>
                  <label className="wallet-field">
                    <span>CVV</span>
                    <input
                      value={cvv}
                      onChange={(event) =>
                        setCvv(event.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder="•••"
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      autoComplete="cc-csc"
                    />
                  </label>
                  <label className="wallet-field wallet-field-wide">
                    <span>Название карты (необязательно)</span>
                    <input
                      value={label}
                      onChange={(event) => setLabel(event.target.value)}
                      placeholder="Например, зарплатная"
                      maxLength={40}
                    />
                  </label>
                  {authToken && (
                    <label className="wallet-save-check wallet-field-wide">
                      <input
                        type="checkbox"
                        checked={saveCard}
                        onChange={(event) => setSaveCard(event.target.checked)}
                      />
                      <span>
                        <b>Сохранить реквизиты в личном кабинете</b>
                        <small>
                          Карта будет видна только вам под вашим паролем.
                          Данные зашифрованы, CVV не хранится.
                        </small>
                      </span>
                    </label>
                  )}
                </div>
              )}

              <div className="card-preview-wrap">
                <div
                  className="bank-card-preview"
                  style={{
                    background: previewBank
                      ? `linear-gradient(135deg, ${previewBank.color}, #141a2e 130%)`
                      : 'linear-gradient(135deg, #2b3355, #141a2e)',
                  }}
                >
                  <div className="bank-card-top">
                    <span className="bank-card-bank">
                      <Landmark size={15} />
                      {selectedCard
                        ? selectedCard.bankName
                        : selectedBank?.name ?? 'Выберите банк'}
                    </span>
                    <span className="bank-card-chip" aria-hidden="true" />
                  </div>
                  <div className="bank-card-number">
                    {selectedCard
                      ? revealed[selectedCard.id]
                        ? revealed[selectedCard.id].number.replace(
                            /(\d{4})(?=\d)/g,
                            '$1 ',
                          )
                        : selectedCard.maskedNumber ||
                          `•••• •••• •••• ${selectedCard.last4}`
                      : cardNumber
                        ? cardNumber
                          .split('')
                          .map((ch, index) => (index < cardNumber.length - 4 && /\d/.test(ch) ? '•' : ch))
                          .join('')
                        : '•••• •••• •••• ••••'}
                  </div>
                  <div className="bank-card-bottom">
                    <span>{selectedCard ? selectedCard.holder : holder || 'ИМЯ ДЕРЖАТЕЛЯ'}</span>
                    <span>{selectedCard ? selectedCard.expiry : expiry || 'ММ/ГГ'}</span>
                  </div>
                </div>
                <div className="card-preview-side">
                  <h4>Тестовый эквайринг</h4>
                  <p>
                    Оплата проходит в тестовом режиме: можно использовать любые
                    корректные цифры карты, срока и CVV. Реальные деньги не
                    списываются, баланс «Денник» пополняется сразу.
                  </p>
                  <ul>
                    <li>ВТБ, ТБанк, Альфа-Банк, Точка, Халва</li>
                    <li>СберБанк, Газпромбанк, Райффайзен, Росбанк</li>
                    <li>Совкомбанк, Открытие, Почта Банк, МТС, Ozon, Яндекс</li>
                    <li>Ак Барс, Уралсиб, РНКБ, МКБ, Локо, Хоум, Ренессанс и др.</li>
                  </ul>
                </div>
              </div>
            </section>

            {error && <p className="hire-error wallet-error">{error}</p>}

            <div className="wallet-form-footer">
              <button
                type="button"
                className="add-outline-btn"
                onClick={onClose}
              >
                Отмена
              </button>
              <button
                type="submit"
                className="btn-primary wallet-pay-btn"
                disabled={busy || banksLoading}
              >
                {busy ? (
                  <>
                    <Loader2 size={16} className="spin" />
                    Проводим тестовый платёж…
                  </>
                ) : (
                  <>
                    <CreditCard size={16} />
                    Пополнить на{' '}
                    {formatMoney(
                      Math.max(0, Math.min(500000, Number(amount) || 0)),
                    )}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
