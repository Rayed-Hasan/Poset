// =============================================================================
// Supabase Realtime Inbox Hook
// client/src/hooks/useRealtimeInbox.js
//
// Subscribes to the `messages` table for the current workspace.
// When new messages arrive, invalidates the conversations query cache
// so the Inbox updates instantly (< 500ms).
// =============================================================================

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";

/**
 * @param {string} workspaceId - Current workspace ID for filtering
 */
export function useRealtimeInbox(workspaceId) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!workspaceId) return;

    const channel = supabase
      .channel(`inbox-${workspaceId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          console.log("[Realtime] New message:", payload.new?.id);

          // Invalidate conversation list and messages
          queryClient.invalidateQueries({ queryKey: ["conversations"] });
          queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });

          // If we know the conversation ID, invalidate its messages too
          if (payload.new?.conversation_id) {
            queryClient.invalidateQueries({
              queryKey: [
                "conversation-messages",
                payload.new.conversation_id,
              ],
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [workspaceId, queryClient]);
}
