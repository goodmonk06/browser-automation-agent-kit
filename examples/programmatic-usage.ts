/**
 * Example: Using the agent kit programmatically
 *
 * This example shows how to use the browser automation agent kit
 * as a library in your own Node.js/TypeScript project.
 *
 * To run this example:
 * ts-node examples/programmatic-usage.ts
 */

import {
  agentRegistry,
  browserManager,
  storage,
  AgentRunner,
  checkWebsiteStatusAgent,
  scrapeLatestArticlesAgent
} from '../src/index';

async function main() {
  console.log('🤖 Browser Automation Agent Kit - Programmatic Usage Example\n');

  // 1. Register built-in agents
  console.log('1. Registering agents...');
  agentRegistry.register(checkWebsiteStatusAgent);
  agentRegistry.register(scrapeLatestArticlesAgent);

  console.log(`   Registered ${agentRegistry.count()} agents`);
  agentRegistry.list().forEach(agent => {
    console.log(`   - ${agent.id}: ${agent.description}`);
  });

  // 2. Create an agent runner
  console.log('\n2. Creating agent runner...');
  const runner = new AgentRunner(browserManager, storage);

  // 3. Run an agent
  console.log('\n3. Running check-website-status agent...');
  const agent = agentRegistry.get('check-website-status');

  if (!agent) {
    console.error('Agent not found!');
    return;
  }

  const result = await runner.runAgent(agent, {
    url: 'https://example.com',
    timeout: 15000
  });

  console.log('\n4. Results:');
  console.log(`   Success: ${result.success}`);
  if (result.data) {
    console.log(`   Data:`, JSON.stringify(result.data, null, 2));
  }
  if (result.error) {
    console.log(`   Error: ${result.error}`);
  }

  // 4. View run history
  console.log('\n5. Viewing run history...');
  const runs = storage.getAllRuns(undefined, 5);
  console.log(`   Total runs: ${runs.length}`);
  runs.forEach(run => {
    console.log(`   - ${run.id}: ${run.agentName} (${run.status})`);
  });

  // 5. Get statistics
  console.log('\n6. Statistics:');
  const stats = storage.getStats();
  console.log(`   Total runs: ${stats.total}`);
  console.log(`   By status:`, stats.byStatus);
  console.log(`   By agent:`, stats.byAgent);

  // Clean up
  console.log('\n7. Cleaning up...');
  await browserManager.close();
  storage.close();

  console.log('\n✅ Done!');
}

// Run the example
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
