// Tiny page switcher: changes the address bar without reloading the page.
export function navigate(path) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
