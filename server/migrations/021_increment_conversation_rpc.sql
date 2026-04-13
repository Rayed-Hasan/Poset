-- 021_increment_conversation_rpc.sql
CREATE OR REPLACE FUNCTION increment_conversation_count(p_workspace_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE workspaces
  SET
    conversation_count_this_month = conversation_count_this_month + 1,
    updated_at = now()
  WHERE id = p_workspace_id;
END;
$$;
