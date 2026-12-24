/**
 * Stands in for a service that no session has built yet. Any use of it throws, and the message names the service.
 * `ready` holds the members that other folders can already use.
 */
export function notBuiltYet<Service extends object>(name: string, ready: Partial<Service> = {}): Service {
  return new Proxy({} as Service, {
    get(_target, member) {
      if (member in ready) {
        return ready[member as keyof Service];
      }
      throw new Error(`The service "${name}" is not built yet, so "${String(member)}" cannot be used.`);
    },
  });
}
