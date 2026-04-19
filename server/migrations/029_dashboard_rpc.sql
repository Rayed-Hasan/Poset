-- Phase D: Performance: kill N+1 + add Redis caching

-- RPC: dashboard_stats
CREATE OR REPLACE FUNCTION dashboard_stats(p_workspace_id UUID, p_start_iso TIMESTAMPTZ)
RETURNS JSONB AS $$
DECLARE
    v_today_start TIMESTAMPTZ := date_trunc('day', NOW());
    v_result JSONB;
BEGIN
    WITH stats AS (
        SELECT
            COUNT(*) FILTER (WHERE started_at >= p_start_iso) as total_convos,
            COUNT(*) FILTER (WHERE started_at >= p_start_iso AND status = 'active') as open_convos,
            COUNT(*) FILTER (WHERE started_at >= p_start_iso AND status = 'resolved') as resolved_convos,
            COUNT(*) FILTER (WHERE started_at >= v_today_start) as today_convos,
            COUNT(*) FILTER (WHERE started_at >= v_today_start AND status = 'active') as today_open,
            COUNT(*) FILTER (WHERE started_at >= v_today_start AND status = 'resolved') as today_resolved,
            COUNT(*) FILTER (WHERE started_at >= p_start_iso AND channel = 'web_widget') as web_convos,
            COUNT(*) FILTER (WHERE started_at >= p_start_iso AND channel = 'whatsapp') as wa_convos,
            COUNT(*) FILTER (WHERE started_at >= p_start_iso AND channel = 'instagram') as ig_convos
        FROM conversations
        WHERE workspace_id = p_workspace_id
    ),
    lead_stats AS (
        SELECT
            COUNT(*) FILTER (WHERE created_at >= p_start_iso) as total_leads,
            COUNT(*) FILTER (WHERE created_at >= p_start_iso AND score >= 70) as hot_leads,
            COUNT(*) FILTER (WHERE created_at >= p_start_iso AND status = 'converted') as converted_leads
        FROM leads
        WHERE workspace_id = p_workspace_id
    ),
    automation_stats AS (
        SELECT
            COUNT(*) as total_runs,
            COUNT(*) FILTER (WHERE status = 'success') as success_runs
        FROM automation_logs
        WHERE workspace_id = p_workspace_id AND created_at >= p_start_iso
    )
    SELECT jsonb_build_object(
        'total_convos', s.total_convos,
        'open_convos', s.open_convos,
        'resolved_convos', s.resolved_convos,
        'today_convos', s.today_convos,
        'today_open', s.today_open,
        'today_resolved', s.today_resolved,
        'web_convos', s.web_convos,
        'wa_convos', s.wa_convos,
        'ig_convos', s.ig_convos,
        'total_leads', l.total_leads,
        'hot_leads', l.hot_leads,
        'converted_leads', l.converted_leads,
        'total_automation_runs', a.total_runs,
        'automation_success_runs', a.success_runs
    ) INTO v_result
    FROM stats s, lead_stats l, automation_stats a;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: dashboard_funnel
CREATE OR REPLACE FUNCTION dashboard_funnel(p_workspace_id UUID, p_start_iso TIMESTAMPTZ)
RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
BEGIN
    WITH stage_counts AS (
        SELECT 
            status as stage,
            COUNT(*) as count
        FROM leads
        WHERE workspace_id = p_workspace_id AND created_at >= p_start_iso
        GROUP BY status
    ),
    total_stats AS (
        SELECT SUM(count) as total_leads FROM stage_counts
    )
    SELECT jsonb_build_object(
        'stages', (SELECT jsonb_agg(jsonb_build_object('stage', stage, 'count', count)) FROM stage_counts),
        'total_leads', t.total_leads
    ) INTO v_result
    FROM total_stats t;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: dashboard_bot_performance
CREATE OR REPLACE FUNCTION dashboard_bot_performance(p_workspace_id UUID, p_start_iso TIMESTAMPTZ)
RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
BEGIN
    WITH bot_metrics AS (
        SELECT 
            b.id as bot_id,
            b.name as bot_name,
            b.is_active,
            COUNT(c.id) as total_conversations,
            COUNT(c.id) FILTER (WHERE c.status = 'resolved') as resolved_count,
            COUNT(c.id) FILTER (WHERE c.channel = 'web_widget') as web_convos,
            COUNT(c.id) FILTER (WHERE c.channel = 'whatsapp') as wa_convos,
            COUNT(c.id) FILTER (WHERE c.channel = 'instagram') as ig_convos,
            (SELECT COUNT(*) FROM leads l WHERE l.bot_id = b.id AND l.workspace_id = p_workspace_id) as leads_generated
        FROM bots b
        LEFT JOIN conversations c ON c.bot_id = b.id AND c.workspace_id = p_workspace_id
        WHERE b.workspace_id = p_workspace_id
        GROUP BY b.id, b.name, b.is_active
    )
    SELECT jsonb_agg(jsonb_build_object(
        'bot_id', bot_id,
        'bot_name', bot_name,
        'is_active', is_active,
        'total_conversations', total_conversations,
        'resolution_rate', CASE WHEN total_conversations > 0 THEN ROUND((resolved_count::float / total_conversations) * 100) ELSE 0 END,
        'channels', jsonb_build_object(
            'web_widget', web_convos,
            'whatsapp', wa_convos,
            'instagram', ig_convos
        ),
        'leads_generated', leads_generated
    )) INTO v_result
    FROM bot_metrics;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: lead_pipeline_stats
CREATE OR REPLACE FUNCTION lead_pipeline_stats(p_workspace_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
BEGIN
    WITH lead_counts AS (
        SELECT 
            status as stage,
            COUNT(*) as count
        FROM leads
        WHERE workspace_id = p_workspace_id
        GROUP BY status
    ),
    top_leads AS (
        SELECT 
            status as stage,
            jsonb_agg(jsonb_build_object(
                'id', id,
                'name', name,
                'email', email,
                'score', score,
                'created_at', created_at
            )) FILTER (WHERE row_num <= 3) as leads
        FROM (
            SELECT 
                *,
                row_number() OVER (PARTITION BY status ORDER BY score DESC) as row_num
            FROM leads
            WHERE workspace_id = p_workspace_id
        ) t
        GROUP BY status
    )
    SELECT jsonb_build_object(
        'pipeline', jsonb_agg(jsonb_build_object(
            'stage', stages.stage,
            'count', COALESCE(lc.count, 0),
            'top_leads', COALESCE(tl.leads, '[]'::jsonb)
        )),
        'total', SUM(COALESCE(lc.count, 0))
    ) INTO v_result
    FROM (SELECT unnest(ARRAY['new', 'contacted', 'qualified', 'proposal', 'converted', 'lost']) as stage) stages
    LEFT JOIN lead_counts lc ON lc.stage = stages.stage
    LEFT JOIN top_leads tl ON tl.stage = stages.stage;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
