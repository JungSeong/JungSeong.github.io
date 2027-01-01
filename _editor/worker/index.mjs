import { DurableObject } from 'cloudflare:workers';
import { handle } from './router.mjs';
import { privatePosts, schema } from './private.mjs';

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

  async expiresAt() {
    const session = await this.ctx.storage.get('session');
    return session?.expires > Date.now() ? session.expires : 0;
  }

  async archiveKey(origin, create = false) {
    if (!await this.expiresAt()) return null;
    const name = 'archive:' + origin;
    let key = await this.ctx.storage.get(name);
    if (!key && create) {
      key = crypto.randomUUID();
      await this.ctx.storage.put(name, key);
    }
    return key;
  }

  async clear() {
    await this.ctx.storage.deleteAll();
  }

  async alarm() {
    await this.clear();
  }
}

// Separate from login sessions so logout and session expiry never erase posts.
export class PrivatePosts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec(schema);
  }

  run(method, id, body) {
    return privatePosts(this.ctx.storage.sql, method, id, body);
  }
}

export default { fetch: (request, env) => handle(request, env) };
