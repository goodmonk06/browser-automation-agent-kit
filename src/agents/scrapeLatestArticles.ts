import { AgentDefinition, AgentContext, AgentResult } from '../core/types';

/**
 * Agent to scrape latest articles from a news/blog website
 * This is a generic example that works with common article structures
 */
export const scrapeLatestArticlesAgent: AgentDefinition = {
  id: 'scrape-latest-articles',
  name: 'Scrape Latest Articles',
  description: 'Scrapes latest articles from a website using customizable selectors',

  argsSchema: {
    url: {
      type: 'string',
      required: true,
      description: 'The URL of the website to scrape'
    },
    articleSelector: {
      type: 'string',
      required: false,
      description: 'CSS selector for article containers (default: article, .post, .article)'
    },
    titleSelector: {
      type: 'string',
      required: false,
      description: 'CSS selector for article titles (default: h1, h2, .title, .headline)'
    },
    linkSelector: {
      type: 'string',
      required: false,
      description: 'CSS selector for article links (default: a)'
    },
    limit: {
      type: 'number',
      required: false,
      description: 'Maximum number of articles to scrape (default: 10)'
    }
  },

  async run(context: AgentContext): Promise<AgentResult> {
    const { page, log, args } = context;
    const url = args.url as string;
    const limit = (args.limit as number) || 10;

    if (!url) {
      return {
        success: false,
        error: 'URL is required'
      };
    }

    try {
      log(`Navigating to: ${url}`);

      await page.goto(url, {
        waitUntil: 'networkidle',
        timeout: 30000
      });

      log('Page loaded successfully');

      // Define default selectors
      const articleSelectors = args.articleSelector
        ? [args.articleSelector as string]
        : ['article', '.post', '.article', '.entry', '[class*="article"]', '[class*="post"]'];

      const titleSelectors = args.titleSelector
        ? [args.titleSelector as string]
        : ['h1', 'h2', '.title', '.headline', '[class*="title"]', '[class*="headline"]'];

      const linkSelector = (args.linkSelector as string) || 'a';

      log('Searching for articles on the page...');

      // Try to find articles using different selectors
      const articles = await page.evaluate(
        ({ articleSelectors, titleSelectors, linkSelector, limit }) => {
          let articleElements: Element[] = [];

          // Try each article selector until we find some
          for (const selector of articleSelectors) {
            const elements = Array.from(document.querySelectorAll(selector));
            if (elements.length > 0) {
              articleElements = elements;
              break;
            }
          }

          if (articleElements.length === 0) {
            return { articles: [], selector: null };
          }

          // Extract data from articles
          const results = articleElements.slice(0, limit).map((article, index) => {
            let title = '';
            let link = '';
            let excerpt = '';

            // Try to find title
            for (const selector of titleSelectors) {
              const titleEl = article.querySelector(selector);
              if (titleEl) {
                title = titleEl.textContent?.trim() || '';
                if (title) break;
              }
            }

            // Try to find link
            const linkEl = article.querySelector(linkSelector);
            if (linkEl && linkEl instanceof HTMLAnchorElement) {
              link = linkEl.href;
            }

            // Try to extract excerpt from first paragraph or description
            const excerptEl = article.querySelector('p, .excerpt, .description, [class*="excerpt"]');
            if (excerptEl) {
              excerpt = excerptEl.textContent?.trim().slice(0, 200) || '';
            }

            return {
              index: index + 1,
              title,
              link,
              excerpt
            };
          });

          return {
            articles: results.filter(a => a.title || a.link),
            selector: articleSelectors[0]
          };
        },
        { articleSelectors, titleSelectors, linkSelector, limit }
      );

      if (articles.articles.length === 0) {
        log('No articles found on the page', 'warn');
        return {
          success: true,
          data: {
            url,
            articles: [],
            count: 0,
            message: 'No articles found. Try providing custom selectors.'
          }
        };
      }

      log(`Found ${articles.articles.length} article(s)`);

      articles.articles.forEach((article: any) => {
        log(`  ${article.index}. ${article.title || '(No title)'}`);
        if (article.link) {
          log(`     Link: ${article.link}`);
        }
      });

      return {
        success: true,
        data: {
          url,
          articles: articles.articles,
          count: articles.articles.length,
          scrapedAt: new Date().toISOString()
        },
        metadata: {
          selector: articles.selector,
          requestedLimit: limit,
          actualCount: articles.articles.length
        }
      };

    } catch (error: any) {
      log(`Error scraping articles: ${error.message}`, 'error');
      return {
        success: false,
        error: error.message || 'Unknown error occurred'
      };
    }
  }
};
