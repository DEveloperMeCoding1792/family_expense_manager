import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GuidedTour, TOUR_STEPS } from './guided-tour';

describe('GuidedTour', () => {
  it('navigates across tour steps and closes cleanly', () => {
    const onClose = vi.fn();
    render(<GuidedTour open={true} onClose={onClose} />);

    expect(screen.getByText(TOUR_STEPS[0].title)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(screen.getByText(TOUR_STEPS[1].title)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Back/i }));
    expect(screen.getByText(TOUR_STEPS[0].title)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Skip Tour/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
