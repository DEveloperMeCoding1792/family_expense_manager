import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Providers } from '@/components/providers';
import HomePage from './page';

describe('HomePage', () => {
  it('renders product title and core capability cards', () => {
    render(
      <Providers>
        <HomePage />
      </Providers>,
    );

    expect(screen.getByText('Family Expense Manager')).toBeInTheDocument();
    expect(screen.getByText('Multi-Member Family Ledger')).toBeInTheDocument();
    expect(screen.getByText('Backend-Enforced Privacy')).toBeInTheDocument();
    expect(screen.getByText('Two-Sided Monthly Reports')).toBeInTheDocument();
    expect(screen.getByText('Push & Email Reminders')).toBeInTheDocument();
  });
});
