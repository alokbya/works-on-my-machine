/** Stands in for a service that no session has built yet. Any use of it throws, and the message names the service. */
export function notBuiltYet<Service extends object>(name: string): Service {
  return new Proxy({} as Service, {
    get(_target, member) {
      throw new Error(`The service "${name}" is not built yet, so "${String(member)}" cannot be used.`);
    },
  });
}
