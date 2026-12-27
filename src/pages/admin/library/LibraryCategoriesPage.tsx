import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  GripVertical,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useSchool } from '../../../context/SchoolContext';
import { LibraryCategory } from '../../../types/library';
import { Modal, StatusLabel } from '../../../components/CommonUI';

export const LibraryCategoriesPage: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const lib = db.library!;

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LibraryCategory | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [parentId, setParentId] = useState('');
  const [shelfRack, setShelfRack] = useState('A-1');
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const sortedCategories = useMemo(
    () => [...lib.categories].sort((a, b) => a.order - b.order),
    [lib.categories]
  );

  const countsByCat = useMemo(() => {
    const titles = new Map<string, number>();
    const copies = new Map<string, number>();
    const children = new Map<string, number>();
    const bookMap = new Map(lib.books.map((b) => [b.id, b]));
    lib.categories.forEach((c) => {
      if (c.parentId) children.set(c.parentId, (children.get(c.parentId) || 0) + 1);
    });
    lib.books.forEach((b) => {
      titles.set(b.categoryId, (titles.get(b.categoryId) || 0) + 1);
      if (b.subCategoryId) titles.set(b.subCategoryId, (titles.get(b.subCategoryId) || 0) + 1);
    });
    lib.copies.forEach((c) => {
      const bk = bookMap.get(c.bookId);
      if (!bk) return;
      copies.set(bk.categoryId, (copies.get(bk.categoryId) || 0) + 1);
      if (bk.subCategoryId) copies.set(bk.subCategoryId, (copies.get(bk.subCategoryId) || 0) + 1);
    });
    return { titles, copies, children };
  }, [lib.books, lib.copies, lib.categories]);

  const disallowedParentIds = useMemo(() => {
    const blocked = new Set<string>();
    if (!editing) return blocked;
    blocked.add(editing.id);
    const stack = [editing.id];
    while (stack.length > 0) {
      const curr = stack.pop()!;
      lib.categories.forEach((c) => {
        if (c.parentId === curr && !blocked.has(c.id)) {
          blocked.add(c.id);
          stack.push(c.id);
        }
      });
    }
    return blocked;
  }, [editing, lib.categories]);

  const filtered = sortedCategories.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.shelfRack.toLowerCase().includes(q)
    );
  });

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCode('');
    setParentId('');
    setShelfRack('A-1');
    setStatus('Active');
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEdit = (cat: LibraryCategory) => {
    setEditing(cat);
    setName(cat.name);
    setCode(cat.code);
    setParentId(cat.parentId || '');
    setShelfRack(cat.shelfRack);
    setStatus(cat.status);
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanCode = code.trim().toUpperCase();
    if (!cleanName || !cleanCode) {
      setErrorMsg('Category name and code are required.');
      return;
    }
    const duplicateCode = lib.categories.some(
      (c) => c.code.toUpperCase() === cleanCode && (!editing || c.id !== editing.id)
    );
    if (duplicateCode) {
      setErrorMsg(`Category code "${cleanCode}" is already in use.`);
      return;
    }
    if (parentId && disallowedParentIds.has(parentId)) {
      setErrorMsg('Cannot set a category or its sub-category as its own parent.');
      return;
    }
    setDb((prev) => {
      if (!prev.library) return prev;
      const cats = editing
        ? prev.library.categories.map((c) =>
            c.id === editing.id
              ? {
                  ...c,
                  name: cleanName,
                  code: cleanCode,
                  parentId: parentId || undefined,
                  shelfRack: shelfRack.trim() || 'A-1',
                  status,
                }
              : c
          )
        : [
            ...prev.library.categories,
            {
              id: `cat-${Date.now()}`,
              name: cleanName,
              code: cleanCode,
              parentId: parentId || undefined,
              shelfRack: shelfRack.trim() || 'A-1',
              status,
              order: prev.library.categories.length + 1,
            },
          ];
      return { ...prev, library: { ...prev.library, categories: cats } };
    });
    logActivity(
      editing ? 'Library Category Updated' : 'Library Category Added',
      `${editing ? 'Updated' : 'Added'} category "${cleanName}" (${cleanCode})`
    );
    setModalOpen(false);
  };

  const handleToggleActive = (cat: LibraryCategory) => {
    const nextStatus = cat.status === 'Active' ? 'Inactive' : 'Active';
    setDb((prev) => ({
      ...prev,
      library: prev.library
        ? {
            ...prev.library,
            categories: prev.library.categories.map((c) =>
              c.id === cat.id ? { ...c, status: nextStatus } : c
            ),
          }
        : prev.library,
    }));
    logActivity(
      'Library Category Status Changed',
      `Set category "${cat.name}" to ${nextStatus}`
    );
  };

  const handleDelete = (cat: LibraryCategory) => {
    const titleCount = countsByCat.titles.get(cat.id) || 0;
    const childCount = countsByCat.children.get(cat.id) || 0;
    if (titleCount > 0 || childCount > 0) return;
    setDb((prev) => ({
      ...prev,
      library: prev.library
        ? {
            ...prev.library,
            categories: prev.library.categories.filter((c) => c.id !== cat.id),
          }
        : prev.library,
    }));
    logActivity('Library Category Deleted', `Deleted empty category "${cat.name}"`);
  };

  const reorder = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const list = [...sortedCategories];
    const fromIdx = list.findIndex((c) => c.id === fromId);
    const toIdx = list.findIndex((c) => c.id === toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    const updated = list.map((c, idx) => ({ ...c, order: idx + 1 }));
    setDb((prev) => ({
      ...prev,
      library: prev.library ? { ...prev.library, categories: updated } : prev.library,
    }));
    logActivity('Library Category Reordered', `Moved category "${moved.name}" to position ${toIdx + 1}.`);
  };

  const moveStep = (id: string, dir: -1 | 1) => {
    const idx = sortedCategories.findIndex((c) => c.id === id);
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= sortedCategories.length) return;
    reorder(id, sortedCategories[targetIdx].id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-main)' }}>
            Library Categories
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Drag rows or use arrows to reorder. Categories with books cannot be deleted.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories..."
              className="themed-input pl-8 pr-3 py-1.5 text-xs w-52"
            />
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="btn-primary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Category
          </button>
        </div>
      </div>

      <div className="surface-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row text-left text-xs font-semibold">
              <th className="py-3 px-3 w-14">Order</th>
              <th className="py-3 px-3">Category Name</th>
              <th className="py-3 px-3">Code</th>
              <th className="py-3 px-3">Parent Category</th>
              <th className="py-3 px-3">Shelf / Rack</th>
              <th className="py-3 px-3 text-right">Titles</th>
              <th className="py-3 px-3 text-right">Copies</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr className="table-body-row">
                <td colSpan={9} className="py-8 px-3 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                  No categories match your search.
                </td>
              </tr>
            ) : (
              filtered.map((cat) => {
                const titleCount = countsByCat.titles.get(cat.id) || 0;
                const copyCount = countsByCat.copies.get(cat.id) || 0;
                const childCount = countsByCat.children.get(cat.id) || 0;
                const canDelete = titleCount === 0 && childCount === 0;
                const deleteTitle =
                  titleCount > 0
                    ? 'Cannot delete category with books'
                    : childCount > 0
                    ? 'Cannot delete category with sub-categories'
                    : 'Delete empty category';
                const parentName = cat.parentId
                  ? lib.categories.find((p) => p.id === cat.parentId)?.name || '—'
                  : '—';
                return (
                  <tr
                    key={cat.id}
                    draggable={!search.trim()}
                    onDragStart={() => setDraggedId(cat.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedId) reorder(draggedId, cat.id);
                      setDraggedId(null);
                    }}
                    className="table-body-row"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1 text-[#64748B]">
                        <GripVertical className="w-3.5 h-3.5 cursor-grab" />
                        <button type="button" onClick={() => moveStep(cat.id, -1)} className="hover:text-[#0F1F3D] cursor-pointer" aria-label="Move up">
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button type="button" onClick={() => moveStep(cat.id, 1)} className="hover:text-[#0F1F3D] cursor-pointer" aria-label="Move down">
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-semibold">{cat.name}</td>
                    <td className="py-2.5 px-3 font-mono-num text-xs">{cat.code}</td>
                    <td className="py-2.5 px-3 text-xs">{parentName}</td>
                    <td className="py-2.5 px-3 font-mono-num text-xs">{cat.shelfRack}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-xs">{titleCount}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-xs">{copyCount}</td>
                    <td className="py-2.5 px-3">
                      <StatusLabel tone={cat.status === 'Active' ? 'success' : 'neutral'} text={cat.status} />
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          className="btn-secondary px-2 py-1 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(cat)}
                          className="btn-secondary px-2 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          {cat.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          disabled={!canDelete}
                          onClick={() => handleDelete(cat)}
                          title={deleteTitle}
                          className="px-2 py-1 rounded border border-[#FECACA] bg-[#FEF2F2] text-[#D4574B] text-[11px] font-semibold disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Category' : 'Add Category'}>
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          {errorMsg && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#D4574B] px-3 py-2">{errorMsg}</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Category Name *</label>
              <input value={name} onChange={(e) => { setName(e.target.value); setErrorMsg(''); }} className="themed-input w-full px-3 py-2 text-sm" required />
            </div>
            <div>
              <label className="block font-semibold mb-1">Code *</label>
              <input value={code} onChange={(e) => { setCode(e.target.value); setErrorMsg(''); }} placeholder="UR, SC, CS" className="themed-input w-full px-3 py-2 text-sm font-mono-num uppercase" required />
            </div>
            <div>
              <label className="block font-semibold mb-1">Parent Category (optional)</label>
              <select value={parentId} onChange={(e) => { setParentId(e.target.value); setErrorMsg(''); }} className="themed-input w-full px-3 py-2 text-sm">
                <option value="">None (Top-level)</option>
                {sortedCategories
                  .filter((c) => !disallowedParentIds.has(c.id))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Shelf / Rack</label>
              <input value={shelfRack} onChange={(e) => setShelfRack(e.target.value)} className="themed-input w-full px-3 py-2 text-sm font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')} className="themed-input w-full px-3 py-2 text-sm">
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary px-4 py-1.5 font-semibold">
              Cancel
            </button>
            <button type="submit" className="btn-primary px-4 py-1.5 font-semibold">
              Save Category
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
