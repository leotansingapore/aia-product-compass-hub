import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useSimplifiedAuth } from '@/hooks/useSimplifiedAuth';
import { toast } from 'sonner';
import { getDisplayName } from '@/utils/userUtils';

export interface Playbook {
  id: string;
  title: string;
  description: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  is_public: boolean;
  share_token: string | null;
  allow_public_edit: boolean;
  items?: PlaybookItem[];
  creator_name?: string;
  item_count?: number;
}

export interface PlaybookItem {
  id: string;
  playbook_id: string;
  script_id: string | null;
  objection_id: string | null;
  item_type: 'script' | 'objection' | 'section';
  sort_order: number;
  created_at: string;
  custom_content?: { version_index?: number; label?: string } | null;
}

export function usePlaybooks() {
  const { user } = useSimplifiedAuth();
  const queryClient = useQueryClient();

  const { data: playbooks = [], isLoading, error, refetch } = useQuery({
    queryKey: ['playbooks'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('script_playbooks')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw error;

      // Fetch creator names
      const creatorIds = [...new Set((data || []).map(p => p.created_by))];
      let creatorMap: Record<string, string> = {};
      if (creatorIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, display_name, first_name, last_name')
          .in('user_id', creatorIds);
        if (profiles) {
          profiles.forEach(p => {
            creatorMap[p.user_id] = getDisplayName({ email: '', profile: p }) || 'Unknown';
          });
        }
      }

      // Fetch item counts per playbook
      const playbookIds = (data || []).map(p => p.id);
      let itemCountMap: Record<string, number> = {};
      if (playbookIds.length > 0) {
        const { data: itemCounts } = await supabase
          .from('script_playbook_items')
          .select('playbook_id')
          .in('playbook_id', playbookIds);
        if (itemCounts) {
          itemCounts.forEach(ic => {
            itemCountMap[ic.playbook_id] = (itemCountMap[ic.playbook_id] || 0) + 1;
          });
        }
      }

      return (data || []).map(p => ({
        ...p,
        creator_name: creatorMap[p.created_by] || 'Unknown',
        item_count: itemCountMap[p.id] || 0,
      })) as Playbook[];
    },
  });

  const myPlaybooks = playbooks.filter(p => p.created_by === user?.id);

  const createPlaybook = useMutation({
    mutationFn: async ({ title, description }: { title: string; description?: string }) => {
      if (!user) throw new Error('Not authenticated');
      const { data, error } = await supabase
        .from('script_playbooks')
        .insert({ title, description: description || null, created_by: user.id })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playbooks'] });
      toast.success('Playbook created');
    },
    onError: () => toast.error('Failed to create playbook'),
  });

  const updatePlaybook = useMutation({
    mutationFn: async ({ id, title, description }: { id: string; title: string; description?: string }) => {
      // `.select('id')` on update/delete: RLS can filter the write to zero rows
      // with error === null, so an empty result is a failure.
      const { data: updated, error } = await supabase
        .from('script_playbooks')
        .update({ title, description: description || null })
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (!updated?.length) throw new Error('Playbook was not updated');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playbooks'] });
      toast.success('Playbook updated');
    },
    onError: () => toast.error('Failed to update playbook'),
  });

  const deletePlaybook = useMutation({
    mutationFn: async (id: string) => {
      const { data: deleted, error } = await supabase
        .from('script_playbooks')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (!deleted?.length) throw new Error('Playbook was not deleted');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playbooks'] });
      toast.success('Playbook deleted');
    },
    onError: () => toast.error('Failed to delete playbook'),
  });

  const togglePublic = useMutation({
    mutationFn: async ({ id, isPublic }: { id: string; isPublic: boolean }) => {
      const updates: any = { is_public: isPublic };
      if (isPublic) {
        // Generate a share token if making public
        const playbook = playbooks.find(p => p.id === id);
        if (!playbook?.share_token) {
          updates.share_token = crypto.randomUUID().replace(/-/g, '').substring(0, 16);
        }
      }
      const { data, error } = await supabase
        .from('script_playbooks')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['playbooks'] });
      if (data.is_public) {
        toast.success('Playbook is now public');
      } else {
        toast.success('Playbook is now private');
      }
    },
    onError: () => toast.error('Failed to update sharing'),
  });

  return { playbooks, myPlaybooks, isLoading, error, refetch, createPlaybook, updatePlaybook, deletePlaybook, togglePublic, userId: user?.id };
}

export function usePlaybookItems(playbookId: string | null) {
  const queryClient = useQueryClient();

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['playbook-items', playbookId],
    queryFn: async () => {
      if (!playbookId) return [];
      const { data, error } = await supabase
        .from('script_playbook_items')
        .select('*')
        .eq('playbook_id', playbookId)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data as PlaybookItem[];
    },
    enabled: !!playbookId,
  });

  const addItem = useMutation({
    mutationFn: async ({ scriptId, objectionId, itemType = 'script', versionIndex }: { scriptId?: string; objectionId?: string; itemType?: 'script' | 'objection' | 'section'; versionIndex?: number }) => {
      if (!playbookId) throw new Error('No playbook selected');
      const maxOrder = items.length > 0 ? Math.max(...items.map(i => i.sort_order)) + 1 : 0;
      const customContent = versionIndex !== undefined ? { version_index: versionIndex } : null;
      const { error } = await supabase
        .from('script_playbook_items')
        .insert({
          playbook_id: playbookId,
          script_id: itemType === 'script' ? scriptId! : null,
          objection_id: itemType === 'objection' ? objectionId! : null,
          item_type: itemType,
          sort_order: maxOrder,
          custom_content: customContent,
        } as any);
      if (error) {
        if (error.code === '23505') throw new Error('Item already in playbook');
        console.error(error);
        throw new Error("Couldn't add it to the playbook. Check your connection and try again.");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playbook-items', playbookId] });
      queryClient.invalidateQueries({ queryKey: ['playbooks'] }); // item_count on list cards
      toast.success('Added to playbook');
    },
    onError: (e: Error) => toast.error(e.message || 'Failed to add item'),
  });

  const removeItem = useMutation({
    mutationFn: async (itemId: string) => {
      const { data: removed, error } = await supabase
        .from('script_playbook_items')
        .delete()
        .eq('id', itemId)
        .select('id');
      if (error) throw error;
      if (!removed?.length) throw new Error('Item was not removed');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playbook-items', playbookId] });
      queryClient.invalidateQueries({ queryKey: ['playbooks'] }); // item_count on list cards
      toast.success('Removed from playbook');
    },
    onError: () => toast.error('Failed to remove item'),
  });

  const reorderItems = useMutation({
    mutationFn: async (reorderedItems: { id: string; sort_order: number }[]) => {
      const promises = reorderedItems.map(item =>
        supabase
          .from('script_playbook_items')
          .update({ sort_order: item.sort_order })
          .eq('id', item.id)
          .select('id')
      );
      const results = await Promise.all(promises);
      const error = results.find(r => r.error);
      if (error?.error) throw error.error;
      // RLS can filter an update to zero rows with error === null; throwing
      // here lets onError roll the optimistic order back.
      if (results.some(r => !r.data?.length)) throw new Error('Reorder was not saved');
    },
    // Optimistic: apply the new order to the cache immediately so cards don't
    // snap back to their old position while the writes are in flight.
    onMutate: async (reorderedItems) => {
      await queryClient.cancelQueries({ queryKey: ['playbook-items', playbookId] });
      const previous = queryClient.getQueryData<PlaybookItem[]>(['playbook-items', playbookId]);
      if (previous) {
        const orderMap = new Map(reorderedItems.map(r => [r.id, r.sort_order]));
        const next = previous
          .map(i => (orderMap.has(i.id) ? { ...i, sort_order: orderMap.get(i.id)! } : i))
          .sort((a, b) => a.sort_order - b.sort_order);
        queryClient.setQueryData(['playbook-items', playbookId], next);
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(['playbook-items', playbookId], context.previous);
      toast.error('Failed to reorder');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['playbook-items', playbookId] });
    },
  });

  return { items, isLoading, addItem, removeItem, reorderItems };
}
