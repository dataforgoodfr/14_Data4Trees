import { cx } from "class-variance-authority";
import { Calendar, InfoIcon, UsersIcon } from "lucide-react";
import { Activity, type FC, useState } from "react";

import { useExternalData } from "@features/external-data/context";
import {
  ICON_SIZE,
  ICON_SIZE_HEADER,
} from "@features/indicators/components/constants";
import { IndicatorElements } from "@features/indicators/components/indicator-elements";
import { IndicatorScrollContainer } from "@features/indicators/components/indicator-scroll-container";
import { useEconomicIndicatorElements } from "@features/indicators/economy";
import { findLabel } from "@features/indicators/labels";
import { useSocialIndicatorElements } from "@features/indicators/social/use-social-indicator-elements";
import { IndicatorPopupHeader } from "@features/popup/components/indicator-popup-header";

import type { LabelData } from "@entities/data";
import { LABEL_DATA } from "@entities/resources";

import { LAYERS } from "@shared/api/layers";
import { formatDate } from "@shared/lib/utils";
import { GridSelector } from "@shared/ui/grid-selector";
import { i18nInstance, useTranslation } from "@i18n";

import { Alert, AlertDescription } from "@ui/alert";

import type { RenderPopupProps } from "../renderPopup";
import type { SocioEcoData } from "./types";

type SocioEcoIndicatorProps = RenderPopupProps<SocioEcoData>;

type TabKind = "resources" | "economy";

const TABS: Record<string, TabKind> = {
  ECONOMY: "economy",
  RESOURCES: "resources",
} as const;

export const SocioEcoIndicator: FC<SocioEcoIndicatorProps> = ({
  data,
  className,
  hasNoMatch,
  ...headerProps
}) => {
  const { t } = useTranslation("all4trees");
  const [selectedTab, setSelectedTab] = useState<TabKind>(TABS.RESOURCES);
  const lang = i18nInstance.language;

  const externalData = useExternalData();
  const labelData =
    externalData[LABEL_DATA.get(LAYERS.ENQUETE) || ""] || ([] as LabelData[]);

  const socialElements = useSocialIndicatorElements(data, externalData);
  const economicElements = useEconomicIndicatorElements(data, externalData);

  const title = t("popup.socioEco.title", {
    village: findLabel(labelData, data.project, lang, "loc2", data.loc2),
  });
  const tabs = {
    [TABS.RESOURCES]: t("indicators.resources.title"),
    [TABS.ECONOMY]: t("indicators.economy.title"),
  };

  const date = formatDate(data.date);

  return (
    <div className={cx("flex flex-col", className ?? "")}>
      <IndicatorPopupHeader
        icon={<UsersIcon size={ICON_SIZE_HEADER} />}
        subtitle={t("popup.socioEco.subtitleCount", {
          count: hasNoMatch ? 0 : data.household_nb,
        })}
        title={title}
        {...headerProps}
      >
        <div className="flex flex-row items-center gap-1">
          <Calendar size={ICON_SIZE} />
          <p>{date}</p>
        </div>
      </IndicatorPopupHeader>

      {/* The calculation filters leave no household in this village. */}
      {hasNoMatch && (
        <Alert
          className="m-2 w-auto"
          variant="info"
        >
          <InfoIcon className="h-4 w-4" />
          <AlertDescription>{t("popup.socioEco.noMatch")}</AlertDescription>
        </Alert>
      )}

      {/* Hidden rather than unmounted, so the tab and scroll survive until the
          filters are widened again. */}
      <Activity mode={hasNoMatch ? "hidden" : "visible"}>
        <GridSelector
          className="m-2 text-base"
          onChange={(value) => setSelectedTab(value as TabKind)}
          options={[
            {
              id: TABS.RESOURCES,
              label: tabs[TABS.RESOURCES],
            },
            {
              id: TABS.ECONOMY,
              label: tabs[TABS.ECONOMY],
            },
          ]}
          value={selectedTab}
        />

        <IndicatorScrollContainer>
          <Activity
            mode={selectedTab === TABS.RESOURCES ? "visible" : "hidden"}
          >
            <IndicatorElements elements={socialElements} />
          </Activity>

          <Activity mode={selectedTab === TABS.ECONOMY ? "visible" : "hidden"}>
            <IndicatorElements elements={economicElements} />
          </Activity>
        </IndicatorScrollContainer>
      </Activity>
    </div>
  );
};
