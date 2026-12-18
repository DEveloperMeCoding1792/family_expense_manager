import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Providers } from './providers';
import { TransactionForm } from './transaction-form';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
}));

vi.mock('@/lib/auth-context', async () => {
  const actual = await vi.importActual<typeof import('@/lib/auth-context')>('@/lib/auth-context');
  return {
    ...actual,
    useAuth: () => ({
      user: {
        id: 'user-1',
        fullName: 'Sahil Gupta',
        email: 'sahil@example.com',
        timezone: 'Asia/Kolkata',
        avatarUrl: null,
        emailVerified: true,
        isPlatformAdmin: false,
        hasGoogleLinked: true,
      },
      families: [],
      activeFamily: {
        id: 'fam-1',
        name: 'Gupta Family',
        description: null,
        defaultCurrency: 'INR',
        timezone: 'Asia/Kolkata',
        status: 'ACTIVE',
        defaultReminderTime: '21:00',
        defaultBudgetThresholds: [80, 100],
        myRole: 'ADMIN',
      },
      isLoading: false,
      setActiveFamilyId: vi.fn(),
      refreshProfileAndFamilies: vi.fn(),
      loginWithGoogle: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    }),
  };
});

describe('TransactionForm', () => {
  it('renders 3 transaction type tabs and 3 numbered sections', () => {
    render(
      <Providers>
        <TransactionForm />
      </Providers>,
    );

    expect(screen.getByText('Expense')).toBeInTheDocument();
    expect(screen.getByText('Income')).toBeInTheDocument();
    expect(screen.getByText('Transfer')).toBeInTheDocument();
    expect(screen.getByText('1. Amount & Details')).toBeInTheDocument();
    expect(screen.getByText('2. Who Was This Expense For?')).toBeInTheDocument();
    expect(screen.getByText('3. Payment Method, Privacy & Receipt')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Income'));
    expect(screen.queryByText('2. Who Was This Expense For?')).not.toBeInTheDocument();
  });
});
