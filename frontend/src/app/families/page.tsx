'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, History, Plus, Shield, Trash2, UserMinus, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardListSkeleton,
  Input,
  Select,
} from '@/components/ui/primitives';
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

interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  createdAt: string;
  actor: { fullName: string } | null;
}

export default function FamiliesPage() {
  const queryClient = useQueryClient();
  const { user, activeFamily, refreshProfileAndFamilies, setActiveFamilyId } = useAuth();
  const familyId = activeFamily?.id ?? '';
  const isAdmin = activeFamily?.myRole === 'ADMIN';

  const [newFamilyName, setNewFamilyName] = useState('');
  const [creatingFamily, setCreatingFamily] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<FamilyMemberRole>('MEMBER');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [createdInvite, setCreatedInvite] = useState<CreatedInvitation | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const { data: members = [], isLoading: membersLoading } = useQuery({
    queryKey: ['members', familyId],
    enabled: Boolean(familyId),
    queryFn: () => apiRequest<FamilyMember[]>(`/families/${familyId}/members`),
  });

  const { data: invitations = [], isLoading: invitesLoading } = useQuery({
    queryKey: ['invitations', familyId],
    enabled: Boolean(familyId && isAdmin),
    queryFn: () => apiRequest<InvitationItem[]>(`/families/${familyId}/invitations`),
  });

  const { data: auditLogs = [], isLoading: auditLoading } = useQuery({
    queryKey: ['audit-logs', familyId],
    enabled: Boolean(familyId && isAdmin),
    queryFn: () => apiRequest<AuditLogItem[]>(`/families/${familyId}/audit-logs?limit=25`),
  });

  const handleCreateFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingFamily(true);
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
    } finally {
      setCreatingFamily(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyId) return;
    setCreatingInvite(true);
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
      await queryClient.invalidateQueries({ queryKey: ['audit-logs', familyId] });
      if (res.emailDelivery && !res.emailDelivery.sent) {
        setMessage({
          tone: 'error',
          text: `Invite link created, but email failed: ${res.emailDelivery.error ?? 'Not configured'}`,
        });
      } else {
        setMessage({ tone: 'success', text: 'Invitation link & code generated!' });
      }
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Invite failed' });
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleRoleChange = async (memberId: string, role: FamilyMemberRole) => {
    setBusyId(memberId);
    setMessage(null);
    try {
      await apiRequest(`/families/${familyId}/members/${memberId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      await queryClient.invalidateQueries({ queryKey: ['members', familyId] });
      await queryClient.invalidateQueries({ queryKey: ['audit-logs', familyId] });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Role update failed' });
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveMember = async (memberId: string, memberName: string) => {
    if (!window.confirm(`Remove ${memberName} from ${activeFamily?.name}?`)) return;
    setBusyId(memberId);
    setMessage(null);
    try {
      await apiRequest(`/families/${familyId}/members/${memberId}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['members', familyId] });
      await queryClient.invalidateQueries({ queryKey: ['audit-logs', familyId] });
      setMessage({ tone: 'success', text: `${memberName} was removed from the family.` });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Remove failed' });
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (invitationId: string) => {
    setBusyId(invitationId);
    setMessage(null);
    try {
      await apiRequest(`/families/${familyId}/invitations/${invitationId}`, {
        method: 'DELETE',
      });
      await queryClient.invalidateQueries({ queryKey: ['invitations', familyId] });
      await queryClient.invalidateQueries({ queryKey: ['audit-logs', familyId] });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Revoke failed' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Family Group & Members</h1>
          <p className="text-sm text-muted">
            Manage family members, roles, secure expiring invitations, and audit history
          </p>
        </div>

        {message && <AlertBanner tone={message.tone} message={message.text} />}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-base font-bold">
              {activeFamily ? `Members (${members.length}) · ${activeFamily.name}` : 'No Active Family'}
            </h2>
            {!familyId ? (
              <p className="text-sm text-muted">
                Create a family group on the right to start inviting members.
              </p>
            ) : membersLoading ? (
              <CardListSkeleton count={3} />
            ) : (
              <div className="divide-y divide-border">
                {members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{m.user.fullName}</p>
                      <p className="truncate text-xs text-muted">{m.user.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin ? (
                        <>
                          <Select
                            className="w-28 py-1.5 text-xs"
                            disabled={busyId === m.id}
                            value={m.role}
                            onChange={(e) =>
                              void handleRoleChange(m.id, e.target.value as FamilyMemberRole)
                            }
                          >
                            <option value="ADMIN">ADMIN</option>
                            <option value="MEMBER">MEMBER</option>
                          </Select>
                          {m.userId !== user?.id && (
                            <Button
                              variant="ghost"
                              className="p-2 text-danger"
                              loading={busyId === m.id}
                              onClick={() => void handleRemoveMember(m.id, m.user.fullName)}
                              title="Remove member"
                            >
                              <UserMinus className="h-4 w-4" />
                            </Button>
                          )}
                        </>
                      ) : (
                        <Badge tone={m.role === 'ADMIN' ? 'primary' : 'neutral'}>{m.role}</Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" />
              <h2 className="text-base font-bold">
                {familyId ? 'Create Another Family Group' : 'Create Your Family Group'}
              </h2>
            </div>
            <form onSubmit={(e) => void handleCreateFamily(e)} className="flex gap-2">
              <Input
                required
                minLength={2}
                placeholder="e.g. Gupta Family"
                value={newFamilyName}
                onChange={(e) => setNewFamilyName(e.target.value)}
              />
              <Button type="submit" loading={creatingFamily} loadingText="Creating...">
                Create
              </Button>
            </form>

            {isAdmin && familyId && (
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
                      placeholder="Member email (optional for link/code)"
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
                  <Button type="submit" loading={creatingInvite} loadingText="Generating...">
                    Generate Invitation
                  </Button>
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
                        onClick={() => {
                          void navigator.clipboard.writeText(createdInvite.inviteUrl);
                          setCopied(true);
                          window.setTimeout(() => setCopied(false), 2000);
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {copied ? 'Copied' : 'Copy'}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>

        {isAdmin && familyId && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-3">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary" />
                <h2 className="text-base font-bold">Invitation History</h2>
              </div>
              {invitesLoading ? (
                <CardListSkeleton count={2} />
              ) : invitations.length === 0 ? (
                <p className="text-sm text-muted">No invitations created yet.</p>
              ) : (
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
                            loading={busyId === inv.id}
                            onClick={() => void handleRevoke(inv.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-primary" />
                <h2 className="text-base font-bold">Admin Audit History</h2>
              </div>
              {auditLoading ? (
                <CardListSkeleton count={2} />
              ) : auditLogs.length === 0 ? (
                <p className="text-sm text-muted">No audit events recorded yet.</p>
              ) : (
                <div className="max-h-72 divide-y divide-border overflow-y-auto text-xs">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="flex items-center justify-between gap-2 py-2">
                      <div>
                        <p className="font-semibold">{log.action}</p>
                        <p className="text-muted">
                          {log.actor?.fullName ?? 'System'} · {log.entityType}
                        </p>
                      </div>
                      <span className="shrink-0 text-muted">
                        {new Date(log.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
