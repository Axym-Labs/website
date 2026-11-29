/// <reference types="vite/client" />

declare module "virtual:work-index" {
  const items: import("./data/work-items").WorkItem[];
  export default items;
}
