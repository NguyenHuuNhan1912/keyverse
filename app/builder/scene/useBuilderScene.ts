// Mounts the builder's three.js scene into a host element for as long as the component is on screen.
import { useEffect, type RefObject } from "react";
import type { BuilderStore } from "../store";
import { BuilderScene } from "./BuilderScene";

export function useBuilderScene(host: RefObject<HTMLDivElement | null>, store: BuilderStore) {
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let scene: BuilderScene | null = null;
    try {
      scene = new BuilderScene(el, store);
      store.attachScene(scene);
      store.setReady(true);
    } catch {
      // No WebGL: the panels still work, the canvas shows a message instead.
      store.setReady(false, true);
    }
    return () => {
      store.attachScene(null);
      scene?.dispose();
    };
  }, [host, store]);
}
