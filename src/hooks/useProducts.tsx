import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/fetchAllRows';

export interface UsefulLink {
  name: string;
  url: string;
  icon: string;
}

export interface QuizItemQuestion {
  question: string;
  options: string[];       // exactly 4 options
  correct_index: number;   // 0-3
  explanation?: string;
}

export interface QuizConfig {
  questions: QuizItemQuestion[];
  pass_threshold?: number;   // 0-1, e.g. 0.8 = 80%
  source_item_id?: string;   // ID of the video used to generate questions
}

export interface AssignmentConfig {
  submission_type: 'text' | 'file' | 'both';
  prompt: string;
  max_file_size_mb?: number; // default 10
}

export interface LessonActionStep {
  id: string;         // stable uuid; keyed against per-user completion
  title: string;      // required
  hint?: string;      // 1-line helper text shown beneath the title
  url?: string;       // opened in a new tab when the row is clicked
  minutes?: number;   // rough time cost — renders as "~20 min"
  outcome?: string;   // what the learner gets — "After this: you can log into SCI"
  socialProof?: string; // optional normalising line — "Most consultants finish this in 20 min"
}

export interface TrainingVideo {
  id: string;
  title: string;
  url: string;
  description?: string;
  notes?: string;
  transcript?: string;
  duration?: number; // in seconds
  order: number;
  published?: boolean;
  category?: string; // folder/category name
  useful_links?: UsefulLink[];
  attachments?: VideoAttachment[];
  // Rich text editor migration fields
  rich_content?: string; // Rich HTML/markdown content (new editor mode)
  legacy_fields?: {
    description?: string;
    notes?: string;
    transcript?: string;
    useful_links?: UsefulLink[];
    attachments?: VideoAttachment[];
    migrated_at?: string;
  }; // Backup of original structured data when converted to rich editor
  // Item type discriminator — defaults to 'video' for backward compat
  type?: 'video' | 'quiz' | 'assignment';
  quiz_config?: QuizConfig;
  assignment_config?: AssignmentConfig;
  // Ordered list of explicit actions the learner must tick before marking
  // the lesson complete. CMFAS-only for v1 (admin UI gates on category).
  action_steps?: LessonActionStep[];
}

export interface VideoAttachment {
  id: string;
  name: string;
  url: string;
  file_size?: number;
  file_type?: string;
}

export interface Product {
  id: string;
  title: string;
  description: string;
  category_id: string;
  tags: string[];
  highlights: string[];
  useful_links?: any; // Can be flat array or folder_structure object
  training_videos?: TrainingVideo[];
  custom_gpt_link?: string;
  chatbot_1_name?: string;
  assistant_id?: string;
  assistant_instructions?: string;
  chatbot_link_2?: string;
  chatbot_link_3?: string;
  chatbot_2_name?: string;
  chatbot_3_name?: string;
  chatbot_button_text?: string;
  published?: boolean;
  parent_product_id?: string | null;
  sort_order?: number;
  /**
   * Per-product tier visibility. `null` / `undefined` / `[]` = visible to any
   * tier that has access to the parent category (current behaviour). When
   * populated, only the listed tier_level values can see the product (admins
   * always bypass). Mirrors `tier_permissions.tier_level` values.
   */
  visible_tiers?: string[] | null;
  /**
   * Total number of `training_videos` for this product. Generated column on
   * `products` (jsonb_array_length(training_videos)). Available on rows
   * fetched via the slim listing select; rows fetched via the full `*` select
   * also populate it because it's a normal column from PostgREST's perspective.
   */
  training_videos_count?: number;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  published?: boolean;
  parent_id: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface CategoryNode extends Category {
  children: Category[];
}

export function buildCategoryTree(categories: Category[]): CategoryNode[] {
  const parents = categories
    .filter((c) => c.parent_id === null)
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));

  return parents.map((parent) => ({
    ...parent,
    children: categories
      .filter((c) => c.parent_id === parent.id)
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)),
  }));
}

export function getCategoryChildren(
  parentId: string,
  categories: Category[],
): Category[] {
  return categories
    .filter((c) => c.parent_id === parentId)
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
}

const PRODUCTS_SELECT = `
  *,
  categories:category_id (
    id,
    name
  )
`;

/**
 * Slim column set for category-listing pages. Excludes the `training_videos`
 * JSONB blob (rich content + transcripts per video) which can be megabytes
 * per product and is irrelevant to a card grid. The `training_videos_count`
 * generated column gives us the total number of videos for completion %
 * computation — same number, but a fraction of the payload.
 */
const PRODUCTS_LISTING_SELECT = `
  id,
  title,
  description,
  category_id,
  useful_links,
  tags,
  highlights,
  published,
  parent_product_id,
  sort_order,
  visible_tiers,
  training_videos_count,
  created_at,
  updated_at,
  categories:category_id (
    id,
    name
  )
`;

function transformProduct(product: any): Product {
  return {
    ...product,
    useful_links: product.useful_links,
    training_videos: Array.isArray(product.training_videos)
      ? (product.training_videos as unknown as TrainingVideo[])
      : []
  };
}

// Listing rows don't include `training_videos`; downstream consumers should
// only read `training_videos_count`. Returning an empty array keeps the type
// surface compatible without putting "may be missing" everywhere.
function transformProductListing(product: any): Product {
  return {
    ...product,
    useful_links: product.useful_links ?? [],
    training_videos: [],
  };
}

async function fetchCategoriesFromServer(): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, description, published, useful_links, parent_id, sort_order, created_at, updated_at')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

async function fetchProductsFromServer(categoryId?: string): Promise<Product[]> {
  // Paged: PostgREST caps a plain select at 1000 rows, and this is what backs
  // `useAllProducts` - which `/bookmarks` filters by bookmark id. A product
  // sitting past row 1000 alphabetically simply vanished from a user's saved
  // list. `.order('title')` is the stable sort the pager needs.
  const data = await fetchAllRows<any>((from, to) => {
    let query = supabase
      .from('products')
      .select(PRODUCTS_SELECT)
      // `id` is the tiebreaker - titles are not unique, and a non-total order
      // lets the pager skip or repeat rows across page boundaries.
      .order('title')
      .order('id', { ascending: true });

    if (categoryId) {
      query = query.eq('category_id', categoryId);
    }

    return query.range(from, to);
  });
  return (data || []).map(transformProduct);
}

// Slim sibling of `fetchProductsFromServer` — used by `useProducts(categoryId)`
// for the category listing UI. Skips the heavy `training_videos` JSONB so the
// initial paint after navigating to a category isn't waiting on multi-MB of
// transcript/rich-content data we don't render on a card grid. Consumers that
// need the full data (search, recommendations, offline cache, product detail
// page) should keep using `fetchProductsFromServer` / `useAllProducts`.
async function fetchProductsListingFromServer(categoryId?: string): Promise<Product[]> {
  // Paged for the same reason as fetchProductsFromServer: with no categoryId
  // this fetches the entire catalogue and would silently stop at PostgREST's
  // 1000-row cap. `id` is the tiebreaker because titles are not unique.
  const data = await fetchAllRows<any>((from, to) => {
    let query = supabase
      .from('products')
      .select(PRODUCTS_LISTING_SELECT)
      .order('title')
      .order('id', { ascending: true })
      .range(from, to);

    if (categoryId) {
      query = query.eq('category_id', categoryId);
    }
    return query;
  });
  // fetchAllRows throws on error, so there is nothing to check here.
  return (data || []).map(transformProductListing);
}

async function fetchProductByIdFromServer(productId: string): Promise<Product | null> {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCTS_SELECT)
    .eq('id', productId)
    .maybeSingle();
  if (error) throw error;
  return data ? transformProduct(data) : null;
}

async function fetchProductBySlugOrIdFromServer(slugOrId: string): Promise<Product | null> {
  // First, try exact ID match
  const { data: exactMatch, error: exactError } = await supabase
    .from('products')
    .select(PRODUCTS_SELECT)
    .eq('id', slugOrId)
    .maybeSingle();

  if (!exactError && exactMatch) {
    return transformProduct(exactMatch);
  }

  // Fall back to slug-to-title conversion for legacy URLs
  const titleFromSlug = slugOrId
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  // Escape LIKE wildcards: the raw slug reached the pattern, so `/product/%`
  // matched every row. And `.maybeSingle()` ERRORS (PGRST116) when a slug is a
  // prefix of two titles, which surfaced to the learner as "Product Not Found"
  // — take the first deterministic match instead.
  const escapedTitle = titleFromSlug.replace(/[\\%_]/g, (c) => `\\${c}`);

  const { data, error } = await supabase
    .from('products')
    .select(PRODUCTS_SELECT)
    .ilike('title', `%${escapedTitle}%`)
    .order('title', { ascending: true })
    .limit(1);

  if (error) throw error;
  return data && data.length > 0 ? transformProduct(data[0]) : null;
}

export function useCategories() {
  const queryClient = useQueryClient();
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategoriesFromServer,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const refetch = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['categories'] });
  }, [queryClient]);

  return {
    categories: data || [],
    loading: isLoading,
    fetching: isFetching,
    error: error ? (error instanceof Error ? error.message : 'Failed to fetch categories') : null,
    refetch,
  };
}

export function invalidateCategoriesCache() {
  // No-op: callers should use queryClient.invalidateQueries instead.
  // Kept for backward compatibility — the cache is now managed by TanStack Query.
}

export function useProducts(categoryId?: string) {
  const { data, isLoading, isFetching, error, refetch: queryRefetch } = useQuery({
    // Distinct from `useAllProducts` (`['products', 'all']`) which fetches the
    // full row including `training_videos`. This listing query skips that
    // blob, so callers that need video content must use `useProductBySlugOrId`.
    queryKey: ['products', 'listing', categoryId ?? 'all'],
    queryFn: () => fetchProductsListingFromServer(categoryId),
    // Bumped 2min -> 10min: an FC opens a product page, watches a lesson
    // for 5-10 minutes, then comes back. The old 2min stale window caused
    // a redundant refetch (which pulls every training_videos blob) on
    // virtually every nav. 10min covers the typical lesson session.
    staleTime: 10 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // Show the previous category's products while the new ones load — prevents
    // a flash of empty state when switching categories.
    placeholderData: keepPreviousData,
  });

  const refetch = useCallback(async () => {
    await queryRefetch();
  }, [queryRefetch]);

  return {
    products: data || [],
    loading: isLoading,
    fetching: isFetching,
    error: error ? (error instanceof Error ? error.message : 'Failed to fetch products') : null,
    refetch,
  };
}

const EMPTY_PRODUCTS: any[] = [];

const EMPTY_COUNTS: Record<string, number> = {};

/**
 * Lightweight: returns a `{ [categoryId]: productCount }` map without
 * pulling the heavy `training_videos` JSONB blob from every row.
 *
 * Use this on the category index / category page to render child-category
 * count badges. `useAllProducts` is ~1-2 orders of magnitude larger because
 * it selects `*` (which includes per-video rich content + transcripts).
 */
async function fetchCategoryCountsFromServer(): Promise<Record<string, number>> {
  // Paged: PostgREST caps a plain select at 1000 rows on this project, which
  // would silently under-report category counts once the catalogue grows past
  // it — the same truncation that once showed "Study (0)" in the question bank.
  const data = await fetchAllRows<{ category_id: string }>((from, to) =>
    supabase
      .from('products')
      .select('category_id')
      .order('id', { ascending: true })
      .range(from, to),
  );
  const map: Record<string, number> = {};
  (data || []).forEach((row: { category_id: string }) => {
    map[row.category_id] = (map[row.category_id] || 0) + 1;
  });
  return map;
}

export function useProductCategoryCounts() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['products', 'category-counts'],
    queryFn: fetchCategoryCountsFromServer,
    staleTime: 10 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  return {
    countsByCategory: data ?? EMPTY_COUNTS,
    loading: isLoading,
    error: error ? (error instanceof Error ? error.message : 'Failed to fetch product counts') : null,
  };
}

export function useAllProducts() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['products', 'all'],
    queryFn: () => fetchProductsFromServer(),
    staleTime: 10 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  return {
    allProducts: data ?? EMPTY_PRODUCTS,
    loading: isLoading,
    error: error ? (error instanceof Error ? error.message : 'Failed to fetch products') : null,
  };
}

export function useProductById(productId: string) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['product', productId],
    queryFn: () => fetchProductByIdFromServer(productId),
    enabled: !!productId,
    staleTime: 10 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  return {
    product: data ?? null,
    loading: isLoading,
    error: error ? (error instanceof Error ? error.message : 'Failed to fetch product') : null,
  };
}

export function useProductBySlugOrId(slugOrId: string) {
  const queryClient = useQueryClient();
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ['product', 'slug', slugOrId],
    queryFn: () => fetchProductBySlugOrIdFromServer(slugOrId),
    enabled: !!slugOrId,
    // 10min — see comment in useProducts. Product objects include the full
    // training_videos array (~50 rows per product), so over-fetching them
    // dominates the network cost of navigation between lessons.
    staleTime: 10 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    // Keep embedded video players stable when users switch browser tabs.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const refetch = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['product', 'slug', slugOrId] });
  }, [queryClient, slugOrId]);

  const silentRefetch = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['product', 'slug', slugOrId] });
  }, [queryClient, slugOrId]);

  return {
    product: data ?? null,
    loading: isLoading,
    fetching: isFetching,
    error: error ? (error instanceof Error ? error.message : 'Failed to fetch product') : null,
    refetch,
    silentRefetch,
  };
}

// Helper function to map category names to IDs for backward compatibility
export function getCategoryIdFromName(categoryName: string): string {
  const nameMap: Record<string, string> = {
    'Investment Products': 'c7cde8f4-12d4-4ddc-9150-7b32008a4e19',
    'Endowment Products': '3adb6155-c158-408d-b910-9b3db532d435',
    'Whole Life Products': '19b8c528-f36e-4731-827c-0cdb1de25059',
    'Term Products': '291cf475-d918-40c0-b37d-33794534d469',
    'Medical Insurance Products': 'b1024527-481f-4d85-9192-b43633e9be4a'
  };
  return nameMap[categoryName] || categoryName;
}
