// Runs before main.ts: if the scene never starts, fade the black boot cover out
// after 15 seconds instead of leaving it up forever.
declare global {
  interface Window {
    __started?: boolean;
  }
}

setTimeout(() => {
  if (!window.__started) document.getElementById('boot')!.classList.add('gone');
}, 15000);

export {};
