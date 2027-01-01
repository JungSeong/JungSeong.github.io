import { DurableObject } from 'cloudflare:workers';
import { handle } from './router.mjs';

// The browser holds only a random session identifier, never a GitHub token.
export class Session extends DurableObject {
  async store(token, expires) {
    await this.ctx.storage.setAlarm(expires);
    await this.ctx.storage.put('session', { token, expires });
  }

  async read() {
    const session = await this.ctx.storage.get('session');
    return session?.expires > Date.now() ? session.token : null;
  }

  async clear() {
    await this.ctx.storage.deleteAll();
  }

  async alarm() {
    await this.clear();
  }
}

export default { fetch: (request, env) => handle(request, env) };
