'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Plus, Shield, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { AlertBanner, Badge, Button, Card, Input, Select } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import type { FamilyMember, FamilyMemberRole } from '@/types/api';

interface InvitationItem {
  id: string;
  email: string | null;
  role: FamilyMemberRole;
  inviteCode: string;
  status: string;
  expiresAt: string;
}

interface CreatedInvitation {
  id: string;
  inviteCode: string;
  inviteUrl: string;
  emailDelivery: { sent: boolean; error?: string } | null;
}

export default function FamiliesPage() {
  const queryClient = useQueryClient();
  const { activeFamily, refreshProfileAndFamilies, setActiveFamilyId } = useAuth();
  const familyId = activeFamily?.id ?? '';
  const isAdmin = activeFamily?.myRole === 'ADMIN';

  const [newFamilyName, setNewFamilyName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<FamilyMemberRole>('MEMBER');
  const [createdInvite, setCreatedInvite] = useState<CreatedInvitation | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const { data: members = [] } = useQuery({
    queryKey: ['members', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<FamilyMember[]>(`/families/${familyId}/members`),
  });

  const { data: invitations = [] } = useQuery({
    queryKey: ['invitations', familyId],
    enabled: Boolean(familyId && isAdmin),
    queryFn: () => apiRequest<InvitationItem[]>(`/families/${familyId}/invitations`),
  });

  const handleCreateFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      const created = await apiRequest<{ id: string }>('/families', {
        method: 'POST',
        body: JSON.stringify({ name: newFamilyName }),
      });
      setNewFamilyName('');
      await refreshProfileAndFamilies();
      setActiveFamilyId(created.id);
      setMessage({ tone: 'success', text: 'Family group created!' });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) return;
    setMessage(null);
    try {
      const res = await apiRequest<CreatedInvitation>(`/families/${familyId}/invitations`, {
        method: 'POST',
        body: JSON.stringify({
          email: inviteEmail.trim() || undefined,
          role: inviteRole,
        }),
      });
      setCreatedInvite(res);
      setInviteEmail('');
      await queryClient.invalidateQueries({ queryKey: ['invitations', familyId] });
      if (res.emailDelivery && !res.emailDelivery.sent) {
        setMessage({
          tone: 'error',
          text: `Invite link created, but email failed: ${res.emailDelivery.error ?? 'Not configured'}`,
        });
      } else {
        setMessage({ tone: 'success', text: 'Invitation created!' });
      }
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Invite failed' });
    }
  };

  const handleRoleChange = async (memberId: string, role: FamilyMemberRole) => {
    try {
      await apiRequest(`/families/${familyId}/members/${memberId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      await queryClient.invalidateQueries({ queryKey: ['members', familyId] });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Role update failed' });
    }
  };

  const handleRevoke = async (invitationId: string) => {
    try {
      await apiRequest(`/families/${familyId}/invitations/${invitationId}`, {
        method: 'DELETE',
      });
      await queryClient.invalidateQueries({ queryKey: ['invitations', familyId] });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Revoke failed' });
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Family Group & Members</h1>
            <p className="text-sm text-muted">
              Manage family members, roles, and secure expiring invitations
            </p>
          </div>
        </div>

        {message && <AlertBanner tone={message.tone} message={message.text} />}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-base font-bold">
              Members ({members.length}) {activeFamily ? `· ${activeFamily.name}` : ''}
            </h2>
            <div className="divide-y divide-border">
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{m.user.fullName}</p>
                    <p className="truncate text-xs text-muted">{m.user.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isAdmin ? (
                      <Select
                        className="w-28 py-1.5 text-xs"
                        value={m.role}
                        onChange={(e) =>
                          void handleRoleChange(m.id, e.target.value as FamilyMemberRole)
                        }
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="MEMBER">MEMBER</option>
                      </Select>
                    ) : (
                      <Badge tone={m.role === 'ADMIN' ? 'primary' : 'neutral'}>{m.role}</Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" />
              <h2 className="text-base font-bold">Create Another Family Group</h2>
            </div>
            <form onSubmit={(e) => void handleCreateFamily(e)} className="flex gap-2">
              <Input
                required
                minLength={2}
                placeholder="Family name..."
                value={newFamilyName}
                onChange={(e) => setNewFamilyName(e.target.value)}
              />
              <Button type="submit">Create</Button>
            </form>

            {isAdmin && (
              <div className="border-t border-border pt-4 space-y-3">
                <div className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-bold">Invite a Family Member</h3>
                </div>
                <form onSubmit={(e) => void handleCreateInvite(e)} className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      type="email"
                      className="sm:col-span-2"
                      placeholder="Member email (optional for link-only)"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                    />
                    <Select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as FamilyMemberRole)}
                    >
                      <option value="MEMBER">Member</option>
                      <option value="ADMIN">Admin</option>
                    </Select>
                  </div>
                  <Button type="submit">Generate Invitation</Button>
                </form>

                {createdInvite && (
                  <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3 text-xs">
                    <p className="font-semibold">
                      Invite Code: <code>{createdInvite.inviteCode}</code>
                    </p>
                    <div className="flex items-center gap-2">
                      <Input readOnly value={createdInvite.inviteUrl} className="text-xs py-1.5" />
                      <Button
                        type="button"
                        variant="outline"
                        className="px-3 py-1.5"
                        onClick={() => void navigator.clipboard.writeText(createdInvite.inviteUrl)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>

        {isAdmin && invitations.length > 0 && (
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              <h2 className="text-base font-bold">Invitation History</h2>
            </div>
            <div className="divide-y divide-border">
              {invitations.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div>
                    <p className="font-medium">
                      {inv.email ?? 'Open Link/Code'} · <code>{inv.inviteCode}</code>
                    </p>
                    <p className="text-xs text-muted">
                      Role: {inv.role} · Expires: {new Date(inv.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={inv.status === 'PENDING' ? 'primary' : 'neutral'}>
                      {inv.status}
                    </Badge>
                    {inv.status === 'PENDING' && (
                      <Button
                        variant="ghost"
                        className="p-1.5 text-danger"
                        onClick={() => void handleRevoke(inv.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
