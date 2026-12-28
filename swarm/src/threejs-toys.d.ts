// threejs-toys ships without type definitions. This covers the parts used here.
declare module 'threejs-toys' {
  import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';

  export interface SwarmBackgroundOptions {
    el: HTMLElement;
    eventsEl?: HTMLElement;
    gpgpuSize?: number;
    colors?: number[];
    geometry?: 'default' | 'box' | 'capsule' | 'cone' | 'octahedron' | 'sphere';
  }

  export interface SwarmBackground {
    three: {
      renderer: WebGLRenderer;
      camera: PerspectiveCamera;
      scene: Scene;
    };
    setColors(colors: number[]): void;
  }

  export function swarmBackground(options: SwarmBackgroundOptions): SwarmBackground;
}
