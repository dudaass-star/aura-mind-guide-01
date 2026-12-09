export interface SessionDelivery { id: string; user_id: string; notification_type: string; selected_channel: string; status: string; created_at: string; metadata: { error?: string } | null }
export function summarizeSessionNotifications(rows: SessionDelivery[], demoIds: Set<string>, names: Map<string, string>) {
  const real = rows.filter(row => !demoIds.has(row.user_id));
  const failed = real.filter(row => row.status === 'failed');
  const groups = new Map<string, { type: string; channel: string; reason: string; count: number }>();
  for (const row of failed) {
    const reason = row.metadata?.error || 'Motivo não registrado';
    const key = JSON.stringify([row.notification_type, row.selected_channel, reason]);
    const group = groups.get(key) || { type: row.notification_type, channel: row.selected_channel, reason, count: 0 };
    group.count++; groups.set(key, group);
  }
  return { failed: failed.length, sent: real.filter(row => row.status === 'sent').length,
    groups: [...groups.values()].map(group => ({ ...group, sent: real.filter(row => row.status === 'sent' && row.notification_type === group.type && row.selected_channel === group.channel).length })).sort((a,b) => b.count-a.count),
    recent: failed.sort((a,b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id)).slice(0,20).map(row => ({ id: row.id, date: row.created_at, type: row.notification_type, channel: row.selected_channel, reason: row.metadata?.error || 'Motivo não registrado', person: names.get(row.user_id) || 'Pessoa não identificada' })) };
}
