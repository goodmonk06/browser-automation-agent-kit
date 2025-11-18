/**
 * Export all available agents
 */
export { checkWebsiteStatusAgent } from './checkWebsiteStatus';
export { scrapeLatestArticlesAgent } from './scrapeLatestArticles';
export { formFillerAgent } from './formFiller';
export { pdfGeneratorAgent } from './pdfGenerator';
export { screenshotComparerAgent } from './screenshotComparer';
export { dataExtractorAgent } from './dataExtractor';
export { linkValidatorAgent } from './linkValidator';

import { checkWebsiteStatusAgent } from './checkWebsiteStatus';
import { scrapeLatestArticlesAgent } from './scrapeLatestArticles';
import { formFillerAgent } from './formFiller';
import { pdfGeneratorAgent } from './pdfGenerator';
import { screenshotComparerAgent } from './screenshotComparer';
import { dataExtractorAgent } from './dataExtractor';
import { linkValidatorAgent } from './linkValidator';
import { AgentDefinition } from '../core/types';

/**
 * Array of all built-in agents
 */
export const builtInAgents: AgentDefinition[] = [
  checkWebsiteStatusAgent,
  scrapeLatestArticlesAgent,
  formFillerAgent,
  pdfGeneratorAgent,
  screenshotComparerAgent,
  dataExtractorAgent,
  linkValidatorAgent
];
