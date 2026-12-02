import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { PageLoadError } from './PageLoadError';

// TanStack keeps `error` set while a refetch runs, so without `retrying` a click looked like nothing happened.
describe('PageLoadError retry feedback', () => {
  it('runs onRetry from an idle Retry button', () => {
    const onRetry = vi.fn();
    render(<PageLoadError inline title="Couldn't load." onRetry={onRetry} />);
    const button = screen.getByRole('button', { name: 'Retry' });
    expect(button).not.toBeDisabled();
    fireEvent.click(button);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it.each([true, false])('disables the button and spins the icon while retrying (inline=%s)', (inline) => {
    const onRetry = vi.fn();
    render(<PageLoadError inline={inline} title="Couldn't load." onRetry={onRetry} retrying />);
    const button = screen.getByRole('button', { name: 'Retrying...' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button.querySelector('svg')).toHaveClass('animate-spin');
    fireEvent.click(button);
    expect(onRetry).not.toHaveBeenCalled();
  });
});
