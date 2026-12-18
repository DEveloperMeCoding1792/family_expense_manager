'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Edit2, Tag, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardListSkeleton,
  EmptyState,
  Input,
  Select,
} from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import type { CategoryItem, CategoryType } from '@/types/api';

export default function CategoriesPage() {
  const queryClient = useQueryClient();
  const { activeFamily } = useAuth();
  const familyId = activeFamily?.id ?? '';
  const isAdmin = activeFamily?.myRole === 'ADMIN';

  const [name, setName] = useState('');
  const [type, setType] = useState<CategoryType>('EXPENSE');
  const [color, setColor] = useState('#1e3a8a');
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#1e3a8a');
  const [status, setStatus] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['categories', familyId, 'all'],
    enabled: Boolean(familyId),
    queryFn: () =>
      apiRequest<CategoryItem[]>(`/families/${familyId}/categories?includeInactive=true`),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) return;
    setCreating(true);
    setStatus(null);
    try {
      await apiRequest(`/families/${familyId}/categories`, {
        method: 'POST',
        body: JSON.stringify({ name, type, color }),
      });
      setName('');
      await queryClient.invalidateQueries({ queryKey: ['categories', familyId] });
      setStatus({ tone: 'success', msg: 'Custom category created!' });
    } catch (err) {
      setStatus({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Failed to create category',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEdit = async (id: string) => {
    setBusyId(id);
    setStatus(null);
    try {
      await apiRequest(`/families/${familyId}/categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: editName, color: editColor }),
      });
      setEditingId(null);
      await queryClient.invalidateQueries({ queryKey: ['categories', familyId] });
      setStatus({ tone: 'success', msg: 'Category updated!' });
    } catch (err) {
      setStatus({ tone: 'error', msg: err instanceof Error ? err.message : 'Update failed' });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (cat: CategoryItem) => {
    setBusyId(cat.id);
    setStatus(null);
    try {
      await apiRequest(`/families/${familyId}/categories/${cat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !cat.isActive }),
      });
      await queryClient.invalidateQueries({ queryKey: ['categories', familyId] });
    } catch (err) {
      setStatus({ tone: 'error', msg: err instanceof Error ? err.message : 'Action failed' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteOrDeactivate = async (id: string) => {
    setBusyId(id);
    setStatus(null);
    try {
      const res = await apiRequest<{ deleted: boolean; deactivated: boolean }>(
        `/families/${familyId}/categories/${id}`,
        { method: 'DELETE' },
      );
      await queryClient.invalidateQueries({ queryKey: ['categories', familyId] });
      setStatus({
        tone: 'success',
        msg: res.deactivated
          ? 'Category has past transactions, so it was safely deactivated.'
          : 'Custom category deleted.',
      });
    } catch (err) {
      setStatus({ tone: 'error', msg: err instanceof Error ? err.message : 'Action failed' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Categories</h1>
          <p className="text-sm text-muted">
            Default system categories plus custom family categories
          </p>
        </div>

        {status && <AlertBanner tone={status.tone} message={status.msg} />}

        {!familyId ? (
          <EmptyState
            icon={<Tag className="h-6 w-6" />}
            title="No active family selected"
            description="Create or join a family group from the dashboard first."
            action={
              <Link
                href="/dashboard"
                className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                Go to Dashboard
              </Link>
            }
          />
        ) : (
          <>
            {isAdmin && (
              <Card className="space-y-3">
                <h2 className="text-sm font-bold">Add Custom Category</h2>
                <form onSubmit={(e) => void handleCreate(e)} className="grid gap-3 sm:grid-cols-4">
                  <Input
                    required
                    minLength={2}
                    placeholder="Category name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <Select value={type} onChange={(e) => setType(e.target.value as CategoryType)}>
                    <option value="EXPENSE">Expense</option>
                    <option value="INCOME">Income</option>
                  </Select>
                  <Input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-10 p-1"
                  />
                  <Button type="submit" loading={creating} loadingText="Adding...">
                    Add Category
                  </Button>
                </form>
              </Card>
            )}

            {isLoading ? (
              <CardListSkeleton count={4} />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {(['EXPENSE', 'INCOME'] as CategoryType[]).map((catType) => (
                  <Card key={catType} className="space-y-3">
                    <h2 className="text-base font-bold">
                      {catType === 'EXPENSE' ? 'Expense Categories' : 'Income Categories'}
                    </h2>
                    <div className="divide-y divide-border">
                      {categories
                        .filter((c) => c.type === catType)
                        .map((c) => (
                          <div key={c.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                            {editingId === c.id ? (
                              <div className="flex flex-1 items-center gap-2">
                                <Input
                                  type="color"
                                  value={editColor}
                                  onChange={(e) => setEditColor(e.target.value)}
                                  className="h-8 w-12 p-0.5"
                                />
                                <Input
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="py-1.5 text-xs"
                                />
                                <Button
                                  variant="primary"
                                  className="p-1.5"
                                  loading={busyId === c.id}
                                  onClick={() => void handleSaveEdit(c.id)}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  className="p-1.5"
                                  onClick={() => setEditingId(null)}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className="h-3 w-3 shrink-0 rounded-full"
                                    style={{ backgroundColor: c.color }}
                                  />
                                  <span
                                    className={
                                      c.isActive
                                        ? 'truncate font-medium'
                                        : 'truncate text-muted line-through'
                                    }
                                  >
                                    {c.name}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <Badge tone={c.isSystem ? 'neutral' : c.isActive ? 'primary' : 'warning'}>
                                    {c.isSystem ? 'System' : c.isActive ? 'Custom' : 'Inactive'}
                                  </Badge>
                                  {isAdmin && !c.isSystem && (
                                    <>
                                      <Button
                                        variant="ghost"
                                        className="p-1.5"
                                        onClick={() => {
                                          setEditingId(c.id);
                                          setEditName(c.name);
                                          setEditColor(c.color);
                                        }}
                                        title="Edit"
                                      >
                                        <Edit2 className="h-3.5 w-3.5" />
                                      </Button>
                                      {!c.isActive ? (
                                        <Button
                                          variant="outline"
                                          className="px-2 py-1 text-[11px]"
                                          loading={busyId === c.id}
                                          onClick={() => void handleToggleActive(c)}
                                        >
                                          Reactivate
                                        </Button>
                                      ) : (
                                        <Button
                                          variant="ghost"
                                          className="p-1.5 text-danger"
                                          loading={busyId === c.id}
                                          onClick={() => void handleDeleteOrDeactivate(c.id)}
                                          title="Delete or deactivate"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
