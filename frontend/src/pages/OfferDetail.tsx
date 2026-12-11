import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { apiClient, ApiError, type Offer } from '../services/api'

const CONTRACT_LABELS: Record<string, string> = {
  CDI: 'CDI', STAGE: 'Stage', ALTERNANCE: 'Alternance', FREELANCE: 'Freelance',
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  return isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function OfferDetail() {
  const { id = '' } = useParams()
  const [offer, setOffer]     = useState<Offer | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    setNotFound(false)
    apiClient.getJob(id)
      .then(data => { if (!cancelled) setOffer(data) })
      .catch(e => {
        if (cancelled) return
        if (e instanceof ApiError && e.status === 404) setNotFound(true)
        else setError(e instanceof Error ? e.message : 'Erreur de chargement')
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [id])

  return (
    <div style={{ background: 'var(--bg)', color: 'var(--text)', minHeight: '100svh' }}>
      <Navbar />

      <main className="max-w-3xl mx-auto px-6 pt-24 pb-12">
        <Link
          to="/dashboard"
          className="font-mono text-xs uppercase tracking-[0.15em] transition-opacity hover:opacity-80"
          style={{ color: 'var(--accent)' }}
        >
          ← Retour aux offres
        </Link>

        {loading && (
          <p className="mt-8 font-mono text-xs" style={{ color: 'var(--text-3)' }}>Chargement…</p>
        )}

        {error && (
          <div
            role="alert"
            className="mt-8 rounded-xl p-4 text-sm"
            style={{ background: 'rgb(var(--danger-rgb) / 0.09)', border: '1px solid rgb(var(--danger-rgb) / 0.28)', color: 'var(--danger)' }}
          >
            {error}
          </div>
        )}

        {notFound && (
          <div className="mt-8 rounded-xl p-8 text-center" style={{ border: '1px solid var(--border)' }}>
            <p className="font-display font-bold text-lg" style={{ color: 'var(--text)' }}>Offre introuvable</p>
            <p className="mt-2 text-sm" style={{ color: 'var(--text-3)' }}>
              Cette offre n'existe plus ou a été retirée.
            </p>
          </div>
        )}

        {offer && (
          <article className="mt-8">
            <header>
              <h1
                className="font-display font-extrabold leading-tight"
                style={{ fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', color: 'var(--text)' }}
              >
                {offer.title}
              </h1>
              <p className="mt-2 text-sm" style={{ color: 'var(--text-2)' }}>
                {offer.company}
              </p>
            </header>

            <dl className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.15em]" style={{ color: 'var(--text-3)' }}>
                  Contrat
                </dt>
                <dd className="mt-1 text-sm" style={{ color: 'var(--text)' }}>
                  {CONTRACT_LABELS[offer.contract] ?? offer.contract}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.15em]" style={{ color: 'var(--text-3)' }}>
                  Lieu
                </dt>
                <dd className="mt-1 text-sm" style={{ color: 'var(--text)' }}>{offer.location}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.15em]" style={{ color: 'var(--text-3)' }}>
                  Mode de travail
                </dt>
                <dd className="mt-1 text-sm" style={{ color: 'var(--text)' }}>{offer.work_mode}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.15em]" style={{ color: 'var(--text-3)' }}>
                  Salaire
                </dt>
                <dd className="mt-1 text-sm" style={{ color: 'var(--text)' }}>
                  {offer.salary ?? 'Non précisé'}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.15em]" style={{ color: 'var(--text-3)' }}>
                  Publiée le
                </dt>
                <dd className="mt-1 text-sm" style={{ color: 'var(--text)' }}>{formatDate(offer.posted_at)}</dd>
              </div>
              {typeof offer.match_score === 'number' && (
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.15em]" style={{ color: 'var(--text-3)' }}>
                    Match CV
                  </dt>
                  <dd className="mt-1 text-sm font-bold" style={{ color: 'var(--accent)' }}>
                    {offer.match_score}%
                  </dd>
                </div>
              )}
            </dl>

            {offer.tags.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-2" aria-label="Compétences">
                {offer.tags.map(tag => (
                  <li
                    key={tag}
                    className="px-2.5 py-1 rounded-md font-mono text-[11px]"
                    style={{ background: 'var(--bg-raised)', color: 'var(--text-2)', border: '1px solid var(--border)' }}
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            )}

            <section className="mt-8">
              <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text)' }}>
                Description
              </h2>
              <p className="mt-3 text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-2)' }}>
                {offer.description?.trim()
                  ? offer.description
                  : 'Aucune description fournie pour cette offre.'}
              </p>
            </section>

            {offer.source_url && (
              <section className="mt-10 flex flex-wrap items-center gap-3">
                <a
                  href={offer.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-opacity hover:opacity-90"
                  style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  Voir sur WeLoveDevs
                  <span aria-hidden="true">→</span>
                </a>
                <span className="font-mono text-[11px]" style={{ color: 'var(--text-3)' }}>
                  Recherche préremplie sur welovedevs.com (nouvel onglet)
                </span>
              </section>
            )}
          </article>
        )}
      </main>

      <Footer />
    </div>
  )
}
