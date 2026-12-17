import { type FC, useEffect, useState } from "react";

import type { ExternalDataFetcher } from "@features/external-data/getter";
import { ExternalDataFetcherBoundary } from "@features/external-data/suspense-boundary";

import type { PopupContext } from "@shared/lib/coordo";

import type { RenderPopupProps } from "../renderPopup";

type PopupProps<T> = {
  getExternalData: ExternalDataFetcher;
  PopupContent: FC<RenderPopupProps<T>>;
  childrenProps: Omit<RenderPopupProps<T>, "data" | "hasNoMatch">;
  /** The properties of the clicked feature. */
  initialData: T;
  context: PopupContext<T>;
};

export const Popup = <T,>({
  getExternalData,
  PopupContent,
  childrenProps,
  initialData,
  context,
}: PopupProps<T>) => {
  const [data, setData] = useState<T>(initialData);
  const [hasNoMatch, setHasNoMatch] = useState(false);

  // Coordo pushes the feature's recomputed properties when `setLayerFilters`
  // replaces the layer data (calculation filters), or `null` when no feature
  // matches the popup's `featureKey` anymore. The content re-renders in place,
  // so its own state (selected tab, scroll) is kept. Only layers given a
  // `featureKey` are ever notified.
  useEffect(
    () =>
      context.onPropertiesChange((properties) => {
        if (properties) {
          setData(properties);
          setHasNoMatch(false);
        } else {
          // The last data is kept for the header (village, date).
          setHasNoMatch(true);
        }
      }),
    [context],
  );

  return (
    <div className="h-(--popup-height) max-h-full">
      {/*
       * Popups live in their own detached `createRoot`, outside <ApiProvider>,
       * so the fetcher is built by the map widget and passed down rather than
       * derived from useApi() here.
       */}
      <ExternalDataFetcherBoundary fetcher={getExternalData}>
        <PopupContent
          {...childrenProps}
          data={data}
          hasNoMatch={hasNoMatch}
        />
      </ExternalDataFetcherBoundary>
    </div>
  );
};
