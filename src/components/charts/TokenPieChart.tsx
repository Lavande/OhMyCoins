import ReactEChartsCore from "echarts-for-react/lib/core";
import * as echarts from "echarts/core";
import { PieChart } from "echarts/charts";
import {
  TooltipComponent,
  LegendComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { TokenAllocation } from "../../types";
import { formatUSD, getTokenColor } from "../../utils/format";

echarts.use([PieChart, TooltipComponent, LegendComponent, CanvasRenderer]);

interface Props {
  data: TokenAllocation[];
}

export default function TokenPieChart({ data }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-charcoal-400 text-sm">
        No token data available
      </div>
    );
  }

  const top10 = data.slice(0, 10);
  const otherValue = data.slice(10).reduce((sum, d) => sum + d.value, 0);
  const chartData = top10.map((d, i) => ({
    name: d.symbol,
    value: Math.round(d.value * 100) / 100,
    itemStyle: { color: getTokenColor(i) },
  }));
  if (otherValue > 0) {
    chartData.push({
      name: "Others",
      value: Math.round(otherValue * 100) / 100,
      itemStyle: { color: "#D4CEC4" },
    });
  }

  const option = {
    tooltip: {
      trigger: "item" as const,
      backgroundColor: "#1A1D1E",
      borderColor: "transparent",
      textStyle: { color: "#F5F1EA", fontFamily: "Outfit", fontSize: 12 },
      formatter: (params: { name: string; value: number; percent: number }) =>
        `<b>${params.name}</b><br/>${formatUSD(params.value)} (${params.percent}%)`,
    },
    legend: {
      orient: "vertical" as const,
      right: 10,
      top: "center",
      textStyle: {
        fontFamily: "Outfit",
        fontSize: 12,
        color: "#5C6366",
      },
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 8,
    },
    series: [
      {
        type: "pie",
        radius: ["45%", "72%"],
        center: ["35%", "50%"],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 6,
          borderColor: "#FFFFFF",
          borderWidth: 2,
        },
        label: { show: false },
        emphasis: {
          label: {
            show: true,
            fontSize: 14,
            fontWeight: "bold",
            fontFamily: "Outfit",
          },
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: "rgba(0, 0, 0, 0.1)",
          },
        },
        data: chartData,
      },
    ],
  };

  return (
    <ReactEChartsCore
      echarts={echarts}
      option={option}
      style={{ height: 280 }}
      notMerge
    />
  );
}
