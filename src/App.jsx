import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive, Bell, BookOpen, CalendarDays, Check, ChevronDown, ChevronLeft,
  ChevronRight, Circle, Clock3, Command, FileText, FolderOpen, LayoutList,
  MoreHorizontal, PanelLeftClose, Plus, Search, Settings2, Sparkles, Trash2, X,
} from 'lucide-react';
import RichTextEditor from './RichTextEditor';

const COLORS = ['#5B8A72', '#D78F69', '#D4AE45', '#6E83B7', '#A8758C', '#738A93'];
const STATUS = ['Draft', 'In progress', 'Done', 'Archived'];

const fallback = {
  categories: [
    { id: 'c1', name: 'Work', color: '#5B8A72' },
    { id: 'c2', name: 'Personal', color: '#D78F69' },
    { id: 'c3', name: 'Ideas', color: '#D4AE45' },
  ],
  notebooks: [
    { id: 'b1', category_id: 'c1', name: 'Studio projects' },
    { id: 'b2', category_id: 'c1', name: 'Research' },
    { id: 'b3', category_id: 'c2', name: 'Home & life' },
    { id: 'b4', category_id: 'c3', name: 'Someday / maybe' },
  ],
  notes: [
    { id: 'n1', notebook_id: 'b1', title: 'Website launch checklist', content: 'Final details\n\nReview the new landing page, confirm analytics events, and prepare the release notes.\n\n✓ Copy review\n○ Mobile QA\n○ Publish changelog', status: 'In progress', remind_at: dateOffset(1), created_at: dateOffset(-2), updated_at: new Date().toISOString() },
    { id: 'n2', notebook_id: 'b1', title: 'Weekly planning · July 22', content: 'A calm week is a designed week.\n\nThree priorities: finish the client review, protect two focus blocks, and make Friday lighter.', status: 'Draft', remind_at: dateOffset(3), created_at: dateOffset(-1), updated_at: dateOffset(-1) },
    { id: 'n3', notebook_id: 'b2', title: 'Thoughts on quiet software', content: 'The best tools recede when the work begins. Interfaces should feel less like control panels and more like a well-arranged desk.', status: 'Done', remind_at: null, created_at: dateOffset(-6), updated_at: dateOffset(-3) },
    { id: 'n4', notebook_id: 'b3', title: 'Apartment maintenance', content: 'Call the plumber about the kitchen tap and check the balcony plants before the weekend.', status: 'In progress', remind_at: dateOffset(5), created_at: dateOffset(-3), updated_at: dateOffset(-2) },
    { id: 'n5', notebook_id: 'b4', title: 'Small rituals worth keeping', content: 'Morning pages, a walk after lunch, and closing the workday by writing tomorrow’s first task.', status: 'Draft', remind_at: dateOffset(8), created_at: dateOffset(-8), updated_at: dateOffset(-4) },
  ],
};

function dateOffset(days) {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

function shortDate(value) {
  if (!value) return 'Not set';
  const date = new Date(value);
  const today = new Date();
  const tomorrow = new Date(); tomorrow.setDate(today.getDate() + 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
  return date.toLocaleDateString('en', { month: 'short', day: 'numeric' });
}

function isoForInput(value) {
  if (!value) return '';
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function plainText(value) {
  if (!value) return '';
  return value
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

async function request(url, options) {
  const response = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (!response.ok) throw new Error('Request failed');
  return response.status === 204 ? null : response.json();
}

function StatusPill({ value }) {
  return <span className={`status status-${value.toLowerCase().replace(' ', '-')}`}><i />{value}</span>;
}

function App() {
  const [data, setData] = useState(fallback);
  const [connected, setConnected] = useState(false);
  const [selectedNotebook, setSelectedNotebook] = useState('all');
  const [selectedNote, setSelectedNote] = useState('n1');
  const [view, setView] = useState('notes');
  const [dateMode, setDateMode] = useState('remind_at');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modal, setModal] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileList, setMobileList] = useState(true);
  const [composeMode, setComposeMode] = useState(false);
  const [month, setMonth] = useState(new Date());
  const saveTimer = useRef(null);

  useEffect(() => {
    request('/api/workspace').then((workspace) => {
      setData(workspace); setConnected(true);
      if (workspace.notes[0]) setSelectedNote(workspace.notes[0].id);
    }).catch(() => {
      const cached = localStorage.getItem('leafnote-data');
      if (cached) setData(JSON.parse(cached));
    });
  }, []);

  useEffect(() => {
    if (!connected) localStorage.setItem('leafnote-data', JSON.stringify(data));
  }, [data, connected]);

  const hydratedNotes = useMemo(() => data.notes.map((note) => {
    const book = data.notebooks.find((item) => item.id === note.notebook_id);
    const category = data.categories.find((item) => item.id === book?.category_id);
    return { ...note, notebook_name: book?.name || 'Unfiled', category_name: category?.name || 'Unfiled', category_color: category?.color || '#9A978F' };
  }), [data]);

  const visibleNotes = useMemo(() => hydratedNotes.filter((note) => {
    const matchesBook = selectedNotebook === 'all' || note.notebook_id === selectedNotebook;
    const matchesStatus = statusFilter === 'All' || note.status === statusFilter;
    const needle = query.toLowerCase();
    return matchesBook && matchesStatus && (!needle || `${note.title} ${note.content}`.toLowerCase().includes(needle));
  }), [hydratedNotes, selectedNotebook, statusFilter, query]);

  const active = hydratedNotes.find((note) => note.id === selectedNote) || visibleNotes[0];

  function updateNote(id, patch) {
    setData((current) => ({ ...current, notes: current.notes.map((note) => note.id === id ? { ...note, ...patch, updated_at: new Date().toISOString() } : note) }));
    if (connected) {
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => request(`/api/notes/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }).catch(() => setConnected(false)), 550);
    }
  }

  async function addNote() {
    const notebookId = selectedNotebook === 'all' ? data.notebooks[0]?.id : selectedNotebook;
    let note = { id: crypto.randomUUID(), notebook_id: notebookId, title: 'Untitled note', content: '', status: 'Draft', remind_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    if (connected) {
      try { note = await request('/api/notes', { method: 'POST', body: JSON.stringify({ notebook_id: notebookId, title: note.title }) }); } catch { setConnected(false); }
    }
    setData((current) => ({ ...current, notes: [note, ...current.notes] }));
    setSelectedNote(note.id); setView('notes'); setMobileList(false); setComposeMode(true);
  }

  async function deleteNote(id = active?.id) {
    const target = hydratedNotes.find((note) => note.id === id);
    if (!target) return;
    if (!window.confirm(`Delete “${target.title || 'Untitled note'}”? This cannot be undone.`)) return;
    if (connected) request(`/api/notes/${id}`, { method: 'DELETE' }).catch(() => setConnected(false));
    setData((current) => ({ ...current, notes: current.notes.filter((note) => note.id !== id) }));
    if (id === active?.id) {
      setSelectedNote(visibleNotes.find((note) => note.id !== id)?.id || '');
      setComposeMode(false);
    }
  }

  async function createCollection(form) {
    if (modal === 'category') {
      let category = { id: crypto.randomUUID(), name: form.name, color: form.color };
      if (connected) category = await request('/api/categories', { method: 'POST', body: JSON.stringify(category) });
      setData((current) => ({ ...current, categories: [...current.categories, category] }));
    } else {
      let notebook = { id: crypto.randomUUID(), name: form.name, category_id: form.category_id };
      if (connected) notebook = await request('/api/notebooks', { method: 'POST', body: JSON.stringify(notebook) });
      setData((current) => ({ ...current, notebooks: [...current.notebooks, notebook] }));
      setSelectedNotebook(notebook.id);
    }
    setModal(null);
  }

  return (
    <div className={`app ${sidebarOpen ? '' : 'sidebar-collapsed'} ${composeMode ? 'compose-mode' : ''}`}>
      <header className="topbar">
        <div className="brand"><span className="brand-mark">L</span><span>leafnote</span></div>
        <button className="icon-button sidebar-toggle" onClick={() => setSidebarOpen(!sidebarOpen)} title="Toggle sidebar"><PanelLeftClose size={17} /></button>
        <div className="global-search"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your notes..." /><kbd>⌘ K</kbd></div>
        <div className="top-actions"><span className={`sync-dot ${connected ? 'online' : ''}`} /> <span className="sync-label">{connected ? 'Synced' : 'Local mode'}</span><button className="icon-button"><Bell size={17} /></button><button className="avatar">LM</button></div>
      </header>

      <aside className="sidebar">
        <div className="side-scroll">
          <nav className="primary-nav">
            <button className={view === 'notes' && selectedNotebook === 'all' ? 'active' : ''} onClick={() => { setView('notes'); setSelectedNotebook('all'); }}><LayoutList size={17} />All notes<span>{data.notes.length}</span></button>
            <button className={view === 'calendar' ? 'active' : ''} onClick={() => setView('calendar')}><CalendarDays size={17} />Calendar</button>
            <button onClick={() => { setView('notes'); setStatusFilter('Archived'); }}><Archive size={17} />Archive</button>
          </nav>

          <div className="side-heading"><span>Workspace</span><button onClick={() => setModal('category')} title="New category"><Plus size={15} /></button></div>
          <div className="category-tree">
            {data.categories.map((category) => (
              <div className="category" key={category.id}>
                <div className="category-title"><span className="color-dot" style={{ background: category.color }} />{category.name}<button onClick={() => setModal('notebook')}><Plus size={13} /></button></div>
                {data.notebooks.filter((book) => book.category_id === category.id).map((book) => (
                  <button key={book.id} className={`notebook ${selectedNotebook === book.id && view === 'notes' ? 'active' : ''}`} onClick={() => { setSelectedNotebook(book.id); setView('notes'); setStatusFilter('All'); }}><BookOpen size={14} /><span>{book.name}</span><em>{data.notes.filter((note) => note.notebook_id === book.id).length}</em></button>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="sidebar-foot"><button><Settings2 size={16} />Settings</button><div className="storage"><span><i /> 24 notes</span><small>Your quiet corner</small></div></div>
      </aside>

      <main className="main">
        {view === 'calendar' ? (
          <CalendarView notes={hydratedNotes} month={month} setMonth={setMonth} dateMode={dateMode} setDateMode={setDateMode} onOpen={(id) => { setSelectedNote(id); setView('notes'); setMobileList(false); }} />
        ) : composeMode ? (
          <Editor
            note={active}
            data={data}
            updateNote={updateNote}
            deleteNote={deleteNote}
            fullPage
            onBack={() => { setComposeMode(false); setMobileList(true); }}
          />
        ) : (
          <>
            <section className={`note-list ${mobileList ? 'mobile-show' : ''}`}>
              <div className="list-header">
                <div className="list-title"><p>{selectedNotebook === 'all' ? 'Your workspace' : active?.category_name || 'Notebook'}</p><h1>{selectedNotebook === 'all' ? 'All notes' : data.notebooks.find((b) => b.id === selectedNotebook)?.name}</h1></div>
                <button className="new-note" onClick={addNote}><Plus size={17} />New note</button>
              </div>
              <div className="filter-row">
                <button className="filter-button">{statusFilter}<ChevronDown size={13} /></button>
                <div className="sort-label"><Clock3 size={13} />Recently edited</div>
              </div>
              <div className="cards">
                {visibleNotes.length ? visibleNotes.map((note, index) => (
                  <div className={`note-row ${active?.id === note.id ? 'selected' : ''}`} style={{ '--delay': `${index * 25}ms` }} key={note.id}>
                    <button className="note-card" onClick={() => { setSelectedNote(note.id); setMobileList(false); setComposeMode(false); }}>
                      <div className="card-line">
                        <i className="card-dot" style={{ background: note.category_color }} />
                        <h3>{note.title || 'Untitled note'}</h3>
                        {note.remind_at && <span className="reminder"><Bell size={11} />{shortDate(note.remind_at)}</span>}
                      </div>
                      <div className="card-line card-sub">
                        <StatusPill value={note.status} />
                        <span className="book-label">{note.notebook_name}</span>
                        <span className="card-preview">{plainText(note.content) || 'Start writing something thoughtful...'}</span>
                      </div>
                    </button>
                    <button className="card-delete" title="Delete note" aria-label={`Delete ${note.title || 'Untitled note'}`} onClick={() => deleteNote(note.id)}><Trash2 size={14} /></button>
                  </div>
                )) : <div className="empty"><FileText size={28} /><h3>No notes found</h3><p>Try changing your filter or create a fresh note.</p></div>}
              </div>
            </section>
            <Editor note={active} data={data} updateNote={updateNote} deleteNote={deleteNote} onBack={() => setMobileList(true)} />
          </>
        )}
      </main>
      <button className="mobile-create" onClick={addNote}><Plus /></button>
      {modal && <CreateModal type={modal} categories={data.categories} close={() => setModal(null)} submit={createCollection} />}
    </div>
  );
}

function Editor({ note, data, updateNote, deleteNote, onBack, fullPage = false }) {
  if (!note) return <section className="editor empty-editor"><Sparkles size={34} /><h2>Make space for a thought</h2><p>Choose a note or start a new one.</p></section>;
  return (
    <section className={`editor ${fullPage ? 'editor-fullpage' : ''}`}>
      <div className="editor-toolbar">
        <button className={fullPage ? 'compose-back' : 'mobile-back'} onClick={onBack}><ChevronLeft size={18} />{fullPage ? 'All notes' : 'Notes'}</button>
        <span className={fullPage ? 'compose-state' : ''}>{fullPage && <i />} {fullPage ? 'New note · saved automatically' : `Edited ${shortDate(note.updated_at)}`}</span>
        <div><button className="icon-button"><MoreHorizontal size={18} /></button><button className="icon-button danger" title="Delete note" onClick={() => deleteNote(note.id)}><Trash2 size={16} /></button></div>
      </div>
      <div className="paper">
        <div className="breadcrumbs"><span style={{ background: note.category_color }} />{note.category_name}<ChevronRight size={12} />{note.notebook_name}</div>
        <input autoFocus={fullPage} className="title-input" aria-label="Note title" value={note.title} onChange={(e) => updateNote(note.id, { title: e.target.value })} placeholder="Untitled note" />
        <div className="meta-grid">
          <div><label><CalendarDays size={14} />Created</label><span>{new Date(note.created_at).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}</span></div>
          <div><label><Bell size={14} />Reminder</label><input type="date" value={isoForInput(note.remind_at)} onChange={(e) => updateNote(note.id, { remind_at: e.target.value ? new Date(`${e.target.value}T09:00`).toISOString() : null })} /></div>
          <div><label><Circle size={14} />Status</label><select value={note.status} onChange={(e) => updateNote(note.id, { status: e.target.value })}>{STATUS.map((value) => <option key={value}>{value}</option>)}</select></div>
          <div><label><FolderOpen size={14} />Notebook</label><select value={note.notebook_id || ''} onChange={(e) => updateNote(note.id, { notebook_id: e.target.value })}>{data.notebooks.map((book) => <option value={book.id} key={book.id}>{book.name}</option>)}</select></div>
        </div>
        <RichTextEditor
          noteId={note.id}
          content={note.content}
          onChange={(content) => updateNote(note.id, { content })}
        />
      </div>
    </section>
  );
}

function CalendarView({ notes, month, setMonth, dateMode, setDateMode, onOpen }) {
  const year = month.getFullYear(); const monthIndex = month.getMonth();
  const first = new Date(year, monthIndex, 1); const last = new Date(year, monthIndex + 1, 0);
  const startOffset = (first.getDay() + 6) % 7;
  const days = Array.from({ length: 42 }, (_, i) => new Date(year, monthIndex, i - startOffset + 1));
  const dated = notes.filter((note) => note[dateMode]);
  return (
    <section className="calendar-view">
      <div className="calendar-header"><div><p>Plan with perspective</p><h1>Calendar</h1></div><div className="calendar-controls"><div className="segmented"><button className={dateMode === 'remind_at' ? 'active' : ''} onClick={() => setDateMode('remind_at')}>Reminders</button><button className={dateMode === 'created_at' ? 'active' : ''} onClick={() => setDateMode('created_at')}>Created</button></div><button className="today-button" onClick={() => setMonth(new Date())}>Today</button><button className="icon-button" onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}><ChevronLeft size={17} /></button><button className="icon-button" onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}><ChevronRight size={17} /></button></div></div>
      <div className="month-title">{month.toLocaleDateString('en', { month: 'long', year: 'numeric' })}<span>{dated.length} dated notes</span></div>
      <div className="calendar-grid">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <div className="weekday" key={day}>{day}</div>)}{days.map((day) => {
        const events = dated.filter((note) => new Date(note[dateMode]).toDateString() === day.toDateString());
        const today = day.toDateString() === new Date().toDateString();
        return <div className={`calendar-day ${day.getMonth() !== monthIndex ? 'muted' : ''} ${today ? 'today' : ''}`} key={day.toISOString()}><span className="day-number">{day.getDate()}</span><div>{events.slice(0, 3).map((note) => <button className="calendar-event" style={{ '--event-color': note.category_color }} key={note.id} onClick={() => onOpen(note.id)}><i />{note.title}</button>)}</div>{events.length > 3 && <small>+{events.length - 3} more</small>}</div>;
      })}</div>
      <div className="calendar-legend">{[...new Map(notes.map((n) => [n.category_name, n])).values()].map((note) => <span key={note.category_name}><i style={{ background: note.category_color }} />{note.category_name}</span>)}</div>
    </section>
  );
}

function CreateModal({ type, categories, close, submit }) {
  const [name, setName] = useState(''); const [color, setColor] = useState(COLORS[0]); const [category, setCategory] = useState(categories[0]?.id || '');
  function handleSubmit(e) { e.preventDefault(); if (name.trim()) submit({ name: name.trim(), color, category_id: category }); }
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}><form className="modal" onSubmit={handleSubmit}><button type="button" className="modal-close" onClick={close}><X size={18} /></button><span className="modal-kicker">Organise your workspace</span><h2>New {type}</h2><p>{type === 'category' ? 'Categories group related notebooks and add a little colour.' : 'Notebooks keep related notes together inside a category.'}</p><label>Name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={type === 'category' ? 'e.g. Learning' : 'e.g. Reading notes'} /></label>{type === 'category' ? <fieldset><legend>Colour</legend><div className="color-picker">{COLORS.map((item) => <button type="button" className={color === item ? 'selected' : ''} style={{ background: item }} onClick={() => setColor(item)} key={item}>{color === item && <Check size={14} />}</button>)}</div></fieldset> : <label>Category<select value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>}<div className="modal-actions"><button type="button" onClick={close}>Cancel</button><button type="submit">Create {type}</button></div></form></div>;
}

export default App;
