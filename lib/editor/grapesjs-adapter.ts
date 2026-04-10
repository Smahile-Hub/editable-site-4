export type GrapesJsAdapterStatus = "dormant";

export interface GrapesJsAdapter {
  status: GrapesJsAdapterStatus;
  reason: string;
}

export const grapesJsAdapter: GrapesJsAdapter = {
  status: "dormant",
  reason:
    "Step one keeps GrapesJS out of the visible editor while the spatial shell and structured page model become the new foundation.",
};
