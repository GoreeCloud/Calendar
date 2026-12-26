# MCP specification

The project requires stateless, caller-authorized MCP tools: calendar_list_events, calendar_search, calendar_find_availability, calendar_create_event, calendar_update_event, calendar_plan_tasks, calendar_detect_conflicts, calendar_list_bookings, calendar_preview_reschedule, calendar_sync_status. Separate read/write scopes, purpose-bound disclosure, typed arguments/results, untrusted event text never treated as instruction, explicit approval of sensitive/bulk/external changes, idempotent operations and audit receipts. No live MCP tool exists.
