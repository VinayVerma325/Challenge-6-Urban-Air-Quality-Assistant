import { handleAsk } from './ask.js';

export default {
  /** @param {Request} request @param {Record<string, string>} env */
  fetch: (request, env) => handleAsk(request, env)
};
