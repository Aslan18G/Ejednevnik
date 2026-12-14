import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { fetchAds, type Ad } from '../api'

interface AdSlotProps {
  placement: string
  onOpenStore?: (target: { category?: string; productId?: string }) => void
}

export function AdSlot({ placement, onOpenStore }: AdSlotProps) {
  const [ads, setAds] = useState<Ad[]>([])
  const [index, setIndex] = useState(0)

  useEffect(() => {
    let cancelled = false
    setIndex(0)
    fetchAds(placement)
      .then((list) => {
        if (!cancelled) setAds(list)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [placement])

  useEffect(() => {
    if (ads.length < 2) return
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % ads.length)
    }, 7000)
    return () => window.clearInterval(timer)
  }, [ads.length])

  if (ads.length === 0) return null
  const ad = ads[index % ads.length]

  return (
    <button
      type="button"
      className={`ad-slot ad-slot-${placement}`}
      style={{
        background: `linear-gradient(135deg, ${ad.color}2b, ${ad.color2}16), var(--panel)`,
      }}
      onClick={() =>
        onOpenStore?.({
          category: ad.category || undefined,
          productId: ad.productId || undefined,
        })
      }
      aria-label={`Реклама: ${ad.title}`}
    >
      <span className="ad-label">Реклама</span>
      {ad.image && (
        <span className="ad-slot-image">
          <img src={ad.image} alt="" />
        </span>
      )}
      <span className="ad-slot-text">
        <b>{ad.title}</b>
        <small>{ad.subtitle}</small>
      </span>
      <span className="ad-slot-cta">
        {ad.cta}
        <ArrowRight size={14} />
      </span>
    </button>
  )
}
