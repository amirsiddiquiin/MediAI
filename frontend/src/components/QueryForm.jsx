import { useState } from 'react'
import { ArrowUp, Loader2 } from 'lucide-react'

function QueryForm({ onSubmit, loading }) {
  const [query, setQuery] = useState('')
  const [queryType, setQueryType] = useState('general')

  const handleSubmit = (e) => {
    e.preventDefault()
    
    if (!query.trim() || loading) return

    onSubmit(query.trim(), queryType)
    setQuery('')
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="relative">
      <div className="rounded-2xl border border-white/10 bg-[#1a1a1a] p-2 transition-colors focus-within:border-white/20">
        <div className="mb-1 flex items-center gap-2 px-2 pt-1">
          <label htmlFor="query-type" className="shrink-0 text-xs text-gray-500">Answer focus</label>
          <select
            id="query-type"
            value={queryType}
            onChange={(event) => setQueryType(event.target.value)}
            disabled={loading}
            className="min-w-0 rounded-md border border-white/10 bg-[#111] px-2 py-1 text-xs text-gray-200 outline-none focus:border-teal-500"
          >
            <option value="general">General health</option>
            <option value="symptoms">Symptom analysis</option>
            <option value="disease">Condition information</option>
            <option value="medication">Medication guide</option>
          </select>
        </div>
        <div className="flex items-end gap-2">
        <textarea
          aria-label="Your health question"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message MediAI..."
          className="flex-1 bg-transparent text-white placeholder-gray-500 focus:outline-none text-sm resize-none max-h-32 py-2 px-2"
          disabled={loading}
          rows={1}
          style={{ minHeight: '24px' }}
        />
        
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="p-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex-shrink-0"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ArrowUp className="w-4 h-4" />
          )}
        </button>
        </div>
      </div>
    </form>
  )
}

export default QueryForm
