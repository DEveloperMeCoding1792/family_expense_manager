'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { AlertBanner, Badge, Button, Card, Input, Select } from '@/components/ui/primitives';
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
  const [error, setError] = useState<string | null>(null);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories', familyId, 'all'],
    enabled: Boolean(familyId),
    queryFn: () =>
      apiRequest<CategoryItem[]>(`/families/${familyId}/categories?includeInactive=true`),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) return;
    setError(null);
    try {
      await apiRequest(`/families/${familyId}/categories`, {
        method: 'POST',
        body: JSON.stringify({ name, type, color }),
      });
      setName('');
      await queryClient.invalidateQueries({ queryKey: ['categories', familyId] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create category');
    }
  };

  const handleDeleteOrDeactivate = async (id: string) => {
    try {
      await apiRequest(`/families/${familyId}/categories/${id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['categories', familyId] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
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

        {error && <AlertBanner tone="error" message={error} />}

        {isAdmin && familyId && (
          <Card className="space-y-3">
            <h2 className="text-sm font-bold">Add Custom Category</h2>
            <form onSubmit={(e) => void handleCreate(e)} className="grid gap-3 sm:grid-cols-4">
              <Input
                required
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
              <Button type="submit">Add Category</Button>
            </form>
          </Card>
        )}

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
                    <div key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: c.color }}
                        />
                        <span className={c.isActive ? 'font-medium' : 'text-muted line-through'}>
                          {c.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={c.isSystem ? 'neutral' : 'primary'}>
                          {c.isSystem ? 'System' : c.isActive ? 'Custom' : 'Inactive'}
                        </Badge>
                        {isAdmin && !c.isSystem && c.isActive && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteOrDeactivate(c.id)}
                            className="text-danger hover:opacity-80"
                            title="Delete or deactivate"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
