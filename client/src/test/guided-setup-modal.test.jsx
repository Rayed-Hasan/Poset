import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import GuidedSetupModal from '../components/dashboard/GuidedSetupModal';

describe('GuidedSetupModal', () => {
  it('moves through setup steps and closes on final action', () => {
    const onClose = vi.fn();

    render(<GuidedSetupModal isOpen onClose={onClose} />);

    expect(screen.getByText(/The Vision/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));
    expect(screen.getByText(/AI Training/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));
    expect(screen.getByText(/Omnichannel Connection/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));
    expect(screen.getByText(/Quality Control/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Get Started/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('resets to first step when reopened', () => {
    const onClose = vi.fn();
    const { rerender } = render(<GuidedSetupModal isOpen onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));
    expect(screen.getByText(/AI Training/i)).toBeInTheDocument();

    rerender(<GuidedSetupModal isOpen={false} onClose={onClose} />);
    rerender(<GuidedSetupModal isOpen onClose={onClose} />);

    expect(screen.getByText(/The Vision/i)).toBeInTheDocument();
  });
});
