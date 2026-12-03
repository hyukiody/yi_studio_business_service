import { MainLayout } from '@/components/layout/MainLayout';
import { NewsFeedClient } from '@/components/ui/NewsFeedClient';
import { getPaginatedFeed } from '@/lib/utils/contentIngestion';

export default async function FeedPage() {
  const initialLimit = process.env.STATIC_EXPORT === 'true' ? 50 : 10;
  const feedData = await getPaginatedFeed(initialLimit, 0);

  return (
    <MainLayout>
      <section className="flex flex-col items-center">
        <div className="w-full max-w-md mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-3">News Feed</h1>
          <p className="text-gray-600">
            Latest updates, architectural insights, and technical articles from YI Studio.
          </p>
        </div>

        <NewsFeedClient
          initialData={feedData.data}
          initialTotal={feedData.pagination.total}
        />
      </section>
    </MainLayout>
  );
}
