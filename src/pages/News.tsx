import React, { useEffect, useState } from 'react';
import { ExternalLink, Search, X, RefreshCw, AlertCircle, Calendar, Clock } from 'lucide-react';
import { stripHtml } from '../utils/formatters';

interface NewsArticle {
  id: string;
  title: string;
  description: string;
  url: string;
  imageUrl: string;
  publishedAt: string;
  sectionName: string;
  sourceName: string;
  readingMinutes?: number;
}

interface DevToArticle {
  id: number;
  title: string;
  description?: string;
  url: string;
  cover_image?: string | null;
  social_image?: string | null;
  published_at: string;
  reading_time_minutes?: number;
  tag_list?: string[];
  user?: { name?: string };
}

interface HNHit {
  objectID: string;
  title?: string;
  url?: string;
  created_at: string;
  author?: string;
  points?: number;
  num_comments?: number;
}

interface GuardianResultItem {
  id: string;
  webTitle: string;
  webUrl: string;
  webPublicationDate: string;
  sectionName?: string;
  fields?: {
    thumbnail?: string;
    trailText?: string;
  };
}

interface GuardianApiResponse {
  response?: {
    status: string;
    results?: GuardianResultItem[];
  };
}

const FALLBACK_IMAGES: Record<string, string> = {
  technology: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80',
  ai: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=800&q=80',
  webdev: 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?auto=format&fit=crop&w=800&q=80',
  productivity: 'https://images.unsplash.com/photo-1484480974693-6ca0a78fb36b?auto=format&fit=crop&w=800&q=80',
  security: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80',
  science: 'https://images.unsplash.com/photo-1507413245164-6160d8298b31?auto=format&fit=crop&w=800&q=80',
  business: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
  design: 'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=800&q=80',
  default: 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=800&q=80',
};

const CATEGORIES = [
  { id: 'technology', label: 'Technology', devTag: 'technology', guardianSection: 'technology' },
  { id: 'ai', label: 'AI & ML', devTag: 'ai', guardianSection: 'technology' },
  { id: 'webdev', label: 'Web Dev', devTag: 'webdev', guardianSection: 'technology' },
  { id: 'productivity', label: 'Productivity', devTag: 'productivity', guardianSection: 'lifeandstyle' },
  { id: 'design', label: 'UI & Design', devTag: 'design', guardianSection: 'culture' },
  { id: 'security', label: 'Cybersecurity', devTag: 'security', guardianSection: 'technology' },
  { id: 'science', label: 'Science', devTag: 'science', guardianSection: 'science' },
  { id: 'business', label: 'Startups', devTag: 'startup', guardianSection: 'business' },
];

const GUARDIAN_KEY = (import.meta.env.VITE_GUARDIAN_API_KEY as string | undefined)?.trim();

async function fetchFromGuardian(
  section: string,
  query: string,
  signal: AbortSignal
): Promise<NewsArticle[] | null> {
  if (!GUARDIAN_KEY || GUARDIAN_KEY === 'test') return null;

  const params = new URLSearchParams({
    'show-fields': 'thumbnail,trailText',
    'page-size': '12',
    'api-key': GUARDIAN_KEY,
  });
  if (query) {
    params.set('q', query);
  } else {
    params.set('section', section);
  }

  const res = await fetch(`https://content.guardianapis.com/search?${params.toString()}`, { signal });
  if (!res.ok) return null;

  const data = (await res.json()) as GuardianApiResponse;
  if (data.response?.status !== 'ok' || !data.response.results) return null;

  return data.response.results.map((item) => ({
    id: item.id,
    title: item.webTitle,
    description: item.fields?.trailText
      ? stripHtml(item.fields.trailText)
      : 'Read the full story on The Guardian.',
    url: item.webUrl,
    imageUrl: item.fields?.thumbnail || FALLBACK_IMAGES.default,
    publishedAt: item.webPublicationDate,
    sectionName: item.sectionName || 'News',
    sourceName: 'The Guardian',
  }));
}

async function fetchFromHackerNews(query: string, signal: AbortSignal): Promise<NewsArticle[]> {
  const params = new URLSearchParams({
    query,
    tags: 'story',
    hitsPerPage: '12',
  });
  const res = await fetch(`https://hn.algolia.com/api/v1/search?${params.toString()}`, { signal });
  if (!res.ok) throw new Error('Search service unavailable.');
  const data = (await res.json()) as { hits?: HNHit[] };
  return (data.hits || [])
    .filter((hit) => Boolean(hit.title))
    .map((hit) => ({
      id: `hn-${hit.objectID}`,
      title: hit.title || 'Untitled Story',
      description: `${hit.points ?? 0} points · ${hit.num_comments ?? 0} comments — Discussed on Hacker News by ${hit.author || 'community'}.`,
      url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
      imageUrl: FALLBACK_IMAGES.technology,
      publishedAt: hit.created_at,
      sectionName: 'Hacker News',
      sourceName: 'Hacker News',
    }));
}

async function fetchFromDevTo(
  categoryId: string,
  tag: string,
  label: string,
  signal: AbortSignal
): Promise<NewsArticle[]> {
  const params = new URLSearchParams({
    tag,
    per_page: '12',
    top: '7',
  });
  const res = await fetch(`https://dev.to/api/articles?${params.toString()}`, { signal });
  if (!res.ok) throw new Error(`News feed returned status ${res.status}.`);
  const data = (await res.json()) as DevToArticle[];

  const fallbackImg = FALLBACK_IMAGES[categoryId] || FALLBACK_IMAGES.default;
  return data.map((item) => ({
    id: `devto-${item.id}`,
    title: item.title,
    description: item.description?.trim() || 'Explore the full article and community discussion.',
    url: item.url,
    imageUrl: item.cover_image || item.social_image || fallbackImg,
    publishedAt: item.published_at,
    sectionName: label,
    sourceName: item.user?.name ? `${item.user.name} · DEV` : 'DEV Community',
    readingMinutes: item.reading_time_minutes,
  }));
}

const News: React.FC = () => {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState('technology');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();

    const loadNews = async () => {
      setLoading(true);
      setError(null);
      const activeCat = CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];

      try {
        // Use The Guardian API when a key is provided
        const guardianResults = await fetchFromGuardian(
          activeCat.guardianSection,
          debouncedQuery,
          controller.signal
        );

        if (guardianResults && guardianResults.length > 0) {
          setArticles(guardianResults);
          return;
        }

        // Default to public DEV.to and Hacker News feeds
        if (debouncedQuery) {
          const hnResults = await fetchFromHackerNews(debouncedQuery, controller.signal);
          setArticles(hnResults);
        } else {
          const devArticles = await fetchFromDevTo(
            activeCat.id,
            activeCat.devTag,
            activeCat.label,
            controller.signal
          );
          setArticles(devArticles);
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError('Unable to load live headlines right now. Check your connection and retry.');
        setArticles([]);
      } finally {
        setLoading(false);
      }
    };

    void loadNews();
    return () => controller.abort();
  }, [category, debouncedQuery, retryCount]);

  return (
    <div className="space-y-6">
      {/* Header + Search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">Tech & Innovation News</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Latest stories across software engineering, AI, science, and startups.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
          />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search AI, React, startups..."
            aria-label="Search news articles"
            className="input-field pl-10 pr-9"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const active = !debouncedQuery && category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSearchInput('');
                setCategory(cat.id);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border whitespace-nowrap transition-colors ${
                active
                  ? 'bg-accent text-white border-accent'
                  : 'bg-surface border-hairline text-ink-secondary hover:text-ink hover:border-hairline-strong'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="surface-card overflow-hidden animate-pulse">
              <div className="h-44 bg-subtle" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-24 rounded bg-subtle" />
                <div className="h-5 w-full rounded bg-subtle" />
                <div className="h-3.5 w-5/6 rounded bg-subtle" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="surface-card p-10 text-center space-y-4">
          <AlertCircle size={28} className="mx-auto text-red-500" />
          <p className="text-sm font-medium text-ink">{error}</p>
          <button
            type="button"
            onClick={() => setRetryCount((c) => c + 1)}
            className="btn-primary"
          >
            <RefreshCw size={15} />
            <span>Retry Feed</span>
          </button>
        </div>
      ) : articles.length === 0 ? (
        <div className="surface-card p-12 text-center space-y-2">
          <p className="text-base font-semibold text-ink">No articles found</p>
          <p className="text-sm text-ink-secondary">
            Try switching categories or using a broader search keyword.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {articles.map((article) => (
            <article
              key={article.id}
              className="surface-card-interactive overflow-hidden flex flex-col group"
            >
              <a
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col flex-1"
              >
                <div className="relative h-44 bg-subtle overflow-hidden">
                  <img
                    src={article.imageUrl}
                    alt={article.title}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_IMAGES.default;
                    }}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-medium bg-black/70 text-white backdrop-blur-xs">
                    {article.sectionName}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <p className="text-[11px] font-mono text-accent font-medium truncate">
                      {article.sourceName}
                    </p>
                    <h2 className="text-base font-semibold text-ink leading-snug line-clamp-2 group-hover:text-accent transition-colors">
                      {article.title}
                    </h2>
                    <p className="text-xs text-ink-secondary leading-relaxed line-clamp-3">
                      {article.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-hairline text-xs text-ink-muted">
                    <div className="flex items-center gap-3 font-mono">
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={12} />
                        {new Date(article.publishedAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                      {article.readingMinutes && (
                        <span className="inline-flex items-center gap-1">
                          <Clock size={12} />
                          {article.readingMinutes}m
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 font-medium text-ink-secondary group-hover:text-accent transition-colors">
                      Read
                      <ExternalLink size={12} />
                    </span>
                  </div>
                </div>
              </a>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default News;
