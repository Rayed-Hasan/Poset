import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import Layout from '../components/layout/Layout';

// Mock hooks and components
vi.mock('../store/authStore', () => ({
  useAuthStore: vi.fn((fn) => fn({
    user: { email: 'test@example.com' },
    workspace: { name: 'Test Workspace' },
    workspaces: [{ id: '1', name: 'Test Workspace' }],
    logout: vi.fn(),
  })),
}));

vi.mock('../hooks/useApi', () => ({
  useWorkspace: () => ({ data: { name: 'Test Workspace' }, isLoading: false }),
  useBots: () => ({ data: [], isLoading: false }),
}));

describe('Layout Component', () => {
  it('renders sidebar and header', () => {
    render(
      <MemoryRouter>
        <Layout />
      </MemoryRouter>
    );
    
    // Check for common sidebar items
    expect(screen.getByText(/Overview/i)).toBeInTheDocument();
    expect(screen.getByText(/Inbox/i)).toBeInTheDocument();
    
    // Check for workspace name in header or sidebar
    const wsNames = screen.getAllByText(/Test Workspace/i);
    expect(wsNames.length).toBeGreaterThan(0);
  });
});
