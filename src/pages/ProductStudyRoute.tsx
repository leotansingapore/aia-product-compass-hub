import { Navigate, useParams } from 'react-router-dom';
import { ProductStudyPage } from './ProductStudyPage';
import { PRODUCT_LABELS, PRODUCT_SLUGS } from '@/types/questionBank';

/** /product/:productSlugOrId/study for every product that has a question bank. */
export default function ProductStudyRoute() {
  const { productSlugOrId = '' } = useParams();
  const slug = productSlugOrId.replace(/^core-/, '');
  if (!(PRODUCT_SLUGS as readonly string[]).includes(slug)) {
    return <Navigate to={`/product/${productSlugOrId}`} replace />;
  }
  const title = PRODUCT_LABELS[slug];
  return (
    <ProductStudyPage
      key={slug}
      productSlug={slug}
      productTitle={title}
      backRoute={`/product/${slug}`}
      backLabel={`Back to ${title}`}
      pageId={`${slug}-study`}
    />
  );
}
