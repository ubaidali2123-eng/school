import React, { useEffect, useState } from 'react';
import { Plus, Search, Trash2, RotateCcw, ShoppingCart, Download } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { InventoryItem } from '../../types/school';
import { formatPKR, todayISO, exportToCSV } from '../../utils/formatters';
import { StatusLabel, Modal } from '../../components/CommonUI';
import { exportTablePDF } from '../../utils/pdfExporter';

export const InventoryModule: React.FC<{ section: 'directory' | 'allocations' }> = ({ section }) => {
  const { db, setDb, logActivity, pendingSearchFilter, setPendingSearchFilter } = useSchool();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState<'All' | 'In Stock' | 'Low Stock'>('All');
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    if (!pendingSearchFilter) return;
    if (pendingSearchFilter.lowStockOnly) {
      setStockFilter('Low Stock');
    }
    setPendingSearchFilter(null);
  }, [pendingSearchFilter, setPendingSearchFilter]);

  const [itemName, setItemName] = useState('');
  const [itemSku, setItemSku] = useState('');
  const [itemCat, setItemCat] = useState<InventoryItem['category']>('IT & Lab');
  const [itemLoc, setItemLoc] = useState('Main Store');
  const [itemCust, setItemCust] = useState('Admin Office');
  const [itemQty, setItemQty] = useState(10);
  const [itemCost, setItemCost] = useState(2500);

  // Allocation & Purchase form state
  const [allocItemId, setAllocItemId] = useState(db.inventoryItems[0]?.id || '');
  const [allocTarget, setAllocTarget] = useState('Class 9-A');
  const [allocQty, setAllocQty] = useState(2);

  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [purItem, setPurItem] = useState('');
  const [purQty, setPurQty] = useState(10);
  const [purCost, setPurCost] = useState(15000);

  if (section === 'directory') {
    const categories = Array.from(new Set(db.inventoryItems.map((i) => i.category)));
    const totalUnits = db.inventoryItems.reduce((s, i) => s + i.quantity, 0);
    const totalValue = db.inventoryItems.reduce((s, i) => s + i.quantity * i.unitCost, 0);
    const lowStock = db.inventoryItems.filter((i) => i.quantity <= db.settings.lowStockThreshold);

    const filtered = db.inventoryItems.filter((i) => {
      if (catFilter !== 'All' && i.category !== catFilter) return false;
      const isLow = i.quantity <= db.settings.lowStockThreshold;
      if (stockFilter === 'Low Stock' && !isLow) return false;
      if (stockFilter === 'In Stock' && isLow) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q);
      }
      return true;
    });

    const handleAddItem = (e: React.FormEvent) => {
      e.preventDefault();
      if (!itemName.trim()) return;
      setDb((prev) => ({
        ...prev,
        inventoryItems: [
          {
            id: `inv-${Date.now()}`,
            name: itemName.trim(),
            sku: itemSku.trim() || `SKU-${Math.floor(100 + Math.random() * 899)}`,
            category: itemCat,
            location: itemLoc,
            custodian: itemCust,
            quantity: itemQty,
            unitCost: itemCost,
          },
          ...prev.inventoryItems,
        ],
      }));
      logActivity('Inventory Item Added', `Added ${itemName.trim()} (Qty: ${itemQty})`);
      setAddOpen(false);
      setItemName('');
    };

    const handleExportCSV = () => {
      exportToCSV(
        `inventory_directory_${todayISO()}`,
        ['SKU', 'Item Name', 'Category', 'Location', 'Custodian', 'Quantity', 'Unit Cost (PKR)', 'Valuation (PKR)', 'Status'],
        filtered.map((item) => [
          item.sku,
          item.name,
          item.category,
          item.location,
          item.custodian,
          item.quantity,
          item.unitCost,
          item.quantity * item.unitCost,
          item.quantity <= db.settings.lowStockThreshold ? 'Low Stock' : 'In Stock',
        ])
      );
    };

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">Asset Categories</p>
            <p className="text-2xl font-bold font-mono-num text-[var(--text-main)] mt-1">{categories.length}</p>
          </div>
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">Total Units in Stock</p>
            <p className="text-2xl font-bold font-mono-num text-[var(--text-main)] mt-1">{totalUnits}</p>
          </div>
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">Estimated Asset Value</p>
            <p className="text-xl sm:text-2xl font-bold font-mono-num text-[var(--status-success)] mt-1">{formatPKR(totalValue)}</p>
          </div>
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">Low Stock Alerts (≤ {db.settings.lowStockThreshold})</p>
            <p className="text-2xl font-bold font-mono-num text-[var(--status-warning)] mt-1">{lowStock.length}</p>
          </div>
        </div>

        <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search item or SKU..." className="pl-8 pr-3 py-1.5 text-xs themed-input" />
            </div>
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="px-3 py-1.5 text-xs themed-input">
              <option value="All">All Categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={stockFilter} onChange={(e) => setStockFilter(e.target.value as typeof stockFilter)} className="px-3 py-1.5 text-xs themed-input">
              <option value="All">All Stock Levels</option>
              <option value="In Stock">In Stock</option>
              <option value="Low Stock">Low Stock</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                void exportTablePDF({
                  filename: `inventory_directory_${todayISO()}`,
                  school: db.settings,
                  title: 'INVENTORY & ASSET REGISTER',
                  subtitle: `Category: ${catFilter} · Stock Filter: ${stockFilter}`,
                  summaryItems: [
                    { label: 'Categories', value: String(categories.length) },
                    { label: 'Total Units', value: String(totalUnits) },
                    { label: 'Asset Valuation', value: formatPKR(totalValue) },
                    { label: 'Low Stock', value: String(lowStock.length) },
                  ],
                  headers: ['SKU', 'Item Name', 'Category', 'Location', 'Custodian', 'Qty', 'Valuation', 'State'],
                  rows: filtered.map((item) => [
                    item.sku,
                    item.name,
                    item.category,
                    item.location,
                    item.custodian,
                    item.quantity,
                    formatPKR(item.quantity * item.unitCost),
                    item.quantity <= db.settings.lowStockThreshold ? 'Low Stock' : 'In Stock',
                  ]),
                });
              }}
              className="px-3.5 py-2 text-xs font-semibold btn-secondary inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <button type="button" onClick={handleExportCSV} className="px-3.5 py-2 text-xs font-semibold btn-secondary inline-flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button type="button" onClick={() => setAddOpen(true)} className="px-4 py-2 text-xs font-semibold btn-primary inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4" />
              Add Item
            </button>
          </div>
        </div>

        <div className="surface-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
                <th className="py-3 px-4">Item &amp; SKU</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Location / Custodian</th>
                <th className="py-3 px-4 text-right">Quantity</th>
                <th className="py-3 px-4 text-right">Valuation</th>
                <th className="py-3 px-4">Stock State</th>
                <th className="py-3 px-4 text-right">Delete</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const isLow = item.quantity <= db.settings.lowStockThreshold;
                return (
                  <tr key={item.id} className="table-body-row">
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-[var(--text-main)]">{item.name}</p>
                      <p className="text-[11px] font-mono text-[var(--text-secondary)]">{item.sku}</p>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[var(--text-secondary)]">{item.category}</td>
                    <td className="py-2.5 px-4 text-xs">
                      <span className="block text-[var(--text-main)]">{item.location}</span>
                      <span className="text-[var(--text-secondary)]">{item.custodian}</span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num font-bold text-[var(--text-main)]">{item.quantity}</td>
                    <td className="py-2.5 px-4 text-right font-mono-num text-[var(--text-main)]">{formatPKR(item.quantity * item.unitCost)}</td>
                    <td className="py-2.5 px-4">
                      <StatusLabel tone={isLow ? 'warning' : 'success'} text={isLow ? 'Low Stock' : 'In Stock'} />
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        onClick={() =>
                          setDb((prev) => ({
                            ...prev,
                            inventoryItems: prev.inventoryItems.filter((x) => x.id !== item.id),
                          }))
                        }
                        className="p-1.5 text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)] rounded-[8px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Inventory Item">
          <form onSubmit={handleAddItem} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <input required value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="Item Name" className="px-3 py-2 text-sm themed-input" />
              <input value={itemSku} onChange={(e) => setItemSku(e.target.value)} placeholder="SKU (e.g. IT-09)" className="px-3 py-2 text-sm themed-input" />
              <select value={itemCat} onChange={(e) => setItemCat(e.target.value as InventoryItem['category'])} className="px-3 py-2 text-sm themed-input">
                <option value="IT & Lab">IT &amp; Lab</option>
                <option value="Furniture">Furniture</option>
                <option value="Books & Library">Books &amp; Library</option>
                <option value="Sports">Sports</option>
                <option value="Stationery">Stationery</option>
                <option value="Transport">Transport</option>
              </select>
              <input value={itemLoc} onChange={(e) => setItemLoc(e.target.value)} placeholder="Location" className="px-3 py-2 text-sm themed-input" />
              <input value={itemCust} onChange={(e) => setItemCust(e.target.value)} placeholder="Custodian" className="px-3 py-2 text-sm themed-input" />
              <input type="number" value={itemQty} onChange={(e) => setItemQty(Number(e.target.value))} placeholder="Quantity" className="px-3 py-2 text-sm themed-input font-mono-num" />
              <input type="number" value={itemCost} onChange={(e) => setItemCost(Number(e.target.value))} placeholder="Unit Cost (PKR)" className="col-span-2 px-3 py-2 text-sm themed-input font-mono-num" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 text-xs font-semibold btn-secondary">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold btn-primary">Save Item</button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // Stock Allocations & Supplier Purchase Entries
  const handleAllocate = (e: React.FormEvent) => {
    e.preventDefault();
    const item = db.inventoryItems.find((i) => i.id === allocItemId);
    if (!item || allocQty <= 0) return;
    setDb((prev) => ({
      ...prev,
      inventoryAllocations: [
        {
          id: `ia-${Date.now()}`,
          itemId: item.id,
          itemName: item.name,
          assignedTo: allocTarget,
          quantity: allocQty,
          allocatedDate: todayISO(),
          status: 'Allocated',
        },
        ...prev.inventoryAllocations,
      ],
    }));
    logActivity('Stock Allocated', `Assigned ${allocQty} x ${item.name} to ${allocTarget}`);
  };

  const handleRecordPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim() || !purItem.trim()) return;
    setDb((prev) => ({
      ...prev,
      purchases: [
        {
          id: `pur-${Date.now()}`,
          supplierName: supName.trim(),
          phone: supPhone.trim(),
          itemName: purItem.trim(),
          quantity: purQty,
          totalCost: purCost,
          date: todayISO(),
        },
        ...prev.purchases,
      ],
    }));
    setSupName('');
    setPurItem('');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleAllocate} className="lg:col-span-4 surface-card p-5 space-y-3 h-fit">
          <h3 className="section-title">Allocate Stock Asset</h3>
          <select value={allocItemId} onChange={(e) => setAllocItemId(e.target.value)} className="w-full px-3 py-2 text-xs themed-input">
            {db.inventoryItems.map((i) => <option key={i.id} value={i.id}>{i.name} (Avail: {i.quantity})</option>)}
          </select>
          <input value={allocTarget} onChange={(e) => setAllocTarget(e.target.value)} placeholder="Room / Teacher / Dept" className="w-full px-3 py-2 text-xs themed-input" />
          <input type="number" min={1} value={allocQty} onChange={(e) => setAllocQty(Number(e.target.value))} className="w-full px-3 py-2 text-xs themed-input font-mono-num" />
          <button type="submit" className="w-full py-2 text-xs font-semibold btn-primary">
            Assign Asset
          </button>
        </form>

        <div className="lg:col-span-8 surface-card p-5">
          <h3 className="section-title mb-3">Allocation History</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header-row text-left text-xs">
                  <th className="py-2.5 px-3">Item</th>
                  <th className="py-2.5 px-3">Assigned To</th>
                  <th className="py-2.5 px-3">Qty</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {db.inventoryAllocations.map((al) => (
                  <tr key={al.id} className="table-body-row">
                    <td className="py-2.5 px-3 font-semibold text-[var(--text-main)]">{al.itemName}</td>
                    <td className="py-2.5 px-3 text-xs text-[var(--text-secondary)]">{al.assignedTo}</td>
                    <td className="py-2.5 px-3 font-mono-num text-[var(--text-main)]">{al.quantity}</td>
                    <td className="py-2.5 px-3 font-mono-num text-xs text-[var(--text-secondary)]">{al.allocatedDate}</td>
                    <td className="py-2.5 px-3">
                      {al.status === 'Allocated' ? (
                        <button
                          onClick={() =>
                            setDb((prev) => ({
                              ...prev,
                              inventoryAllocations: prev.inventoryAllocations.map((x) =>
                                x.id === al.id ? { ...x, status: 'Returned', returnedDate: todayISO() } : x
                              ),
                            }))
                          }
                          className="px-2.5 py-1 text-xs font-semibold btn-secondary inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" /> Mark Returned
                        </button>
                      ) : (
                        <StatusLabel tone="success" text={`Returned ${al.returnedDate}`} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Purchase Entries & Supplier List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleRecordPurchase} className="lg:col-span-4 surface-card p-5 space-y-3 h-fit">
          <h3 className="section-title flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-[var(--portal-accent)]" />
            Record Purchase Entry
          </h3>
          <input required value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="Supplier Name" className="w-full px-3 py-2 text-xs themed-input" />
          <input value={supPhone} onChange={(e) => setSupPhone(e.target.value)} placeholder="Supplier Phone" className="w-full px-3 py-2 text-xs themed-input" />
          <input required value={purItem} onChange={(e) => setPurItem(e.target.value)} placeholder="Purchased Item" className="w-full px-3 py-2 text-xs themed-input" />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" value={purQty} onChange={(e) => setPurQty(Number(e.target.value))} placeholder="Qty" className="px-3 py-2 text-xs themed-input font-mono-num" />
            <input type="number" value={purCost} onChange={(e) => setPurCost(Number(e.target.value))} placeholder="Total PKR" className="px-3 py-2 text-xs themed-input font-mono-num" />
          </div>
          <button type="submit" className="w-full py-2 text-xs font-semibold btn-primary">
            Save Purchase
          </button>
        </form>

        <div className="lg:col-span-8 surface-card p-5">
          <h3 className="section-title mb-3">Supplier Directory &amp; Purchase Log</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header-row text-left text-xs">
                  <th className="py-2.5 px-3">Supplier</th>
                  <th className="py-2.5 px-3">Item</th>
                  <th className="py-2.5 px-3">Qty</th>
                  <th className="py-2.5 px-3 text-right">Total Cost</th>
                  <th className="py-2.5 px-3">Date</th>
                </tr>
              </thead>
              <tbody>
                {db.purchases.map((p) => (
                  <tr key={p.id} className="table-body-row">
                    <td className="py-2.5 px-3">
                      <span className="font-semibold block text-[var(--text-main)]">{p.supplierName}</span>
                      <span className="text-[11px] text-[var(--text-secondary)]">{p.phone}</span>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[var(--text-secondary)]">{p.itemName}</td>
                    <td className="py-2.5 px-3 font-mono-num text-[var(--text-main)]">{p.quantity}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[var(--text-main)]">{formatPKR(p.totalCost)}</td>
                    <td className="py-2.5 px-3 font-mono-num text-xs text-[var(--text-secondary)]">{p.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
