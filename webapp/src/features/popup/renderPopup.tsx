import type { FC } from "react";
import { createRoot } from "react-dom/client";

import type { ExternalDataFetcher } from "@features/external-data/getter";

import type {
  LayerMetadata,
  PopupContext,
  PopupOptions,
} from "@shared/lib/coordo";

import type { IndicatorPopupHeaderProps } from "./components/indicator-popup-header";
import { Popup } from "./components/popup";

export const getPopupSizeCustomVariables = (isMaximizedPopupSize: boolean) => {
  return {
    "--popup-height": isMaximizedPopupSize ? "100%" : "500px",
    "--popup-max-width": isMaximizedPopupSize ? "100%" : "560px",
    "--popup-maximize-size-button-width": isMaximizedPopupSize ? 0 : "100%",
    "--popup-minimize-size-button-width": isMaximizedPopupSize ? "100%" : 0,
    "--popup-right": isMaximizedPopupSize ? "0" : "auto",
  } as const;
};

export const DEFAULT_POPUP_CONFIG: PopupOptions = {
  anchor: "center",
  // WARNING: Keep a single string for the whole classname, cx is not working
  className:
    "z-10 rounded-2xl justify-center border border-border bg-popover/95 shadow-2xl right-[var(--popup-right)] max-h-[99%]",
  closeButton: false,
  closeOnClick: true,
  closeOnMove: false,
  maxWidth: "100%", // Make sure it does not overflow
};

export type RenderPopupProps<T> = {
  className: string;
  /** The feature's properties, kept up to date (see `featureKey`). */
  data: T;
  metadata: LayerMetadata;
  /**
   * The feature no longer exists in the layer data, e.g. no household matches
   * the calculation filters anymore. `data` is then the last known one.
   */
  hasNoMatch: boolean;
} & Pick<IndicatorPopupHeaderProps, "onClose" | "toggleShiftSize">;

export function getRenderPopupLayer<Properties>({
  Element,
  toggleShiftSize,
  getExternalData,
}: {
  Element: FC<RenderPopupProps<Properties>>;
  toggleShiftSize: IndicatorPopupHeaderProps["toggleShiftSize"];
  getExternalData: ExternalDataFetcher;
}) {
  return (
    properties: Properties,
    metadata: LayerMetadata,
    context: PopupContext<Properties>,
  ) => {
    const container = document.createElement("div");
    const root = createRoot(container);
    // Enforce custom/dynamic max-width at the inner container level
    container.className = "h-full w-full max-w-[var(--popup-max-width)]";

    // However the popup closes (map click, ✕, another popup), release the
    // React root. Deferred: the close can come from a React event handler of
    // this very root (the ✕), which must not unmount it synchronously.
    context.onClose(() => queueMicrotask(() => root.unmount()));

    root.render(
      <Popup
        childrenProps={{
          className: "h-(--popup-height) max-h-full",
          metadata: metadata,
          // Removes the MapLibre popup too, which then unmounts the root.
          onClose: context.close,
          toggleShiftSize,
        }}
        context={context}
        getExternalData={getExternalData}
        initialData={properties}
        PopupContent={Element}
      />,
    );
    return container;
  };
}
