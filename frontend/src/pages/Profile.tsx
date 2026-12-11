import { useEffect, useState } from 'react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { apiClient, ApiError } from '../services/api'
import type { Resume } from '../types/cv'

const ACCEPT = '.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain'

export default function Profile() {
  const [resume, setResume]       = useState<Resume | null>(null)
  const [loading, setLoading]     = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError]         = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const data = await apiClient.getCV()
      setResume(data)
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setResume(null)
      else setError(e instanceof Error ? e.message : 'Erreur de chargement')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function onFile(file: File) {
    setUploading(true)
    setError(null)
    try {
      const data = await apiClient.uploadCV(file)
      setResume(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Échec de l\'upload')
    } finally {
      setUploading(false)
    }
  }

  async function onDelete() {
    setError(null)
    try {
      await apiClient.deleteCV()
      setResume(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Échec de la suppression')
    }
  }

  return (
    <div style={{ background: 'var(--bg)', color: 'var(--text)', minHeight: '100svh' }}>
      <Navbar />
      <main className="max-w-3xl mx-auto px-6 pt-24 pb-12">
        <h1 className="font-display font-extrabold text-3xl">
          Mon CV<span style={{ color: 'var(--accent)' }}>.</span>
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-2)' }}>
          Upload ton CV : on en extrait tes compétences pour classer les offres par compatibilité.
        </p>

        {error && (
          <div role="alert" className="mt-6 rounded-xl p-4 text-sm"
               style={{ background: 'rgb(var(--danger-rgb) / 0.09)', border: '1px solid rgb(var(--danger-rgb) / 0.28)', color: 'var(--danger)' }}>
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-12 text-center text-sm" style={{ color: 'var(--text-3)' }}>Chargement…</div>
        ) : resume ? (
          <section className="mt-8 rounded-xl p-6"
                   style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
            <div className="flex items-baseline justify-between">
              <div>
                <div className="font-display font-bold text-lg">{resume.filename}</div>
                <div className="text-xs mt-1" style={{ color: 'var(--text-3)' }}>
                  Uploadé le {new Date(resume.uploaded_at).toLocaleString('fr-FR')}
                </div>
              </div>
              <div className="flex gap-2">
                <label className="inline-flex items-center min-h-[36px] px-3 py-1.5 text-sm rounded-md cursor-pointer transition-colors focus-within:[outline:2px_solid_var(--accent)] focus-within:[outline-offset:2px]"
                       style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>
                  {uploading ? 'Upload…' : 'Remplacer'}
                  <input type="file" accept={ACCEPT} className="sr-only"
                         disabled={uploading}
                         onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} />
                </label>
                <button onClick={onDelete}
                        className="inline-flex items-center min-h-[36px] px-3 py-1.5 text-sm rounded-md transition-colors"
                        style={{ color: 'var(--danger)', border: '1px solid rgb(var(--danger-rgb) / 0.35)' }}>
                  Supprimer
                </button>
              </div>
            </div>

            <div className="mt-6">
              <h2 className="font-mono text-xs uppercase tracking-[0.15em] mb-3" style={{ color: 'var(--text-3)' }}>
                Compétences extraites ({resume.skills.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                {resume.skills.map(s => (
                  <span key={s}
                        className="px-2.5 py-1 rounded-full text-xs"
                        style={{ background: 'var(--bg-raised)', color: 'var(--text)', border: '1px solid var(--border)' }}>
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </section>
        ) : (
          <section className="mt-8 rounded-xl p-12 text-center"
                   style={{ background: 'var(--bg-surface)', border: '1px dashed var(--border)' }}>
            <p className="text-sm" style={{ color: 'var(--text-2)' }}>
              Aucun CV uploadé pour l'instant.
            </p>
            <label className="inline-flex items-center min-h-[44px] mt-4 px-4 py-2 rounded-md cursor-pointer focus-within:[outline:2px_solid_var(--accent)] focus-within:[outline-offset:2px]"
                   style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>
              {uploading ? 'Upload…' : 'Uploader mon CV (PDF, DOCX, TXT)'}
              <input type="file" accept={ACCEPT} className="sr-only"
                     disabled={uploading}
                     onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} />
            </label>
            <p className="mt-3 text-xs" style={{ color: 'var(--text-3)' }}>5 MB max.</p>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}
