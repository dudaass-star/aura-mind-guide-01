export async function waitForActiveServiceWorker(
  registration: ServiceWorkerRegistration,
  ready: () => Promise<ServiceWorkerRegistration>,
): Promise<ServiceWorkerRegistration> {
  if (registration.active) return registration;
  const readyRegistration = await ready();
  if (!readyRegistration.active) throw new Error("Service worker de notificações ainda não está ativo");
  return readyRegistration;
}
