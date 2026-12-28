export interface OwnShader {
  uuid: string;
  [key: string]: unknown;
}

export interface ShaderStore {
  putShaderSource(name: string, src: string): void;
  getShaderSource(name: string): string | null;
  deleteShaderSource(name: string): void;
  getOwnShaders(): OwnShader[];
  putOwnShader(shader: OwnShader): void;
  deleteOwnShader(uuid: string): void;
  cleanup(keep?: string[]): void;
}

type StorageType = 'fragmentSource' | 'config';

/** Keeps shader sources in localStorage, keyed by page URL. */
export class Store implements ShaderStore {
  #key: string;
  #store: Storage;
  #ownShadersKey = 'ownShaders';

  constructor(key: string) {
    this.#key = key;
    this.#store = window.localStorage;
  }

  #getKeyPrefix(type: StorageType) { return `${type}${btoa(this.#key)}`; }
  #getKey(type: StorageType, name: string) { return `${this.#getKeyPrefix(type)}${btoa(name)}`; }

  putShaderSource(name: string, src: string) { this.#store.setItem(this.#getKey('fragmentSource', name), src); }
  getShaderSource(name: string) { return this.#store.getItem(this.#getKey('fragmentSource', name)); }
  deleteShaderSource(name: string) { this.#store.removeItem(this.#getKey('fragmentSource', name)); }

  getOwnShaders(): OwnShader[] {
    const saved = this.#store.getItem(this.#getKey('config', this.#ownShadersKey));
    return saved ? (JSON.parse(saved) as OwnShader[]) : [];
  }

  #saveOwnShaders(shaders: OwnShader[]) {
    this.#store.setItem(this.#getKey('config', this.#ownShadersKey), JSON.stringify(shaders));
  }

  putOwnShader(shader: OwnShader) {
    const own = this.getOwnShaders();
    const i = own.findIndex(x => x.uuid === shader.uuid);
    if (i === -1) own.push(shader);
    else own[i] = shader;
    this.#saveOwnShaders(own);
  }

  deleteOwnShader(uuid: string) {
    this.#saveOwnShaders(this.getOwnShaders().filter(s => s.uuid !== uuid));
    this.deleteShaderSource(uuid);
  }

  /** Remove stored sources that are neither the user's own shaders nor listed in `keep`. */
  cleanup(keep: string[] = []) {
    const own = this.getOwnShaders().map(s => this.#getKey('fragmentSource', s.uuid));
    const premade = keep.map(name => this.#getKey('fragmentSource', name));
    const toKeep = [...own, ...premade];
    const stale: string[] = [];
    for (let i = 0; i < this.#store.length; i++) {
      const key = this.#store.key(i);
      if (key?.startsWith(this.#getKeyPrefix('fragmentSource')) && !toKeep.includes(key)) stale.push(key);
    }
    stale.forEach(key => this.#store.removeItem(key));
  }
}

/** Stand-in for when localStorage is blocked. */
export class MemoryStore implements ShaderStore {
  #data = new Map<string, string>();

  putShaderSource(name: string, src: string) { this.#data.set(name, src); }
  getShaderSource(name: string) { return this.#data.get(name) || null; }
  deleteShaderSource(name: string) { this.#data.delete(name); }
  getOwnShaders(): OwnShader[] { return []; }
  putOwnShader() {}
  deleteOwnShader() {}
  cleanup() {}
}
