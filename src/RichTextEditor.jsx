import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Table from '@tiptap/extension-table';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import TableRow from '@tiptap/extension-table-row';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import UnderlineExtension from '@tiptap/extension-underline';
import {
  Bold, Braces, CheckSquare, Code2, Columns3, Heading1, Heading2, ImagePlus,
  Italic, Link2, List, ListOrdered, Minus, Plus, Quote, Redo2, Rows3,
  Strikethrough, Table2, Trash2, Underline, Undo2,
} from 'lucide-react';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function editorContent(value) {
  if (!value) return '';
  if (/<(?:p|h[1-6]|ul|ol|blockquote|pre|table|img)\b/i.test(value)) return value;
  return value
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replaceAll('\n', '<br>')}</p>`)
    .join('');
}

function ToolButton({ label, active = false, disabled = false, onClick, children }) {
  return (
    <button
      type="button"
      className={`rich-tool ${active ? 'active' : ''}`}
      aria-label={label}
      title={label}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export default function RichTextEditor({ noteId, content, onChange }) {
  const fileInput = useRef(null);
  const [message, setMessage] = useState('');
  const [, refreshToolbar] = useState(0);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Link.configure({ openOnClick: false, autolink: true, defaultProtocol: 'https' }),
      UnderlineExtension,
      Image.configure({
        allowBase64: true,
        HTMLAttributes: { class: 'note-image' },
      }),
      Table.configure({ resizable: true, HTMLAttributes: { class: 'note-table' } }),
      TableRow,
      TableHeader,
      TableCell,
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: 'Begin writing. Type, paste, or add something from the toolbar…' }),
    ],
    content: editorContent(content),
    editorProps: {
      attributes: {
        class: 'rich-writing-surface',
        spellcheck: 'true',
      },
    },
    onUpdate: ({ editor: currentEditor }) => onChange(currentEditor.getHTML()),
    onSelectionUpdate: () => refreshToolbar((version) => version + 1),
  });

  const state = {
    bold: editor?.isActive('bold') || false,
    italic: editor?.isActive('italic') || false,
    underline: editor?.isActive('underline') || false,
    strike: editor?.isActive('strike') || false,
    heading1: editor?.isActive('heading', { level: 1 }) || false,
    heading2: editor?.isActive('heading', { level: 2 }) || false,
    bulletList: editor?.isActive('bulletList') || false,
    orderedList: editor?.isActive('orderedList') || false,
    taskList: editor?.isActive('taskList') || false,
    blockquote: editor?.isActive('blockquote') || false,
    codeBlock: editor?.isActive('codeBlock') || false,
    link: editor?.isActive('link') || false,
    table: editor?.isActive('table') || false,
    canUndo: editor?.can().undo() || false,
    canRedo: editor?.can().redo() || false,
  };

  useEffect(() => {
    if (!editor) return;
    const next = editorContent(content);
    if (editor.getHTML() !== next) editor.commands.setContent(next, false);
  }, [editor, noteId]);

  function addLink() {
    const previous = editor?.getAttributes('link').href || '';
    const href = window.prompt('Paste a link', previous);
    if (href === null || !editor) return;
    if (!href.trim()) editor.chain().focus().extendMarkRange('link').unsetLink().run();
    else editor.chain().focus().extendMarkRange('link').setLink({ href: href.trim() }).run();
  }

  function addImageUrl() {
    const src = window.prompt('Paste an image URL');
    if (src?.trim()) editor?.chain().focus().setImage({ src: src.trim() }).run();
  }

  function uploadImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !editor) return;
    if (!file.type.startsWith('image/')) {
      setMessage('Please choose an image file.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setMessage('Images must be smaller than 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      editor.chain().focus().setImage({ src: String(reader.result), alt: file.name }).run();
      setMessage('Image added to this note');
      window.setTimeout(() => setMessage(''), 2600);
    };
    reader.readAsDataURL(file);
  }

  if (!editor) return <div className="rich-editor-loading">Preparing your writing space…</div>;

  return (
    <div className="rich-editor">
      <div className="rich-toolbar" role="toolbar" aria-label="Text formatting">
        <div className="tool-group">
          <ToolButton label="Heading 1" active={state.heading1} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}><Heading1 size={16} /></ToolButton>
          <ToolButton label="Heading 2" active={state.heading2} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 size={16} /></ToolButton>
        </div>
        <div className="tool-group">
          <ToolButton label="Bold" active={state.bold} onClick={() => editor.chain().focus().toggleBold().run()}><Bold size={15} /></ToolButton>
          <ToolButton label="Italic" active={state.italic} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic size={15} /></ToolButton>
          <ToolButton label="Underline" active={state.underline} onClick={() => editor.chain().focus().toggleUnderline().run()}><Underline size={15} /></ToolButton>
          <ToolButton label="Strikethrough" active={state.strike} onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough size={15} /></ToolButton>
          <ToolButton label="Link" active={state.link} onClick={addLink}><Link2 size={15} /></ToolButton>
        </div>
        <div className="tool-group">
          <ToolButton label="Bullet list" active={state.bulletList} onClick={() => editor.chain().focus().toggleBulletList().run()}><List size={16} /></ToolButton>
          <ToolButton label="Numbered list" active={state.orderedList} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered size={16} /></ToolButton>
          <ToolButton label="Task list" active={state.taskList} onClick={() => editor.chain().focus().toggleTaskList().run()}><CheckSquare size={15} /></ToolButton>
        </div>
        <div className="tool-group">
          <ToolButton label="Quote" active={state.blockquote} onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote size={15} /></ToolButton>
          <ToolButton label="Code block" active={state.codeBlock} onClick={() => editor.chain().focus().toggleCodeBlock().run()}><Code2 size={15} /></ToolButton>
          <ToolButton label="Divider" onClick={() => editor.chain().focus().setHorizontalRule().run()}><Minus size={16} /></ToolButton>
        </div>
        <div className="tool-group media-tools">
          <ToolButton label="Upload image" onClick={() => fileInput.current?.click()}><ImagePlus size={16} /></ToolButton>
          <button type="button" className="url-image-button" onClick={addImageUrl} title="Add image from URL">URL</button>
          <ToolButton label="Insert table" active={state.table} onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><Table2 size={16} /></ToolButton>
        </div>
        <div className="tool-group history-tools">
          <ToolButton label="Undo" disabled={!state.canUndo} onClick={() => editor.chain().focus().undo().run()}><Undo2 size={15} /></ToolButton>
          <ToolButton label="Redo" disabled={!state.canRedo} onClick={() => editor.chain().focus().redo().run()}><Redo2 size={15} /></ToolButton>
        </div>
        <input ref={fileInput} className="hidden-file-input" type="file" accept="image/*" onChange={uploadImage} />
      </div>

      {state.table && (
        <div className="table-toolbar" role="toolbar" aria-label="Table actions">
          <span>Table</span>
          <button type="button" onClick={() => editor.chain().focus().addColumnAfter().run()}><Columns3 size={14} /><Plus size={10} />Column</button>
          <button type="button" onClick={() => editor.chain().focus().addRowAfter().run()}><Rows3 size={14} /><Plus size={10} />Row</button>
          <button type="button" onClick={() => editor.chain().focus().mergeOrSplit().run()}><Braces size={14} />Merge / split</button>
          <button type="button" className="table-delete" onClick={() => editor.chain().focus().deleteTable().run()}><Trash2 size={13} />Delete table</button>
        </div>
      )}

      {message && <div className="editor-message">{message}</div>}
      <EditorContent editor={editor} />
      <div className="editor-footnote">
        <span>{editor.getText().trim() ? `${editor.getText().trim().split(/\s+/).length} words` : '0 words'}</span>
        <span>Saved automatically</span>
      </div>
    </div>
  );
}
