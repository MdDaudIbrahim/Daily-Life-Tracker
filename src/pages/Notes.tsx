import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Search,
  X,
  Edit2,
  Trash2,
  Clock,
  AlertCircle,
  FileText,
  Copy,
  Check,
} from 'lucide-react';
import AuthGuard from '../components/AuthGuard';
import { useNotes, type Note } from '../hooks/useNotes';

const Notes: React.FC = () => {
  const { notes, loading, error, addNote, updateNote, deleteNote, refetch } = useNotes();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [previewNote, setPreviewNote] = useState<Note | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [formState, setFormState] = useState({ title: '', content: '' });
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    const anyOpen = isModalOpen || Boolean(previewNote);
    if (!anyOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsModalOpen(false);
        setPreviewNote(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow || '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isModalOpen, previewNote]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (note) =>
        note.title.toLowerCase().includes(q) || note.content.toLowerCase().includes(q)
    );
  }, [notes, searchQuery]);

  const openCreateModal = () => {
    setEditingNoteId(null);
    setFormState({ title: '', content: '' });
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (note: Note) => {
    setEditingNoteId(note.id);
    setFormState({ title: note.title, content: note.content });
    setFormError(null);
    setPreviewNote(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingNoteId(null);
    setFormError(null);
    setFormState({ title: '', content: '' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = formState.title.trim();
    const content = formState.content.trim();
    if (!title || !content) {
      setFormError('Both title and content are required.');
      return;
    }

    try {
      setSaving(true);
      setFormError(null);
      if (editingNoteId !== null) {
        await updateNote(editingNoteId, { title, content });
      } else {
        await addNote({ title, content });
      }
      closeModal();
    } catch {
      setFormError('Failed to save note. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (noteId: number) => {
    if (!window.confirm('Delete this note permanently?')) return;
    try {
      await deleteNote(noteId);
      if (previewNote?.id === noteId) setPreviewNote(null);
    } catch {
      // error displayed via hook state
    }
  };

  const handleCopy = async (note: Note) => {
    try {
      await navigator.clipboard.writeText(`${note.title}\n\n${note.content}`);
      setCopiedId(note.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  const countWords = (text: string) => {
    const trimmed = text.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  };

  return (
    <AuthGuard featureName="Notes Workspace">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-ink">Notes Workspace</h1>
            <p className="text-sm text-ink-secondary mt-1">
              Capture structured thoughts, study guides, and daily reference notes.
            </p>
          </div>
          <button type="button" onClick={openCreateModal} className="btn-primary self-start sm:self-auto">
            <Plus size={16} />
            <span>New Note</span>
          </button>
        </div>

        {/* Search Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes by title or content..."
              aria-label="Search notes"
              className="input-field pl-10 pr-10"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <span className="font-mono text-xs text-ink-muted px-3 py-2.5 rounded-xl bg-surface border border-hairline text-center">
            {filteredNotes.length} of {notes.length} note{notes.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Loading */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="surface-card p-6 space-y-3 animate-pulse">
                <div className="h-5 w-2/3 rounded bg-subtle" />
                <div className="h-3.5 w-full rounded bg-subtle" />
                <div className="h-3.5 w-5/6 rounded bg-subtle" />
                <div className="h-3.5 w-1/2 rounded bg-subtle" />
              </div>
            ))}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center gap-3 text-sm text-red-400">
            <AlertCircle size={18} className="shrink-0" />
            <span className="flex-1">{error}</span>
            <button type="button" onClick={() => void refetch()} className="btn-secondary py-1.5 text-xs">
              Retry
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && filteredNotes.length === 0 && (
          <div className="surface-card py-16 px-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-accent-soft text-accent flex items-center justify-center">
              <FileText size={22} />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-ink">
                {searchQuery ? 'No matching notes' : 'Your workspace is empty'}
              </h2>
              <p className="text-sm text-ink-secondary max-w-md mx-auto">
                {searchQuery
                  ? `No notes contain "${searchQuery}". Try another keyword.`
                  : 'Create your first note to store ideas, study summaries, or meeting checklists.'}
              </p>
            </div>
            {!searchQuery && (
              <button type="button" onClick={openCreateModal} className="btn-primary">
                <Plus size={16} />
                <span>Create First Note</span>
              </button>
            )}
          </div>
        )}

        {/* Notes Grid */}
        {!loading && !error && filteredNotes.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredNotes.map((note) => (
              <article
                key={note.id}
                onClick={() => setPreviewNote(note)}
                className="surface-card-interactive p-5 flex flex-col justify-between gap-4 cursor-pointer group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-ink line-clamp-2 group-hover:text-accent transition-colors">
                      {note.title}
                    </h2>
                    <div className="flex items-center gap-1 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(note);
                        }}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-accent hover:bg-subtle transition-colors"
                        aria-label={`Edit ${note.title}`}
                        title="Edit note"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDelete(note.id);
                        }}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-red-500 hover:bg-subtle transition-colors"
                        aria-label={`Delete ${note.title}`}
                        title="Delete note"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-ink-secondary leading-relaxed line-clamp-4 whitespace-pre-line">
                    {note.content}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-hairline text-xs text-ink-muted font-mono">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={12} />
                    {formatDate(note.updated_at)}
                  </span>
                  <span>{countWords(note.content)} words</span>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Reader Preview Modal */}
        {previewNote &&
          createPortal(
            <div
              className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setPreviewNote(null)}
            >
              <div
                className="surface-card w-full max-w-2xl max-h-[88vh] flex flex-col shadow-elevated overflow-hidden"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="preview-note-title"
              >
                <div className="p-6 border-b border-hairline flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 id="preview-note-title" className="text-2xl font-bold text-ink leading-tight">
                      {previewNote.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs font-mono text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} />
                        Updated {formatDate(previewNote.updated_at)}
                      </span>
                      <span>·</span>
                      <span>{countWords(previewNote.content)} words</span>
                      <span>·</span>
                      <span>{previewNote.content.length} chars</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewNote(null)}
                    className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0"
                    aria-label="Close preview"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="p-6 overflow-y-auto flex-1">
                  <p className="text-sm sm:text-[15px] text-ink-secondary leading-7 whitespace-pre-wrap">
                    {previewNote.content}
                  </p>
                </div>

                <div className="p-4 sm:px-6 border-t border-hairline bg-elevated flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleCopy(previewNote)}
                    className="btn-secondary text-xs"
                  >
                    {copiedId === previewNote.id ? (
                      <>
                        <Check size={14} className="text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span>Copy Text</span>
                      </>
                    )}
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(previewNote)}
                      className="btn-primary text-xs"
                    >
                      <Edit2 size={14} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(previewNote.id)}
                      className="btn-danger-soft text-xs"
                    >
                      <Trash2 size={14} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>,
            document.body
          )}

        {/* Create / Edit Modal */}
        {isModalOpen &&
          createPortal(
            <div
              className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={closeModal}
            >
              <div
                className="surface-card w-full max-w-lg p-6 shadow-elevated space-y-5"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="note-modal-title"
              >
                <div className="flex items-center justify-between">
                  <h3 id="note-modal-title" className="text-lg font-bold text-ink">
                    {editingNoteId !== null ? 'Edit Note' : 'Create Note'}
                  </h3>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
                    aria-label="Close modal"
                  >
                    <X size={18} />
                  </button>
                </div>

                {formError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400">
                    {formError}
                  </div>
                )}

                <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                  <div>
                    <label htmlFor="note-title" className="block text-xs font-medium text-ink-secondary mb-1.5">
                      Title
                    </label>
                    <input
                      id="note-title"
                      type="text"
                      value={formState.title}
                      onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                      className="input-field"
                      placeholder="Give your note a clear headline..."
                      required
                      autoFocus
                    />
                  </div>

                  <div>
                    <label htmlFor="note-content" className="block text-xs font-medium text-ink-secondary mb-1.5">
                      Content
                    </label>
                    <textarea
                      id="note-content"
                      value={formState.content}
                      onChange={(e) => setFormState({ ...formState, content: e.target.value })}
                      className="input-field resize-y min-h-[180px]"
                      placeholder="Write your thoughts, bullet points, or study notes..."
                      rows={8}
                      required
                    />
                  </div>

                  <div className="flex gap-2.5 pt-2">
                    <button type="button" onClick={closeModal} className="btn-secondary flex-1">
                      Cancel
                    </button>
                    <button type="submit" disabled={saving} className="btn-primary flex-1">
                      {saving
                        ? 'Saving...'
                        : editingNoteId !== null
                          ? 'Save Changes'
                          : 'Create Note'}
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )}
      </div>
    </AuthGuard>
  );
};

export default Notes;
