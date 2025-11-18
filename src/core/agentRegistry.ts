import { AgentDefinition } from './types';
import { logger } from './logger';

/**
 * Registry to manage available agents
 */
export class AgentRegistry {
  private agents: Map<string, AgentDefinition> = new Map();

  /**
   * Register an agent
   */
  register(agent: AgentDefinition): void {
    if (this.agents.has(agent.id)) {
      logger.warn(`Agent ${agent.id} is already registered, overwriting`);
    }

    this.agents.set(agent.id, agent);
    logger.info(`Registered agent: ${agent.id} - ${agent.name}`);
  }

  /**
   * Register multiple agents
   */
  registerMany(agents: AgentDefinition[]): void {
    agents.forEach(agent => this.register(agent));
  }

  /**
   * Get an agent by ID
   */
  get(id: string): AgentDefinition | undefined {
    return this.agents.get(id);
  }

  /**
   * Get all registered agents
   */
  getAll(): AgentDefinition[] {
    return Array.from(this.agents.values());
  }

  /**
   * Check if an agent is registered
   */
  has(id: string): boolean {
    return this.agents.has(id);
  }

  /**
   * Unregister an agent
   */
  unregister(id: string): boolean {
    const removed = this.agents.delete(id);
    if (removed) {
      logger.info(`Unregistered agent: ${id}`);
    }
    return removed;
  }

  /**
   * Get agent count
   */
  count(): number {
    return this.agents.size;
  }

  /**
   * List all agent IDs and names
   */
  list(): Array<{ id: string; name: string; description: string }> {
    return this.getAll().map(agent => ({
      id: agent.id,
      name: agent.name,
      description: agent.description
    }));
  }
}

/**
 * Global agent registry instance
 */
export const agentRegistry = new AgentRegistry();
