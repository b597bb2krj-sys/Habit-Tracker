'use client';
import { useEffect, useRef, useState } from 'react';
import { findCategory, MAX_CATEGORY_NAME, type Category } from '@/lib/habits';
import { looksLikeMedicine } from '@/lib/medicines';
import { MedicineNote } from './MedicineNote';

export type CategoryDraft = { id?: string; name: string };

export function CategoryDialog({ draft, categories, onSave, onDelete, onClose }: { draft: CategoryDraft; categories: Category[]; onSave: (d: CategoryDraft) => void; onDelete: (id: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(draft.name);
  const [taken, setTaken] = useState(false);
  const [warned, setWarned] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  function save() {
    const same = findCategory(categories, name);
    if (same && same.id !== draft.id) setTaken(true);
    else if (name.trim()) onSave({ id: draft.id, name: name.trim() });
  }
  return (
    <dialog ref={ref} aria-labelledby="category-title" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim() !== draft.name && looksLikeMedicine(name)) setWarned(true); else save(); }}>
        <h2 id="category-title">{draft.id ? 'Edit category' : 'Add category'}</h2>
        {taken && <p className="error" role="alert">You already have a category with that name.</p>}
        <label>Category name<input ref={input} name="category-name" autoFocus required maxLength={MAX_CATEGORY_NAME} autoComplete="off" placeholder="Learning" value={name} onChange={(e) => { setName(e.target.value); setTaken(false); setWarned(false); }} /></label>
        {draft.id && <p>If you delete this category, its habits and their history move to &quot;No category&quot;.</p>}
        {warned ? (
          <MedicineNote onSave={save} onClose={onClose} onBack={() => { setWarned(false); input.current?.select(); input.current?.focus(); }} />
        ) : <div className="acts">
          <button className="main">Save</button>
          <button type="button" onClick={onClose}>Cancel</button>
          {draft.id && <button type="button" className="del" onClick={() => onDelete(draft.id!)}>Delete</button>}
        </div>}
      </form>
    </dialog>
  );
}
