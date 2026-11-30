import { lazy, type ComponentType } from "react";
import { loadWorkItem } from "@/data/work-items";

/** A code-split page that renders directly, without a Suspense fallback, once its module has loaded. */
function lazyPage(load: () => Promise<{ default: ComponentType }>) {
  let Loaded: ComponentType | null = null;
  let pending: Promise<void> | null = null;
  const preload = () => (pending ??= load().then((module) => { Loaded = module.default; }));
  const Lazy = lazy(() => preload().then(() => ({ default: Loaded! })));
  const Page = () => (Loaded ? <Loaded /> : <Lazy />);
  return Object.assign(Page, { preload });
}

export const lazyPages = {
  ConnectomeDemo: lazyPage(() => import("./pages/ConnectomeDemo")),
  KpsaDemo: lazyPage(() => import("./pages/KpsaDemo")),
  AxobenchLeaderboard: lazyPage(() => import("./pages/AxobenchLeaderboard")),
};

const byRoute: Record<string, { preload: () => Promise<void> }> = {
  "/work/axosim-connectome-demo/": lazyPages.ConnectomeDemo,
  "/work/kpsa-demo/": lazyPages.KpsaDemo,
  "/work/axobench-private-test/": lazyPages.AxobenchLeaderboard,
};

/** Load the code of a code-split route, or a work item's page, before the first render, so a prerendered page
 * (scripts/prerender.mjs) is never replaced by a loading state. */
export const preloadRoute = (pathname: string): Promise<unknown> => {
  const route = pathname.endsWith("/") ? pathname : `${pathname}/`;
  if (byRoute[route]) return byRoute[route].preload();
  const work = route.match(/^\/work\/([^/]+)\/$/);
  return work ? loadWorkItem(decodeURIComponent(work[1])) : Promise.resolve();
};
