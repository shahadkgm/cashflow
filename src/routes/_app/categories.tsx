import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Edit2, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/client/components/ui/Badge'
import { Button } from '@/client/components/ui/Button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/client/components/ui/Card'
import { ConfirmDialog } from '@/client/components/ui/ConfirmDialog'
import { InputField, SelectField } from '@/client/components/ui/FormControls'
import { Modal } from '@/client/components/ui/Modal'
import {
  ErrorState,
  PageLoadingSkeleton,
} from '@/client/components/ui/States'
import {
  categoriesListQueryOptions,
  useCategoryMutations,
} from '@/client/queries/financeQueries'
import { CATEGORY_SCOPES, type CategoryScope } from '@/shared/constants/finance'
import type { CategoryDTO } from '@/shared/types/finance'

export const Route = createFileRoute('/_app/categories')({
  component: CategoriesPage,
})

const PRESET_COLORS = [
  '#5537EE',
  '#10B981',
  '#F97316',
  '#0EA5E9',
  '#EF4444',
  '#EC4899',
  '#8B5CF6',
  '#EAB308',
  '#14B8A6',
  '#64748B',
]

function CategoriesPage() {
  const [scopeFilter, setScopeFilter] = useState<'all' | CategoryScope>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<CategoryDTO | null>(null)
  const [deletingCat, setDeletingCat] = useState<CategoryDTO | null>(null)

  const [name, setName] = useState('')
  const [scope, setScope] = useState<CategoryScope>('expense')
  const [color, setColor] = useState('#5537EE')
  const [error, setError] = useState<string | null>(null)

  const categoriesQuery = useQuery(categoriesListQueryOptions())
  const { createCategory, updateCategory, deleteCategory } =
    useCategoryMutations()

  if (categoriesQuery.isLoading) return <PageLoadingSkeleton />
  if (categoriesQuery.isError || !categoriesQuery.data) {
    return (
      <ErrorState
        message={categoriesQuery.error?.message}
        onRetry={() => categoriesQuery.refetch()}
      />
    )
  }

  const allCategories = categoriesQuery.data
  const visible =
    scopeFilter === 'all'
      ? allCategories
      : allCategories.filter((c) => c.scope === scopeFilter)

  const openCreateModal = () => {
    setEditingCat(null)
    setName('')
    setScope(scopeFilter === 'all' ? 'expense' : scopeFilter)
    setColor('#5537EE')
    setError(null)
    setModalOpen(true)
  }

  const openEditModal = (cat: CategoryDTO) => {
    setEditingCat(cat)
    setName(cat.name)
    setScope(cat.scope)
    setColor(cat.color)
    setError(null)
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError('Category name is required')
      return
    }
    try {
      if (editingCat) {
        await updateCategory.mutateAsync({
          id: editingCat.id,
          name: name.trim(),
          scope,
          color,
        })
        toast.success('Category updated')
      } else {
        await createCategory.mutateAsync({
          name: name.trim(),
          scope,
          color,
        })
        toast.success('Custom category created')
      }
      setModalOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save category')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Categories
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Customize categories for Income, Expenses, and CashBook
          </p>
        </div>
        <Button
          size="sm"
          leftIcon={<Plus className="h-3.5 w-3.5" />}
          onClick={openCreateModal}
        >
          Add Custom Category
        </Button>
      </div>

      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        {(['all', ...CATEGORY_SCOPES] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setScopeFilter(s)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition cursor-pointer ${
              scopeFilter === s
                ? 'bg-[#5537EE] text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((cat) => (
          <Card key={cat.id} className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="h-4 w-4 shrink-0 rounded-full ring-2 ring-slate-100 dark:ring-slate-800"
                style={{ backgroundColor: cat.color }}
              />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {cat.name}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <Badge
                    tone={
                      cat.scope === 'income'
                        ? 'green'
                        : cat.scope === 'expense'
                          ? 'red'
                          : 'blue'
                    }
                  >
                    {cat.scope}
                  </Badge>
                  {cat.isDefault && <Badge tone="neutral">Default</Badge>}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => openEditModal(cat)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <Edit2 className="h-3.5 w-3.5" />
              </button>
              {!(cat.isDefault && cat.name === 'Other') && (
                <button
                  type="button"
                  onClick={() => setDeletingCat(cat)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCat ? 'Edit Category' : 'Add Custom Category'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
          <InputField
            id="cat-name"
            label="Category Name"
            required
            placeholder="e.g. Groceries, Consulting, Fuel"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <SelectField
            id="cat-scope"
            label="Module Scope"
            value={scope}
            onChange={(e) => setScope(e.target.value as CategoryScope)}
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
            <option value="cashbook">CashBook</option>
          </SelectField>
          <div>
            <div className="mb-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              Badge Color
            </div>
            <div className="flex flex-wrap gap-2">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full transition cursor-pointer ${
                    color === c ? 'ring-2 ring-[#5537EE] ring-offset-2' : ''
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              loading={createCategory.isPending || updateCategory.isPending}
            >
              {editingCat ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingCat)}
        onClose={() => setDeletingCat(null)}
        onConfirm={async () => {
          if (!deletingCat) return
          try {
            await deleteCategory.mutateAsync({ id: deletingCat.id })
            toast.success('Category deleted')
            setDeletingCat(null)
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Unable to delete')
          }
        }}
        loading={deleteCategory.isPending}
        title="Delete Category"
        message={`Delete "${deletingCat?.name}"? Existing entries keep their category label intact.`}
      />
    </div>
  )
}
