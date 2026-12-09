'use client'

import React, { useState } from 'react'
import { useProducts } from '@/lib/hooks'
import { Plus, Trash2, Package, Sparkles, Tag, DollarSign, Boxes, Layers } from 'lucide-react'
import { Portal } from '@/components/ui/portal'
import { createClient } from '@/lib/supabase/client'
import { MetricCard, SectionPanel } from '@/components/dashboard/EmpireCards'
import { VariantsPanel } from '@/components/products/VariantsPanel'

const emptyProductForm = {
  name: '',
  description: '',
  type: 'physical' as const,
  status: 'draft' as const,
  price: 0,
  trackStock: false,
  stockQuantity: 0,
}

export default function ProductsPage() {
  const [businessId, setBusinessId] = useState<string>('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingProductId, setEditingProductId] = useState<string | null>(null)
  const [newProduct, setNewProduct] = useState(emptyProductForm)
  const [variantsFor, setVariantsFor] = useState<{ id: string; name: string } | null>(null)
  const { products, createProduct, updateProduct, deleteProduct } = useProducts(businessId)

  React.useEffect(() => {
    const fetchBusinessId = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: business } = await supabase
          .from('business_users')
          .select('business_id')
          .eq('user_id', user.id)
          .limit(1)
          .single()
        if (business) setBusinessId((business as any).business_id)
      }
    }
    fetchBusinessId()
  }, [])

  const handleSaveProduct = async () => {
    if (!newProduct.name.trim()) return

    if (editingProductId) {
      await updateProduct(editingProductId, {
        name: newProduct.name,
        description: newProduct.description || undefined,
        type: newProduct.type,
        status: newProduct.status,
        price: newProduct.price,
        track_stock: newProduct.trackStock,
        is_unlimited: !newProduct.trackStock,
        stock_quantity: newProduct.trackStock ? newProduct.stockQuantity : 0,
      })
    } else {
      await createProduct({
        business_id: businessId,
        name: newProduct.name,
        description: newProduct.description || undefined,
        type: newProduct.type,
        status: newProduct.status,
        price: newProduct.price,
        currency: 'USD',
        track_stock: newProduct.trackStock,
        is_unlimited: !newProduct.trackStock,
        stock_quantity: newProduct.trackStock ? newProduct.stockQuantity : 0,
      })
    }
    setNewProduct(emptyProductForm)
    setEditingProductId(null)
    setShowCreateModal(false)
  }

  function handleEditProduct(product: typeof products[number]) {
    setEditingProductId(product.id)
    setNewProduct({
      name: product.name,
      description: product.description || '',
      type: (product.type as any) || 'physical',
      status: (product.status as any) || 'draft',
      price: product.price,
      trackStock: !!product.track_stock,
      stockQuantity: product.stock_quantity ?? 0,
    })
    setShowCreateModal(true)
  }

  const totalValue = products.reduce((sum, product) => sum + (product.price || 0), 0)
  const liveProducts = products.filter((product) => product.status === 'active').length

  if (!businessId) return <div className="p-6">Loading...</div>

  return (
    <div className="space-y-8">
      <div className="rounded-4xl border border-[#C8FF00]/10 bg-[radial-gradient(circle_at_top_left,_rgba(200, 255, 0,0.16),_transparent_38%),linear-gradient(135deg,#0E1116_0%,#07070A_100%)] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 px-4 py-2 text-sm text-[#C8FF00]">
              <Sparkles className="h-4 w-4" /> Offer catalog
            </div>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">Shape your core offers into a polished, sellable catalog.</h1>
            <p className="mt-3 text-base leading-7 text-[#F8F9FA]/70">Turn offerings into a clear product layer that supports your brand, pricing and growth engine.</p>
          </div>
          <button onClick={() => setShowCreateModal(true)} className="inline-flex items-center gap-2 rounded-full bg-[#C8FF00] px-5 py-3 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90">
            <Plus className="h-4 w-4" /> Add product
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard title="Products" value={products.length.toString()} description="Offers currently in your catalog" icon={Package} accent="gold" />
        <MetricCard title="Live offers" value={liveProducts.toString()} description="Products ready for sale or delivery" icon={Tag} accent="emerald" trend="Ready" />
        <MetricCard title="Catalog value" value={`$${totalValue.toFixed(2)}`} description="Combined baseline pricing" icon={DollarSign} accent="slate" trend="Tracked" />
      </div>

      {showCreateModal && (
        // Portaled: see components/ui/portal.tsx's doc comment.
        <Portal>
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-[1.6rem] border border-[#C8FF00]/20 bg-[#0E1116] p-6">
            <h2 className="mb-4 text-2xl font-bold text-white">{editingProductId ? 'Edit product' : 'Add new product'}</h2>
            <div className="space-y-4">
              <input type="text" placeholder="Product name" value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]" />
              <textarea placeholder="Description" value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]" />
              <select value={newProduct.type} onChange={(e) => setNewProduct({ ...newProduct, type: e.target.value as any })} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]">
                <option value="physical">Physical</option>
                <option value="digital">Digital</option>
                <option value="service">Service</option>
                <option value="subscription">Subscription</option>
                <option value="course">Course</option>
              </select>
              <input type="number" placeholder="Price" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: parseFloat(e.target.value) })} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]" />
              {newProduct.type === 'physical' ? (
                <div className="space-y-3 rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] p-4">
                  <label className="flex items-center gap-2 text-sm text-[#F8F9FA]/80">
                    <input
                      type="checkbox"
                      checked={newProduct.trackStock}
                      onChange={(e) => setNewProduct({ ...newProduct, trackStock: e.target.checked })}
                      className="h-4 w-4 rounded border-[#C8FF00]/30 bg-[#0E1116] text-[#C8FF00] focus:ring-[#C8FF00]"
                    />
                    Track stock quantity
                  </label>
                  {newProduct.trackStock ? (
                    <input
                      type="number"
                      min={0}
                      placeholder="Quantity in stock"
                      value={newProduct.stockQuantity}
                      onChange={(e) => setNewProduct({ ...newProduct, stockQuantity: parseInt(e.target.value, 10) || 0 })}
                      className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#0E1116] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]"
                    />
                  ) : (
                    <p className="text-xs text-[#F8F9FA]/50">Unlimited stock — this product never runs out.</p>
                  )}
                </div>
              ) : null}
            </div>
            <div className="mt-6 flex gap-4">
              <button
                onClick={() => { setShowCreateModal(false); setEditingProductId(null); setNewProduct(emptyProductForm) }}
                className="flex-1 rounded-full border border-[#C8FF00]/20 px-4 py-2 text-white transition hover:bg-[#C8FF00]/10"
              >
                Cancel
              </button>
              <button onClick={handleSaveProduct} className="flex-1 rounded-full bg-[#C8FF00] px-4 py-2 font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90">
                {editingProductId ? 'Save changes' : 'Create'}
              </button>
            </div>
          </div>
        </div>
        </Portal>
      )}

      <SectionPanel title="Product catalog" subtitle="Move from concept to commerce with a clear, premium set of offers">
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <div key={product.id} className="rounded-[1.35rem] border border-[#C8FF00]/10 bg-[#11151E] p-6 transition hover:border-[#C8FF00]/30">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-[#C8FF00]/10 p-3 text-[#C8FF00]">
                    <Package className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white">{product.name}</h3>
                    <p className="text-sm text-[#F8F9FA]/60">{product.type}</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#C8FF00]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C8FF00]">{product.status}</span>
              </div>
              {product.description ? <p className="mt-4 text-sm text-[#F8F9FA]/60">{product.description}</p> : null}
              <div className="mt-5 rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] p-3">
                <p className="text-xs uppercase tracking-[0.24em] text-[#C8FF00]/60">Price</p>
                <p className="mt-1 text-2xl font-semibold text-[#C8FF00]">${product.price.toFixed(2)}</p>
              </div>
              {product.track_stock ? (
                <div className="mt-3 flex items-center gap-2">
                  <Boxes className="h-4 w-4 text-[#F8F9FA]/40" />
                  {(product.stock_quantity ?? 0) > 0 ? (
                    <span className="text-sm text-[#F8F9FA]/60">{product.stock_quantity} in stock</span>
                  ) : (
                    <span className="rounded-full bg-red-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-red-400">Out of stock</span>
                  )}
                </div>
              ) : null}
              {Array.isArray((product as any).variants) && (product as any).variants.length > 0 ? (
                <p className="mt-3 text-xs text-[#F8F9FA]/40">{(product as any).variants.length} variant{(product as any).variants.length === 1 ? '' : 's'}</p>
              ) : null}
              <div className="mt-5 flex gap-2">
                <button
                  onClick={() => handleEditProduct(product)}
                  className="flex-1 rounded-full bg-[#C8FF00] px-3 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90"
                >
                  Edit
                </button>
                <button
                  onClick={() => setVariantsFor({ id: product.id, name: product.name })}
                  className="rounded-full border border-[#C8FF00]/20 p-2 text-[#C8FF00] transition hover:bg-[#C8FF00]/10"
                  title="Manage variants"
                >
                  <Layers className="h-4 w-4" />
                </button>
                <button onClick={() => deleteProduct(product.id)} className="rounded-full border border-red-500/30 bg-red-500/10 p-2 text-red-400 transition hover:bg-red-500/20"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>

        {products.length === 0 ? (
          <div className="rounded-[1.35rem] border border-[#C8FF00]/10 bg-[#11151E] p-12 text-center">
            <Package className="mx-auto mb-4 h-12 w-12 text-[#C8FF00]/30" />
            <p className="mb-4 text-[#F8F9FA]/60">No products yet</p>
            <button onClick={() => setShowCreateModal(true)} className="rounded-full bg-[#C8FF00] px-6 py-2 font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90">Add your first product</button>
          </div>
        ) : null}
      </SectionPanel>

      {variantsFor && (
        <VariantsPanel
          businessId={businessId}
          productId={variantsFor.id}
          productName={variantsFor.name}
          onClose={() => setVariantsFor(null)}
        />
      )}
    </div>
  )
}



