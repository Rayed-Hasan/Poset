import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Layout from '../components/layout/Layout';

// Mock supabase client
vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(() => Promise.resolve({ data: { session: null }, error: null })),
    },
  },
}));

// Mock hooks and components
const mockAuthStore = {
  user: { email: 'test@example.com' },
  workspace: { name: 'Test Workspace' },
  workspaces: [{ id: '1', name: 'Test Workspace' }],
  logout: vi.fn(),
};

vi.mock('../store/authStore', () => ({
  useAuthStore: vi.fn((selector) => {
    if (typeof selector === 'function') {
      return selector(mockAuthStore);
    }
    return mockAuthStore;
  }),
}));

vi.mock('../hooks/useApi', () => ({
  useWorkspace: () => ({ data: { name: 'Test Workspace' }, isLoading: false }),
  useBots: () => ({ data: [], isLoading: false }),
  useConversations: () => ({ data: [], isLoading: false }),
  useLeads: () => ({ data: [], isLoading: false }),
  useCreateBot: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe('Layout Component', () => {
  beforeEach(() => {
    // Reset mock before each test
    vi.clearAllMocks();
  });

  it('renders sidebar and header', () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <Layout />
        </MemoryRouter>
      </QueryClientProvider>
    );
    
    // Check for common sidebar items
    expect(screen.getAllByText(/Overview/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Inbox/i)).toBeInTheDocument();
    
    // Check for workspace name in header or sidebar
    const wsNames = screen.getAllByText(/Test Workspace/i);
    expect(wsNames.length).toBeGreaterThan(0);
  });
});
