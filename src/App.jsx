import { useEffect, useRef, useState } from 'react';

/**
 * RAG Chatbot UI
 * Left panel : upload documents (.pdf / .txt / .md) and see what's ingested
 * Right panel: chat — every answer shows which document chunks were used
 */
export default function App() {
  const [documents, setDocuments] = useState([]);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => { loadDocuments(); }, []);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  async function loadDocuments() {
    try {
      const res = await fetch('/api/documents');
      if (res.ok) setDocuments(await res.json());
    } catch { /* backend not running yet */ }
  }

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('https://docchatbotapi.onrender.com/api/documents/upload', { method: 'POST', body: form });
      const body = res.ok ? await res.json() : null;
      if (!res.ok) throw new Error(await res.text?.() || 'Upload failed');
      setMessages(m => [...m, { role: 'system', text: `Uploaded "${body.documentName}" (${body.chunkCount} chunks).` }]);
      await loadDocuments();
    } catch (err) {
      setError(String(err.message || err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleDelete(name) {
    await fetch(`https://docchatbotapi.onrender.com/api/documents/${encodeURIComponent(name)}`, { method: 'DELETE' });
    await loadDocuments();
  }

  async function ask(e) {
    e.preventDefault();
    const q = question.trim();
    if (!q || loading) return;
    setQuestion('');
    setError('');
    setMessages(m => [...m, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const res = await fetch('https://docchatbotapi.onrender.com/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q }),
      });
      if (!res.ok) throw new Error(`API error ${res.status}`);
      const body = await res.json();
      setMessages(m => [...m, { role: 'assistant', text: body.answer, sources: body.sources, mode: body.mode }]);
    } catch (err) {
      setError(String(err.message || err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <h1>Document Chatbot</h1>
        <label className="upload-btn">
          {uploading ? 'Uploading…' : '+ Upload document'}
          <input ref={fileInputRef} type="file" accept=".pdf,.txt,.md" onChange={handleUpload} hidden />
        </label>
        <h2>Knowledge base</h2>
        {documents.length === 0 && <p className="hint">No documents yet.</p>}
        <ul className="doc-list">
          {documents.map(d => (
            <li key={d.documentName}>
              <span>{d.documentName} <em>({d.chunkCount} chunks)</em></span>
              <button onClick={() => handleDelete(d.documentName)} title="Remove">×</button>
            </li>
          ))}
        </ul>
      </aside>

      <main className="chat">
        <div className="messages">
          {messages.length === 0 && (
            <div className="empty">
              <p>Upload a document, then ask a question about it.</p>
              <p className="hint">Example: upload sample-docs/leave-policy.txt and ask “How many casual leaves do I get?”</p>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              <div className="bubble">
                <div className="text">{m.text}</div>
                {m.sources?.length > 0 && (
                  <details className="sources">
                    <summary>Sources ({m.sources.length}) · {m.mode}</summary>
                    {m.sources.map((s, j) => (
                      <div key={j} className="source">
                        <strong>{s.documentName}</strong> · chunk {s.chunkIndex} · score {s.score}
                        <p>{s.preview}</p>
                      </div>
                    ))}
                  </details>
                )}
              </div>
            </div>
          ))}
          {loading && <div className="msg assistant"><div className="bubble typing">Thinking…</div></div>}
          <div ref={bottomRef} />
        </div>

        {error && <div className="error">{error}</div>}

        <form className="composer" onSubmit={ask}>
          <input
            value={question}
            onChange={e => setQuestion(e.target.value)}
            placeholder="Ask a question about your documents…"
            disabled={loading}
          />
          <button type="submit" disabled={loading || !question.trim()}>Send</button>
        </form>
      </main>
    </div>
  );
}
