import { useEffect, useState } from 'react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { apiClient, ApiError, type Offer, type IngestionResult } from '../services/api'
import type { User } from '../types/auth'

const CONTRACT_LABELS: Record<string, string> = {
  CDI: 'CDI', STAGE: 'Stage', ALTERNANCE: 'Alternance', FREELANCE: 'Freelance',
}

function errMessage(e: unknown, fallback: string): string {
  if (e instanceof ApiError) return e.message
  return e instanceof Error ? e.message : fallback
}

const thStyle = 'text-left font-mono text-[10px] uppercase tracking-[0.15em] py-2 px-3'
const tdStyle = 'text-sm py-2.5 px-3'
const btnStyle = 'inline-flex items-center min-h-[36px] px-2.5 py-1 rounded-md text-xs transition-colors'

export default function Admin() {
  const [users, setUsers]   = useState<User[]>([])
  const [offers, setOffers] = useState<Offer[]>([])
  const [error, setError]   = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const [ingesting, setIngesting] = useState(false)
  const [ingestMsg, setIngestMsg] = useState<string | null>(null)

  async function loadAll() {
    setLoading(true)
    setError(null)
    try {
      const [u, o] = await Promise.all([apiClient.getAdminUsers(), apiClient.getAdminOffers()])
      setUsers(u.users)
      setOffers(o.offers)
    } catch (e) {
      setError(errMessage(e, 'Erreur de chargement'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadAll() }, [])

  async function toggleRole(u: User) {
    try {
      const res = await apiClient.updateAdminUser(u.id, { role: u.role === 'ADMIN' ? 'USER' : 'ADMIN' })
      setUsers(prev => prev.map(x => (x.id === u.id ? res.user : x)))
    } catch (e) { setError(errMessage(e, 'Échec de la mise à jour')) }
  }

  async function toggleUserActive(u: User) {
    try {
      const res = await apiClient.updateAdminUser(u.id, { is_active: !u.is_active })
      setUsers(prev => prev.map(x => (x.id === u.id ? res.user : x)))
    } catch (e) { setError(errMessage(e, 'Échec de la mise à jour')) }
  }

  async function removeUser(u: User) {
    if (!confirm(`Supprimer l'utilisateur ${u.email} ?`)) return
    try {
      await apiClient.deleteAdminUser(u.id)
      setUsers(prev => prev.filter(x => x.id !== u.id))
    } catch (e) { setError(errMessage(e, 'Échec de la suppression')) }
  }

  async function toggleOfferActive(o: Offer) {
    try {
      const res = await apiClient.updateAdminOffer(o.id, { is_active: !o.is_active })
      setOffers(prev => prev.map(x => (x.id === o.id ? res.offer : x)))
    } catch (e) { setError(errMessage(e, 'Échec de la mise à jour')) }
  }

  async function removeOffer(o: Offer) {
    if (!confirm(`Supprimer l'offre « ${o.title} » ?`)) return
    try {
      await apiClient.deleteAdminOffer(o.id)
      setOffers(prev => prev.filter(x => x.id !== o.id))
    } catch (e) { setError(errMessage(e, 'Échec de la suppression')) }
  }

  async function triggerIngestion() {
    setIngesting(true)
    setIngestMsg(null)
    setError(null)
    try {
      const { result } = await apiClient.runIngestion()
      setIngestMsg(formatIngest(result))
      await loadAll()
    } catch (e) {
      setError(errMessage(e, "Échec de l'ingestion"))
    } finally {
      setIngesting(false)
    }
  }

  return (
    <div style={{ background: 'var(--bg)', color: 'var(--text)', minHeight: '100svh' }}>
      <Navbar />

      <main className="max-w-6xl mx-auto px-6 pt-24 pb-12">
        <h1
          className="font-display font-extrabold leading-tight"
          style={{ fontSize: 'clamp(1.8rem, 4vw, 3rem)', color: 'var(--text)' }}
        >
          Administration<span style={{ color: 'var(--accent)' }}>.</span>
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-2)' }}>
          Modération des offres, gestion des comptes et collecte de données.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-xl p-4 text-sm"
            style={{ background: 'rgb(var(--danger-rgb) / 0.09)', border: '1px solid rgb(var(--danger-rgb) / 0.28)', color: 'var(--danger)' }}
          >
            {error}
          </div>
        )}

        {/* ── Ingestion ─────────────────────────────────────── */}
        <section className="mt-10" aria-labelledby="ingest-title">
          <h2 id="ingest-title" className="font-display font-bold text-lg" style={{ color: 'var(--text)' }}>
            Collecte de données
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-3)' }}>
            Déclenche manuellement l'import des offres depuis WeLoveDevs.
          </p>
          <div className="mt-3 flex items-center gap-4 flex-wrap">
            <button
              onClick={triggerIngestion}
              disabled={ingesting}
              className="px-4 py-2 rounded-lg text-sm font-display font-bold transition-opacity hover:opacity-90 disabled:opacity-40"
              style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              {ingesting ? 'Ingestion en cours…' : "Lancer l'ingestion"}
            </button>
            {ingestMsg && (
              <span role="status" className="font-mono text-xs" style={{ color: 'var(--text-2)' }}>
                {ingestMsg}
              </span>
            )}
          </div>
        </section>

        {loading && (
          <p className="mt-10 font-mono text-xs" style={{ color: 'var(--text-3)' }}>Chargement…</p>
        )}

        {!loading && (
          <>
            {/* ── Users ─────────────────────────────────────── */}
            <section className="mt-12" aria-labelledby="users-title">
              <h2 id="users-title" className="font-display font-bold text-lg" style={{ color: 'var(--text)' }}>
                Utilisateurs <span style={{ color: 'var(--text-3)' }}>({users.length})</span>
              </h2>
              <div className="mt-3 overflow-x-auto rounded-xl" style={{ border: '1px solid var(--border)' }}>
                <table className="w-full border-collapse">
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-3)' }}>
                      <th scope="col" className={thStyle}>Email</th>
                      <th scope="col" className={thStyle}>Pseudo</th>
                      <th scope="col" className={thStyle}>Rôle</th>
                      <th scope="col" className={thStyle}>Statut</th>
                      <th scope="col" className={thStyle}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u.id} style={{ borderTop: '1px solid var(--border)' }}>
                        <td className={tdStyle} style={{ color: 'var(--text)' }}>{u.email}</td>
                        <td className={tdStyle} style={{ color: 'var(--text-2)' }}>{u.username}</td>
                        <td className={tdStyle} style={{ color: 'var(--text-2)' }}>{u.role}</td>
                        <td className={tdStyle} style={{ color: u.is_active ? 'var(--success)' : 'var(--text-3)' }}>
                          {u.is_active ? 'Actif' : 'Inactif'}
                        </td>
                        <td className={tdStyle}>
                          <div className="flex gap-2 flex-wrap">
                            <button
                              onClick={() => toggleRole(u)}
                              className={btnStyle}
                              style={{ border: '1px solid var(--border)', color: 'var(--text-2)' }}
                            >
                              {u.role === 'ADMIN' ? 'Rétrograder' : 'Promouvoir admin'}
                            </button>
                            <button
                              onClick={() => toggleUserActive(u)}
                              className={btnStyle}
                              style={{ border: '1px solid var(--border)', color: 'var(--text-2)' }}
                            >
                              {u.is_active ? 'Désactiver' : 'Activer'}
                            </button>
                            <button
                              onClick={() => removeUser(u)}
                              className={btnStyle}
                              style={{ border: '1px solid rgb(var(--danger-rgb) / 0.35)', color: 'var(--danger)' }}
                            >
                              Supprimer
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* ── Offers ────────────────────────────────────── */}
            <section className="mt-12" aria-labelledby="offers-title">
              <h2 id="offers-title" className="font-display font-bold text-lg" style={{ color: 'var(--text)' }}>
                Offres <span style={{ color: 'var(--text-3)' }}>({offers.length})</span>
              </h2>
              <div className="mt-3 overflow-x-auto rounded-xl" style={{ border: '1px solid var(--border)' }}>
                <table className="w-full border-collapse">
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-3)' }}>
                      <th scope="col" className={thStyle}>Titre</th>
                      <th scope="col" className={thStyle}>Entreprise</th>
                      <th scope="col" className={thStyle}>Contrat</th>
                      <th scope="col" className={thStyle}>Score</th>
                      <th scope="col" className={thStyle}>Statut</th>
                      <th scope="col" className={thStyle}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {offers.map(o => (
                      <tr key={o.id} style={{ borderTop: '1px solid var(--border)' }}>
                        <td className={tdStyle} style={{ color: 'var(--text)' }}>{o.title}</td>
                        <td className={tdStyle} style={{ color: 'var(--text-2)' }}>{o.company}</td>
                        <td className={tdStyle} style={{ color: 'var(--text-2)' }}>
                          {CONTRACT_LABELS[o.contract] ?? o.contract}
                        </td>
                        <td className={tdStyle} style={{ color: 'var(--text-2)' }}>{o.score}</td>
                        <td className={tdStyle} style={{ color: o.is_active ? 'var(--success)' : 'var(--text-3)' }}>
                          {o.is_active ? 'Active' : 'Masquée'}
                        </td>
                        <td className={tdStyle}>
                          <div className="flex gap-2 flex-wrap">
                            <button
                              onClick={() => toggleOfferActive(o)}
                              className={btnStyle}
                              style={{ border: '1px solid var(--border)', color: 'var(--text-2)' }}
                            >
                              {o.is_active ? 'Masquer' : 'Publier'}
                            </button>
                            <button
                              onClick={() => removeOffer(o)}
                              className={btnStyle}
                              style={{ border: '1px solid rgb(var(--danger-rgb) / 0.35)', color: 'var(--danger)' }}
                            >
                              Supprimer
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      <Footer />
    </div>
  )
}

function formatIngest(r: IngestionResult): string {
  if (r.error) return `Erreur : ${r.error}`
  return `${r.offersCreated} créées · ${r.offersSkipped} ignorées · ${r.offersFetched} récupérées (${r.durationMs} ms)`
}
