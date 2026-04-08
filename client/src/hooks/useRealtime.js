import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';

/**
 * Reusable hook to listen for real-time changes in Supabase
 * and invalidate React Query queries to keep the UI in sync.
 */
export function useRealtime() {
  const queryClient = useQueryClient();
  const workspace = useAuthStore((s) => s.workspace);

  useEffect(() => {
    if (!workspace?.id) return;

    // 1. Listen for new messages in this workspace
    const messageSub = supabase
      .channel('public-messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `workspace_id=eq.${workspace.id}`,
        },
        () => {
          // New message received -> invalidate conversation queries
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
          queryClient.invalidateQueries({ queryKey: ['conversation-messages'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
        }
      )
      .subscribe();

    // 2. Listen for new leads
    const leadSub = supabase
      .channel('public-leads')
      .on(
        'postgres_changes',
        {
          event: '*', // Listen for inserts/updates
          schema: 'public',
          table: 'leads',
          filter: `workspace_id=eq.${workspace.id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['leads'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
        }
      )
      .subscribe();

    // 3. Listen for conversation updates (status changes, sales stage moves)
    const convoSub = supabase
      .channel('public-conversations')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversations',
          filter: `workspace_id=eq.${workspace.id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
        }
      )
      .subscribe();

    return () => {
      messageSub.unsubscribe();
      leadSub.unsubscribe();
      convoSub.unsubscribe();
    };
  }, [workspace?.id, queryClient]);
}
