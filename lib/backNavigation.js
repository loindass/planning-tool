export function createBackNavigationHandler(router) {
  if (!router || typeof router.back !== 'function') {
    throw new TypeError('Expected router.back to be a function');
  }

  return () => {
    router.back();
  };
}
