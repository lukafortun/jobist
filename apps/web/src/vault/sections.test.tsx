import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithI18n } from '../test-utils';
import { sectionFromPath, sectionPath, useVaultSection } from './sections';
import { Sidebar } from './Sidebar';

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('sectionFromPath', () => {
  it('reads the section of an address', () => {
    expect(sectionFromPath('/app/applications')).toBe('applications');
    expect(sectionFromPath('/app/saved')).toBe('saved');
    expect(sectionFromPath('/app/stats/')).toBe('stats');
    expect(sectionFromPath('/app')).toBeNull();
    expect(sectionFromPath('/app/nope')).toBeNull();
    expect(sectionPath('settings')).toBe('/app/settings');
  });
});

function Probe() {
  const [section, navigate] = useVaultSection();
  return (
    <>
      <p data-testid="section">{section}</p>
      <button
        type="button"
        onClick={() => {
          navigate('stats');
        }}
      >
        stats
      </button>
    </>
  );
}

describe('useVaultSection', () => {
  it('follows the address, and Back goes to the previous section', () => {
    window.history.replaceState(null, '', '/app/saved');
    render(<Probe />);
    expect(screen.getByTestId('section')).toHaveTextContent('saved');

    fireEvent.click(screen.getByRole('button', { name: 'stats' }));
    expect(window.location.pathname).toBe('/app/stats');
    expect(screen.getByTestId('section')).toHaveTextContent('stats');

    act(() => {
      window.history.replaceState(null, '', '/app/saved');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(screen.getByTestId('section')).toHaveTextContent('saved');
  });

  it('shows the default section at /app, and puts its address in the bar', () => {
    window.history.replaceState(null, '', '/app');
    render(<Probe />);
    expect(screen.getByTestId('section')).toHaveTextContent('applications');
    expect(window.location.pathname).toBe('/app/applications');
  });
});

describe('Sidebar', () => {
  const renderSidebar = (onNavigate = vi.fn()) =>
    renderWithI18n(
      <Sidebar section="saved" onNavigate={onNavigate} email="a@example.com" onLock={vi.fn()} onLogOut={vi.fn()} />,
    );

  it('links each section to its address and marks the current one', () => {
    renderSidebar();
    expect(screen.getByRole('link', { name: 'Applications' })).toHaveAttribute('href', '/app/applications');
    expect(screen.getByRole('link', { name: 'Saved postings' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Statistics' })).not.toHaveAttribute('aria-current');
  });

  it('navigates in place on a plain click, and lets the browser handle a ctrl-click (new tab)', () => {
    const onNavigate = vi.fn();
    renderSidebar(onNavigate);
    fireEvent.click(screen.getByRole('link', { name: 'Statistics' }));
    expect(onNavigate).toHaveBeenCalledWith('stats');

    onNavigate.mockClear();
    fireEvent.click(screen.getByRole('link', { name: 'Settings' }), { ctrlKey: true });
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
