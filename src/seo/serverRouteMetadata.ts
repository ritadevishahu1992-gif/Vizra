import katex from 'katex';
import { getPublishedBlogPost } from '../data/blogPosts';
import { DEFAULT_BLOG_LANGUAGE, parseBlogRoutePath } from '../data/blogLanguages';
import {
  buildLocalizedBlogArticleSeoPayload,
  registerPrehydrationKatexRenderer,
  resolveRouteSeoPayload,
  type RouteSeoPayload,
} from './routeMetadata';

registerPrehydrationKatexRenderer((rawLatex, displayMode) =>
  katex.renderToString(rawLatex, {
    displayMode,
    throwOnError: false,
    output: 'htmlAndMathml',
    strict: false,
    trust: false,
    maxExpand: 200,
    maxSize: 10,
  })
);

/**
 * Server/prerender-only SEO resolver that enriches /blog/:slug routes with full
 * article body blocks, tables, FAQs, and primary sources for static HTML prerendering.
 */
export function resolveFullPrerenderSeoPayload(rawPathname: string): RouteSeoPayload {
  const parsedBlog = parseBlogRoutePath(rawPathname);
  if (parsedBlog.isBlogRoute && parsedBlog.slug) {
    const fullPost = getPublishedBlogPost(parsedBlog.slug);
    if (fullPost) {
      const isDefault = parsedBlog.languageCode === DEFAULT_BLOG_LANGUAGE;
      return buildLocalizedBlogArticleSeoPayload({
        post: fullPost,
        requestedLanguageCode: parsedBlog.languageCode,
        isTranslatedAndPublished: isDefault,
        publishedLanguageCodes: [DEFAULT_BLOG_LANGUAGE],
      });
    }
  }
  return resolveRouteSeoPayload(rawPathname);
}
