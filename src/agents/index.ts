/**
 * Export all available agents
 */
export { checkWebsiteStatusAgent } from './checkWebsiteStatus';
export { scrapeLatestArticlesAgent } from './scrapeLatestArticles';

import { checkWebsiteStatusAgent } from './checkWebsiteStatus';
import { scrapeLatestArticlesAgent } from './scrapeLatestArticles';
import { AgentDefinition } from '../core/types';

/**
 * Array of all built-in agents
 */
export const builtInAgents: AgentDefinition[] = [
  checkWebsiteStatusAgent,
  scrapeLatestArticlesAgent
];
