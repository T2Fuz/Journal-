import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import { buildExtensions, toHtml } from '../editorSetup.js'
import { kindOf, uploadAndInsertMany } from '../fileInsert.js'
import { PAGE_COLORS } from '../editorOptions.js'
import { stripHtml } from '../titleUtils.js'
import { IconArrowDown, IconArrowUp, IconPalette, IconTrash } from './Icons.jsx'

const keepFocus = (e) => e.preventDefault()

export const newBlockId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

// A page keeps a list of blocks. Old pages (before blocks) become ONE block.
export function deriveBlocks(page) {
  if (Array.isArray(page.blocks) && page.blocks.length) return page.blocks
  return [{ id: 'b0', html: toHtml(page.content), color: 'none' }]
}

export const isBlockEmpty = (html) =>
  !stripHtml(html || '') && !/<(img|audio|table|hr)/i.test(html || '')

function ActionBtn({ label, onClick, disabled, danger, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onMouseDown={keepFocus}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-full active:bg-line disabled:opacity-30 ${
        danger ? 'text-red-500' : 'text-muted'
      }`}
    >
      {children}
    </button>
  )
}

// One Google-Keep-style card. It has its own editor.
export function BlockCard({
  block,
  active,
  autoFocus,
  index,
  total,
  plain,
  minH,
  ruleClass,
  ruleVars,
  onChange,
  onFocus,
  onBlur,
  onReady,
  onGone,
  onColor,
  onMove,
  onDelete,
  onAutoFocused,
}) {
  const cb = useRef({})
  const cardRef = useRef(null)
  const [palette, setPalette] = useState(false)
  const [note, setNote] = useState('')
  const edRef = useRef(null)

  const addFiles = (files) => uploadAndInsertMany(edRef.current, files, setNote)
  // Which pasted/dropped files should WE handle? Copied pictures always; audio, pdf, doc etc.
  // Phones often hand over a copied file together with extra html/text, so we accept every real file.
  const wanted = (dt) => {
    if (!dt) return []
    const out = []
    const seen = new Set()
    const add = (f) => {
      if (!f) return
      const key = `${f.name}|${f.size}|${f.type}`
      if (seen.has(key)) return
      seen.add(key)
      out.push(f)
    }
    ;[...(dt.files || [])].forEach(add)
    ;[...(dt.items || [])].forEach((it) => {
      if (it.kind === 'file') add(it.getAsFile())
    })
    // text copied from a web page / Word can carry a tiny picture too: only keep pictures then
    const hasHtml = [...(dt.types || [])].includes('text/html')
    const text = (dt.getData && dt.getData('text/plain')) || ''
    if (hasHtml && text.trim().length > 0) return out.filter((f) => kindOf(f) === 'image')
    return out
  }
  // Phone copied a file but the browser only gave a path/link, not the file itself
  const explainEmptyPaste = (dt) => {
    if (!dt) return false
    const text = ((dt.getData && dt.getData('text/plain')) || '').trim()
    const types = [...(dt.types || [])]
    if (/^(content|file):\/\//i.test(text) || (types.includes('Files') && !dt.files?.length)) {
      cb.current.setNote(
        'Ei phone/browser copy kora file ta paste e dite dicche na (shudhu link dicche). Insert > Audio file / File diye add korun.'
      )
      return true
    }
    return false
  }
  cb.current = { onChange, onFocus, onBlur, addFiles, wanted, explainEmptyPaste, setNote }

  const editor = useEditor({
    extensions: buildExtensions(),
    content: toHtml(block.html),
    editorProps: {
      attributes: { class: 'journal-editor' },
      // Ctrl+V / long-press Paste of a copied picture or file, or dragging files in
      handlePaste: (_view, event) => {
        const files = cb.current.wanted(event.clipboardData)
        if (!files.length) {
          if (cb.current.explainEmptyPaste(event.clipboardData)) event.preventDefault()
          return false
        }
        event.preventDefault()
        cb.current.addFiles(files)
        return true
      },
      handleDrop: (_view, event) => {
        const files = cb.current.wanted(event.dataTransfer)
        if (!files.length) return false
        event.preventDefault()
        cb.current.addFiles(files)
        return true
      },
    },
    onUpdate: ({ editor }) => cb.current.onChange(block.id, editor.getHTML()),
    onFocus: ({ editor }) => cb.current.onFocus(block.id, editor),
    onBlur: () => cb.current.onBlur(block.id),
  })

  edRef.current = editor

  useEffect(() => {
    if (!editor) return
    onReady(block.id, editor)
    return () => onGone(block.id, editor)
  }, [editor]) // eslint-disable-line react-hooks/exhaustive-deps

  // Change from ANOTHER device -> show it, but never while I'm typing here.
  useEffect(() => {
    if (!editor || editor.isFocused) return
    if (editor.getHTML() === toHtml(block.html)) return
    editor.commands.setContent(toHtml(block.html), false)
  }, [block.html, editor])

  // A brand-new block (the + button) gets the cursor right away.
  useEffect(() => {
    if (!editor || !autoFocus) return
    editor.commands.focus('end')
    cardRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    onAutoFocused()
  }, [editor, autoFocus]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!active) setPalette(false)
  }, [active])

  const color = PAGE_COLORS[block.color] || PAGE_COLORS.none

  return (
    <div
      ref={cardRef}
      className={
        plain
          ? 'plain-block mb-3 break-inside-avoid px-0.5 pt-1 pb-2' // single block = plain writing area, like Keep
          : `block-card mb-3 break-inside-avoid rounded-2xl border px-4 pt-3 pb-2 shadow-sm ${
              active ? 'border-pink-600 ring-1 ring-pink-600/40' : 'border-line'
            }`
      }
      style={{ '--blk-light': color.light, '--blk-dark': color.dark, '--blk-min': minH }}
    >
      <div className={ruleClass} style={ruleVars}>
        <EditorContent editor={editor} />
      </div>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}

      {active && (
        <div className="mt-1 -mx-2 flex flex-wrap items-center gap-0.5">
          <ActionBtn label="Block color" onClick={() => setPalette((p) => !p)}>
            <IconPalette size={18} />
          </ActionBtn>
          <ActionBtn label="Move up" disabled={index === 0} onClick={() => onMove(block.id, -1)}>
            <IconArrowUp size={18} />
          </ActionBtn>
          <ActionBtn label="Move down" disabled={index === total - 1} onClick={() => onMove(block.id, 1)}>
            <IconArrowDown size={18} />
          </ActionBtn>
          <span className="flex-1" />
          <ActionBtn label="Delete block" danger onClick={() => onDelete(block.id)}>
            <IconTrash size={18} />
          </ActionBtn>
        </div>
      )}
      {active && palette && (
        <div className="no-scrollbar -mx-1 mb-1 mt-1 flex gap-2 overflow-x-auto px-1 py-1">
          {Object.entries(PAGE_COLORS).map(([key, c]) => (
            <button
              key={key}
              type="button"
              aria-label={c.label}
              onMouseDown={keepFocus}
              onClick={() => onColor(block.id, key)}
              className={`h-8 w-8 shrink-0 rounded-full border border-line ${
                (block.color || 'none') === key ? 'ring-2 ring-pink-600 ring-offset-2 ring-offset-[var(--c-surface)]' : ''
              }`}
              style={{ background: c.light }}
            />
          ))}
        </div>
      )}
    </div>
  )
}
