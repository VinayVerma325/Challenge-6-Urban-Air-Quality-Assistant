/** Tiny DOM helpers. Queries run at call time, so importing a module never touches the page. */
export const $ = (selector, scope = document) => scope.querySelector(selector);
export const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
