import { useEffect, useMemo, useState } from 'react'
import {
  BadgePercent,
  BicepsFlexed,
  Check,
  ChevronDown,
  Disc3,
  Dumbbell,
  Loader2,
  Lock,
  Package,
  Pill,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Truck,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  createOrder,
  fetchLoyalty,
  fetchOrders,
  fetchProducts,
  type Order,
  type Product,
  type TrainerLoyalty,
  type Wallet as WalletType,
} from '../api'
import { formatMoney, getInitials } from '../utils/format'
import { profileDisplayName, profileWalletId, type UserProfile } from '../utils/profile'

interface StoreViewProps {
  profile: UserProfile
  wallet: WalletType | null
  walletLoading: boolean
  onTopUp: (amount: number) => Promise<void>
  onWalletChanged: () => void
  initialTarget?: { category?: string; productId?: string } | null
  onInitialTargetHandled?: () => void
}

const CATEGORY_META: Record<
  string,
  { label: string; icon: LucideIcon; color: string }
> = {
  nutrition: { label: 'Спортпит', icon: Pill, color: '#8bd450' },
  dumbbells: { label: 'Гантели', icon: Dumbbell, color: '#ff7eb6' },
  bars: { label: 'Грифы', icon: BicepsFlexed, color: '#6cb6ff' },
  plates: { label: 'Блины', icon: Disc3, color: '#b07cff' },
  equipment: { label: 'Тренажёры', icon: Package, color: '#ff9f43' },
  accessories: { label: 'Аксессуары', icon: ShoppingBag, color: '#39d4c4' },
}

const CATEGORY_IDS = Object.keys(CATEGORY_META)

type SortMode = 'popular' | 'priceAsc' | 'priceDesc'

export function StoreView({
  profile,
  wallet,
  walletLoading,
  onTopUp,
  onWalletChanged,
  initialTarget,
  onInitialTargetHandled,
}: StoreViewProps) {
  const [products, setProducts] = useState<Product[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortMode>('popular')
  const [selected, setSelected] = useState<Product | null>(null)
  const [buying, setBuying] = useState(false)
  const [orderError, setOrderError] = useState<string | null>(null)
  const [toppingUp, setToppingUp] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [loyalty, setLoyalty] = useState<TrainerLoyalty | null>(null)

  const ownerId = profileWalletId(profile)
  const ownerName = profileDisplayName(profile)
  const activeLoyalty = loyalty?.active ? loyalty : null

  const priceForProduct = (product: Product) =>
    activeLoyalty
      ? Math.max(
          1,
          Math.round(
            product.price * (1 - activeLoyalty.discountPercent / 100),
          ),
        )
      : product.price

  useEffect(() => {
    if (profile.mode !== 'trainer' || !profile.trainerId) {
      setLoyalty(null)
      return
    }
    let cancelled = false
    fetchLoyalty(profile.trainerId)
      .then((data) => {
        if (!cancelled) setLoyalty(data)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [profile.mode, profile.trainerId, orders.length])

  const loadProducts = async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await fetchProducts()
      setProducts(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить товары')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadProducts()
  }, [])

  useEffect(() => {
    if (!ownerId) {
      setOrders([])
      return
    }
    let cancelled = false
    fetchOrders(ownerId)
      .then((list) => {
        if (!cancelled) setOrders(list)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [ownerId])

  useEffect(() => {
    if (!successMessage) return
    const timer = window.setTimeout(() => setSuccessMessage(null), 5000)
    return () => window.clearTimeout(timer)
  }, [successMessage])

  useEffect(() => {
    if (!initialTarget) return
    if (initialTarget.category) setCategory(initialTarget.category)
    if (initialTarget.productId) {
      if (products.length === 0) return
      const found = products.find(
        (product) => product.id === initialTarget.productId,
      )
      if (found) {
        setOrderError(null)
        setSelected(found)
      }
    }
    onInitialTargetHandled?.()
  }, [initialTarget, products, onInitialTargetHandled])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const list = products.filter((product) => {
      if (category !== 'all' && product.category !== category) return false
      if (!needle) return true
      return [
        product.name,
        product.brand,
        product.description,
        product.seller,
        product.tags.join(' '),
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
    return [...list].sort((a, b) => {
      if (a.sponsored !== b.sponsored) return a.sponsored ? -1 : 1
      if (sort === 'priceAsc') return a.price - b.price
      if (sort === 'priceDesc') return b.price - a.price
      return b.rating - a.rating || b.reviewsCount - a.reviewsCount
    })
  }, [products, category, query, sort])

  const handleTopUp = async (amount: number) => {
    if (toppingUp) return
    setToppingUp(true)
    setOrderError(null)
    try {
      await onTopUp(Math.max(100, Math.ceil(amount)))
    } catch (err) {
      setOrderError(
        err instanceof Error ? err.message : 'Не удалось пополнить кошелёк',
      )
    } finally {
      setToppingUp(false)
    }
  }

  const handleBuy = async (useBonus = false) => {
    if (!selected || !ownerId || buying) return
    setBuying(true)
    setOrderError(null)
    try {
      const result = await createOrder(
        ownerId,
        ownerName,
        selected.id,
        useBonus,
      )
      setOrders((prev) => [result.order, ...prev])
      onWalletChanged()
      setSuccessMessage(
        useBonus
          ? `Заказ оформлен бесплатно за бонусы: «${result.order.productName}» (${formatMoney(result.order.amount)} бонусов).`
          : `Заказ оформлен: «${result.order.productName}» за ${formatMoney(result.order.amount)}${
              result.order.discountPercent
                ? ` (скидка ${result.order.discountPercent}%)`
                : ''
            }.`,
      )
      setSelected(null)
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Не удалось оформить заказ')
    } finally {
      setBuying(false)
    }
  }

  const selectedPrice = selected ? priceForProduct(selected) : 0
  const selectedShortfall = selected && wallet
    ? Math.max(0, selectedPrice - wallet.balance)
    : selectedPrice
  const canUseBonus = Boolean(
    selected &&
      wallet &&
      wallet.bonusBalance >= selectedPrice &&
      profile.mode === 'trainer',
  )

  return (
    <div className="store-view">
      <section className="market-hero store-hero">
        <div className="market-hero-text">
          <div className="hero-eyebrow">
            <span>Магазин · реклама партнёров</span>
            <span className="today-badge">Скидки</span>
          </div>
          <h1>Спортпит и инвентарь для тренировок</h1>
          <p>
            Протеин, гейнер, креатин и витамины, а также гантели, грифы, блины и
            аксессуары для домашнего зала. Оплачивайте с баланса — заказы
            сохраняются в истории.
          </p>
          <div className="market-stats">
            <span>
              <b>{products.length || 21}</b> товаров
            </span>
            <span>
              <b>{CATEGORY_IDS.length}</b> категорий
            </span>
            <span>
              <b>−20%</b> по акциям
            </span>
            <span>
              <b>DENNIK15</b> промокод
            </span>
          </div>
        </div>
        <div className="market-hero-tile" aria-hidden="true">
          <Store size={34} />
        </div>
      </section>

      {profile.mode === 'trainer' && loyalty && (
        <section
          className={`loyalty-card ${loyalty.active ? 'active' : ''}`}
        >
          <span className="loyalty-icon">
            <Sparkles size={19} />
          </span>
          <div className="loyalty-text">
            <b>
              {loyalty.active
                ? `Лояльность активна: скидка ${loyalty.discountPercent}% и бонусы ${formatMoney(loyalty.bonusBalance)}`
                : 'Программа лояльности для тренеров'}
            </b>
            <p>
              {loyalty.active
                ? 'Оплата труда выше тарифа: максимальное продвижение «Премиум», скидка 1,2–5% каждый месяц, бонусы 5% от оплаты и ежегодный бонус ×2. Бонусами можно купить товар полностью бесплатно за счёт компании — например, пару гантелей.'
                : `Если компания платит выше вашего тарифа (свыше ${formatMoney(loyalty.threshold)}), автоматически включается максимальное продвижение «Премиум», скидка 1,2–5% каждый месяц и начисляются бонусы для бесплатных покупок за счёт компании.`}
            </p>
          </div>
        </section>
      )}

      <section className="ad-banners">
        <button
          type="button"
          className="ad-banner nutrition-ad"
          onClick={() => {
            setCategory('nutrition')
            setQuery('')
          }}
        >
          <span className="ad-label">Реклама</span>
          <span className="ad-banner-icon">
            <Pill size={24} />
          </span>
          <span className="ad-banner-text">
            <b>Спортпит со скидкой до 20%</b>
            <small>
              Протеин, гейнер, креатин и витамины. Промокод DENNIK15.
            </small>
          </span>
        </button>
        <button
          type="button"
          className="ad-banner equipment-ad"
          onClick={() => {
            setCategory('dumbbells')
            setQuery('')
          }}
        >
          <span className="ad-label">Реклама</span>
          <span className="ad-banner-icon">
            <Dumbbell size={24} />
          </span>
          <span className="ad-banner-text">
            <b>Гантели, гриф и блины для зала</b>
            <small>
              Разборные гантели, олимпийские грифы и обрезиненные блины.
            </small>
          </span>
        </button>
      </section>

      <section className="filters-card card">
        <div className="filters-row">
          <label className="filter-search">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Название товара, бренд или категория"
              aria-label="Поиск по магазину"
            />
          </label>
          <label className="filter-select">
            <span className="select-wrap">
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortMode)}
                aria-label="Сортировка товаров"
              >
                <option value="popular">По популярности</option>
                <option value="priceAsc">Сначала дешевле</option>
                <option value="priceDesc">Сначала дороже</option>
              </select>
              <ChevronDown size={14} />
            </span>
          </label>
          <div className="store-balance">
            <Wallet size={15} />
            <span>Баланс:</span>
            <b>
              {walletLoading
                ? '…'
                : wallet
                  ? formatMoney(wallet.balance)
                  : '0 ₽'}
            </b>
          </div>
        </div>
        <div className="specialty-chips" role="tablist" aria-label="Категории">
          <button
            type="button"
            role="tab"
            aria-selected={category === 'all'}
            className={`filter-chip ${category === 'all' ? 'active' : ''}`}
            onClick={() => setCategory('all')}
          >
            Все товары
          </button>
          {CATEGORY_IDS.map((id) => {
            const meta = CATEGORY_META[id]
            const active = category === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`filter-chip ${active ? 'active' : ''}`}
                style={
                  active
                    ? {
                        color: meta.color,
                        borderColor: `${meta.color}66`,
                        background: `${meta.color}1a`,
                      }
                    : undefined
                }
                onClick={() => setCategory(id)}
              >
                <i className="dot" style={{ background: meta.color }} />
                {meta.label}
              </button>
            )
          })}
        </div>
      </section>

      {successMessage && (
        <div className="store-success-banner" role="status">
          <Check size={16} />
          <span>{successMessage}</span>
        </div>
      )}

      {orders.length > 0 && (
        <section className="card orders-card">
          <div className="orders-head">
            <div className="company-panel-title">
              <span className="section-icon">
                <ShoppingBag size={16} />
              </span>
              <div>
                <h2 className="card-title">Мои заказы</h2>
                <p>Оплачено с баланса · доставка партнёром</p>
              </div>
            </div>
            <span className="section-count">{orders.length}</span>
          </div>
          <div className="orders-list">
            {orders.slice(0, 5).map((order) => (
              <div key={order.id} className="order-item">
                <span className="order-icon">
                  <Package size={15} />
                </span>
                <div className="order-info">
                  <b>{order.productName}</b>
                  <small>
                    {new Intl.DateTimeFormat('ru-RU', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    }).format(new Date(order.createdAt))}
                    {order.discountPercent
                      ? ` · скидка ${order.discountPercent}%`
                      : ''}
                  </small>
                </div>
                <span className="order-status">
                  {order.paymentMethod === 'bonus' ? 'Бонусы' : 'Оплачен'}
                </span>
                <b className="order-amount">{formatMoney(order.amount)}</b>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="results-head">
        <span>
          Найдено <b>{filtered.length}</b>{' '}
          {filtered.length === 1 ? 'товар' : 'товаров'} · рекламные предложения
          партнёров
        </span>
      </div>

      {loading && products.length === 0 && (
        <div className="market-state card">
          <Loader2 size={24} className="spin" />
          <p>Загружаем товары…</p>
        </div>
      )}

      {error && (
        <div className="market-state card">
          <h3>Не удалось загрузить магазин</h3>
          <p>{error}</p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => void loadProducts()}
          >
            <RefreshCw size={16} />
            Повторить
          </button>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="market-state card">
          <div className="empty-icon">
            <Search size={24} />
          </div>
          <h3>Ничего не найдено</h3>
          <p>Попробуйте изменить запрос или выбрать другую категорию.</p>
          <button
            type="button"
            className="add-outline-btn"
            onClick={() => {
              setQuery('')
              setCategory('all')
            }}
          >
            Сбросить фильтры
          </button>
        </div>
      )}

      {filtered.length > 0 && (
        <div className="product-grid">
          {filtered.map((product) => {
            const meta = CATEGORY_META[product.category] ?? CATEGORY_META.accessories
            const Icon = meta.icon
            const discount =
              product.oldPrice > product.price
                ? Math.round((1 - product.price / product.oldPrice) * 100)
                : 0
            const displayPrice = priceForProduct(product)
            return (
              <article key={product.id} className="product-card">
                <div
                  className="product-visual"
                  style={{
                    background: `linear-gradient(135deg, ${product.color}, ${product.color2})`,
                  }}
                >
                  {product.image ? (
                    <img
                      className="product-image"
                      src={product.image}
                      alt={product.name}
                    />
                  ) : (
                    <Icon size={44} className="product-visual-icon" />
                  )}
                  <span className="ad-label">Реклама</span>
                  {discount > 0 && (
                    <span className="discount-badge">−{discount}%</span>
                  )}
                  {product.badge && (
                    <span className="product-badge">{product.badge}</span>
                  )}
                </div>
                <div className="product-body">
                  <span className="product-brand">{product.brand}</span>
                  <h3>{product.name}</h3>
                  <div className="trainer-rating-row">
                    <span className="rating-badge">
                      <Star size={12} />
                      {product.rating.toFixed(1)}
                    </span>
                    <span>({product.reviewsCount} отзывов)</span>
                  </div>
                  <p className="product-desc">{product.description}</p>
                  <div className="product-tags">
                    {product.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="tag-chip">
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="product-footer">
                    <div className="product-price">
                      <strong>{formatMoney(displayPrice)}</strong>
                      {activeLoyalty ? (
                        <s>{formatMoney(product.price)} · скидка {activeLoyalty.discountPercent}%</s>
                      ) : (
                        product.oldPrice > product.price && (
                          <s>{formatMoney(product.oldPrice)}</s>
                        )
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn-primary product-buy-btn"
                      onClick={() => {
                        setOrderError(null)
                        setSelected(product)
                      }}
                    >
                      <ShoppingBag size={15} />
                      Купить
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {selected && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null)
          }}
        >
          <div
            className="market-modal product-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
          >
            <div className="guide-head">
              <div className="guide-heading">
                <div
                  className="avatar avatar-sm"
                  style={{
                    background: `linear-gradient(135deg, ${selected.color}, ${selected.color2})`,
                  }}
                >
                  {getInitials(selected.name)}
                </div>
                <div>
                  <h2 id="product-modal-title">{selected.name}</h2>
                  <p>{selected.brand} · реклама партнёра</p>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSelected(null)}
                aria-label="Закрыть"
              >
                <X size={18} />
              </button>
            </div>
            <div className="product-modal-body">
              <div className="product-modal-info">
                <div
                  className="product-visual product-visual-large"
                  style={{
                    background: `linear-gradient(135deg, ${selected.color}, ${selected.color2})`,
                  }}
                >
                  {selected.image ? (
                    <img
                      className="product-image"
                      src={selected.image}
                      alt={selected.name}
                    />
                  ) : (
                    (() => {
                      const meta =
                        CATEGORY_META[selected.category] ??
                        CATEGORY_META.accessories
                      const Icon = meta.icon
                      return <Icon size={60} className="product-visual-icon" />
                    })()
                  )}
                  <span className="ad-label">Реклама</span>
                  {selected.badge && (
                    <span className="product-badge">{selected.badge}</span>
                  )}
                </div>
                <div className="trainer-rating-row">
                  <span className="rating-badge">
                    <Star size={13} />
                    {selected.rating.toFixed(1)}
                  </span>
                  <span>· {selected.reviewsCount} отзывов</span>
                </div>
                <p className="trainer-bio">{selected.description}</p>
                <div className="trainer-tags">
                  {selected.tags.map((tag) => (
                    <span key={tag} className="tag-chip">
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="product-info-grid">
                  <div className="guide-info-chip">
                    <span>Продавец</span>
                    <b>{selected.seller}</b>
                  </div>
                  <div className="guide-info-chip">
                    <span>Доставка</span>
                    <b>
                      <Truck size={13} /> 1–3 дня по России
                    </b>
                  </div>
                </div>
                <p className="escrow-info-note">
                  <BadgePercent size={14} />
                  Промокод <b>DENNIK15</b> — дополнительная скидка 15% при
                  заказе у партнёра. Цены и наличие уточняйте у продавца.
                </p>
              </div>
              <aside className="hire-panel product-buy-panel">
                <div className="hire-head">
                  <h4>Покупка</h4>
                  <span className="hire-price">
                    {formatMoney(selectedPrice)}
                  </span>
                </div>
                {activeLoyalty ? (
                  <div className="product-old-price">
                    <s>{formatMoney(selected.price)}</s>
                    <span>скидка {activeLoyalty.discountPercent}%</span>
                    {selected.oldPrice > selected.price && (
                      <s>{formatMoney(selected.oldPrice)}</s>
                    )}
                  </div>
                ) : (
                  selected.oldPrice > selected.price && (
                    <div className="product-old-price">
                      <s>{formatMoney(selected.oldPrice)}</s>
                      <span>
                        −
                        {Math.round(
                          (1 - selected.price / selected.oldPrice) * 100,
                        )}
                        %
                      </span>
                    </div>
                  )
                )}
                <div className="wallet-box">
                  <div className="wallet-info">
                    <span>
                      <Lock size={13} /> Ваш баланс
                    </span>
                    <b>
                      {walletLoading
                        ? '…'
                        : wallet
                          ? formatMoney(wallet.balance)
                          : '—'}
                    </b>
                  </div>
                  {wallet && selectedShortfall > 0 && (
                    <button
                      type="button"
                      className="wallet-topup-btn"
                      onClick={() => void handleTopUp(selectedShortfall)}
                      disabled={toppingUp}
                    >
                      {toppingUp
                        ? 'Пополняем…'
                        : `Пополнить на ${formatMoney(selectedShortfall)}`}
                    </button>
                  )}
                  {wallet && selectedShortfall === 0 && (
                    <span className="wallet-ok">
                      Средств достаточно для покупки
                    </span>
                  )}
                  {profile.mode === 'trainer' && wallet && (
                    <span className="wallet-bonus-line">
                      <Sparkles size={12} /> Бонусы: {formatMoney(wallet.bonusBalance)}
                      {activeLoyalty ? ` · скидка ${activeLoyalty.discountPercent}%` : ''}
                    </span>
                  )}
                </div>
                {orderError && <p className="hire-error">{orderError}</p>}
                {canUseBonus && (
                  <button
                    type="button"
                    className="btn-primary hire-submit bonus-buy-btn"
                    onClick={() => void handleBuy(true)}
                    disabled={buying || !ownerId}
                  >
                    <Sparkles size={16} />
                    Купить бесплатно бонусами
                  </button>
                )}
                <button
                  type="button"
                  className={canUseBonus ? 'btn-ghost product-buy-cash-btn' : 'btn-primary hire-submit'}
                  onClick={() => void handleBuy(false)}
                  disabled={
                    buying ||
                    !ownerId ||
                    !wallet ||
                    selectedShortfall > 0
                  }
                >
                  <ShoppingBag size={17} />
                  {buying
                    ? 'Оформляем…'
                    : `Купить за ${formatMoney(selectedPrice)}`}
                </button>
                <p className="escrow-info-note">
                  <Truck size={14} />
                  Оплата списывается с баланса. После оформления заказ появится
                  в разделе «Мои заказы».
                </p>
              </aside>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
