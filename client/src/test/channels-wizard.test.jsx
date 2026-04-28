import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ChannelsPage from '../pages/dashboard/ChannelsPage';

const connectWAMutate = vi.fn((payload, options) => {
  options?.onSuccess?.({ id: 'wa-int-1' });
});
const connectIGMutate = vi.fn((payload, options) => {
  options?.onSuccess?.({ id: 'ig-int-1' });
});
const connectSlackMutate = vi.fn();
const disconnectWAMutate = vi.fn();
const disconnectIGMutate = vi.fn();
const disconnectSlackMutate = vi.fn();
const testSlackMutate = vi.fn();
const testWAMutate = vi.fn();
const testIGMutate = vi.fn();

vi.mock('../components/dashboard/WidgetPreview', () => ({
  default: () => <div data-testid="widget-preview" />,
}));

vi.mock('../hooks/useApi', () => ({
  useWorkspace: () => ({ data: { id: 'ws-1', signup_source: 'direct' } }),
  useIntegrations: () => ({ data: [], isLoading: false }),
  useBots: () => ({
    data: [
      {
        id: 'bot-1',
        name: 'Sales Bot',
        api_key: 'bot-key-1',
      },
    ],
  }),
  useConnectWhatsApp: () => ({ mutate: connectWAMutate, isPending: false }),
  useDisconnectWhatsApp: () => ({ mutate: disconnectWAMutate }),
  useConnectInstagram: () => ({ mutate: connectIGMutate, isPending: false }),
  useDisconnectInstagram: () => ({ mutate: disconnectIGMutate }),
  useConnectSlack: () => ({ mutate: connectSlackMutate, isPending: false }),
  useDisconnectSlack: () => ({ mutate: disconnectSlackMutate }),
  useTestSlack: () => ({ mutate: testSlackMutate, isPending: false }),
  useTestWhatsApp: () => ({ mutate: testWAMutate, isPending: false }),
  useTestInstagram: () => ({ mutate: testIGMutate, isPending: false }),
}));

describe('Channels wizard flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('completes WhatsApp 4-step wizard and sends test message', () => {
    render(
      <MemoryRouter>
        <ChannelsPage />
      </MemoryRouter>
    );

    const connectButtons = screen.getAllByRole('button', { name: /^Connect$/i });
    fireEvent.click(connectButtons[0]);

    expect(screen.getByText(/Connect WhatsApp/i)).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'bot-1' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    fireEvent.change(screen.getByPlaceholderText(/102938475610293/i), {
      target: { value: '1234567890' },
    });
    fireEvent.change(screen.getByPlaceholderText(/EAA\.\.\./i), {
      target: { value: 'wa-token' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    fireEvent.click(screen.getByRole('button', { name: /Connect WhatsApp/i }));

    expect(connectWAMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        bot_id: 'bot-1',
        meta_phone_number_id: '1234567890',
        meta_access_token: 'wa-token',
      }),
      expect.any(Object)
    );

    expect(screen.getByText(/Credentials Validated!/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Recipient phone/i), {
      target: { value: '919111111111' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Send$/i }));

    expect(testWAMutate).toHaveBeenCalledWith(
      {
        recipient_phone: '919111111111',
        integration_id: 'wa-int-1',
      },
      expect.any(Object)
    );
  });

  it('completes Instagram 4-step wizard and sends test message', () => {
    render(
      <MemoryRouter>
        <ChannelsPage />
      </MemoryRouter>
    );

    const connectButtons = screen.getAllByRole('button', { name: /^Connect$/i });
    fireEvent.click(connectButtons[1]);

    expect(screen.getByText(/Connect Instagram/i)).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'bot-1' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    fireEvent.click(screen.getByRole('button', { name: /Setup steps/i }));
    expect(screen.getByText(/linked to a/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/17841400000000000/i), {
      target: { value: '17841411111111111' },
    });
    fireEvent.change(screen.getByPlaceholderText(/EAAG\.\.\./i), {
      target: { value: 'ig-token' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    fireEvent.click(screen.getByRole('button', { name: /Connect Instagram/i }));

    expect(connectIGMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        bot_id: 'bot-1',
        instagram_business_account_id: '17841411111111111',
        instagram_access_token: 'ig-token',
      }),
      expect.any(Object)
    );

    expect(screen.getByText(/Credentials Validated!/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Recipient Instagram ID/i), {
      target: { value: '123456789' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Send$/i }));

    expect(testIGMutate).toHaveBeenCalledWith({
      recipient_id: '123456789',
      integration_id: 'ig-int-1',
    });
  });
});
