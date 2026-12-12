import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { SkeletonLoader } from '@/components/SkeletonLoader';
import { PageLayout } from '@/components/layout/PageLayout';
import { ProtectedPage } from '@/components/ProtectedPage';
import { PageLoadError } from '@/components/PageLoadError';
import { Button } from '@/components/ui/button';
import { BrandedPageHeader, BreadcrumbItem } from '@/components/layout/BrandedPageHeader';
import { ProductKnowledgeChat } from '@/components/product-detail/ProductKnowledgeChat';
import { useHideAssistantWhile } from '@/components/assistant/assistantVisibility';
import { useHeldLoading } from "@/hooks/useHeldLoading";

export default function AIAssistant() {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  // This page is the product's AI chat; the floating launcher would only sit on its Send button.
  useHideAssistantWhile(true);

  // Fetch product data for context
  const { data: product, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ['product', productId],
    queryFn: async () => {
      // maybeSingle(): "no such product" is a 404, not a thrown error, so the
      // not-found card below is only reached when the row genuinely isn't there.
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('id', productId)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!productId,
  });

  const handleHome = () => {
    navigate('/');
  };

  const showLoader = useHeldLoading(isLoading);
  if (showLoader) {
    return <SkeletonLoader type="product" />;
  }

  // The product lookup failed — the assistant exists, we just couldn't reach it.
  if (isError) {
    return (
      <PageLayout
        title="Couldn't load the AI Assistant | FINternship"
        description="The AI assistant could not be loaded."
      >
        <PageLoadError
          title="Couldn't load the AI Assistant"
          retrying={isFetching}
          onRetry={() => refetch()}
          secondaryAction={
            <Button variant="ghost" size="sm" onClick={handleHome}>
              Return to Dashboard
            </Button>
          }
        />
      </PageLayout>
    );
  }

  if (!product) {
    return (
      <PageLayout
        title="AI Assistant Not Found | FINternship"
        description="The requested AI assistant could not be found."
      >
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">AI Assistant Not Available</h1>
            <button onClick={handleHome} className="text-primary hover:underline">
              Return to Dashboard
            </button>
          </div>
        </div>
      </PageLayout>
    );
  }

  // Breadcrumb navigation
  const breadcrumbs: BreadcrumbItem[] = [
    { label: "Home", href: "/" },
    { label: product.title, href: `/product/${productId}` },
    { label: "AI Assistant" }
  ];

  return (
    <ProtectedPage pageId="ai-assistant">
      <PageLayout
        title={`AI Assistant - ${product.title} | FINternship`}
        description={`Chat with AI assistant about ${product.title}. Get instant answers about features, benefits, sales tips, and more.`}
        className="h-[calc(100dvh_-_3.5rem_-_1px_-_var(--mobile-bottom-nav-height)_-_env(safe-area-inset-bottom))] md:h-[calc(100dvh_-_3.5rem)] overflow-hidden bg-background"
      >
        <div className="flex flex-col h-full">
          <BrandedPageHeader
            title={`${product.title} - AI Assistant`}
            breadcrumbs={breadcrumbs}
            className="flex-shrink-0"
          />

          {/* Full-Width AI Chat */}
          <div className="flex-1 min-h-0">
            <ProductKnowledgeChat
              productId={product.id}
              productName={product.title}
            />
          </div>
        </div>
      </PageLayout>
    </ProtectedPage>
  );
}
